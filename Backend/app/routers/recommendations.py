"""
FastAPI Router for Outfit Recommendations and Context Parsing.
"""

import asyncio
import logging
from datetime import datetime
from uuid import UUID
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models import ClothingItem
from app.core.auth import get_current_user
from app.schemas.context import ParseContextRequest, ParseContextResponse
from app.schemas.recommendation import (
    RecommendationRequest,
    RecommendationResponse,
    OutfitResponse,
    OutfitItemResponse,
)
from app.services.styling_context_service import extract_styling_context
from app.services.weather_service import get_live_weather
from app.services.graph_service import WardrobeGraphBuilder
from app.services.recommendation_engine import OutfitRecommendationEngine
from app.services.ai_service import generate_text_embedding, generate_outfit_rationale

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


@router.post("/parse-context", response_model=ParseContextResponse)
async def parse_styling_context(
    request_data: ParseContextRequest,
    user_id: str = Depends(get_current_user)
):
    """
    Endpoint that parses user free-text styling queries to extract occasion, vibes, colors.
    If GPS coordinates (latitude/longitude) are provided, retrieves live local weather 
    conditions and automatically merges/adjusts the layering requirements.
    """
    logger.info(f"Recommendations API: Received request to parse context from user: {user_id}")
    
    # 1. Parse prompt text with Gemini model
    styling_context = await extract_styling_context(request_data.prompt)
    weather_info = None

    # 2. If coordinates are available, fetch weather and adjust outerwear layer constraints
    if request_data.latitude is not None and request_data.longitude is not None:
        try:
            # If explicit override is applied, we fetch weather to display but do NOT override layer constraints!
            if styling_context.weather_source_applied == "user_explicit_override":
                logger.info("Recommendations API: User explicit weather override. Fetching coordinates weather but keeping LLM layering.")
                weather_info = await get_live_weather(request_data.latitude, request_data.longitude)
            else:
                # Fetch target weather forecast slice
                logger.info(f"Recommendations API: Querying weather at lat: {request_data.latitude}, lon: {request_data.longitude}, target_time: {styling_context.target_time_of_day}")
                weather_info = await get_live_weather(
                    request_data.latitude, 
                    request_data.longitude, 
                    target_time_str=styling_context.target_time_of_day
                )
                
                # Auto-override layering based on local temperature/rain observations
                if weather_info.outerwear_tier == "heavy":
                    logger.info("Recommendations API: Weather outerwear_tier is heavy -> Overriding layering to heavy_layer")
                    styling_context.layer_constraints = "heavy_layer"
                elif weather_info.outerwear_tier in ("medium", "light"):
                    logger.info(f"Recommendations API: Weather outerwear_tier is {weather_info.outerwear_tier} -> Overriding layering to light_layer")
                    styling_context.layer_constraints = "light_layer"
                elif weather_info.outerwear_tier == "none":
                    logger.info("Recommendations API: Weather outerwear_tier is none -> Overriding layering to single_layer")
                    styling_context.layer_constraints = "single_layer"
        except Exception as e:
            logger.error(f"Recommendations API: Failed to process weather overlay: {e}", exc_info=True)
    else:
        # Fallback weather source if no GPS is provided
        if styling_context.weather_source_applied != "user_explicit_override":
            styling_context.weather_source_applied = "default"

    # 3. Generate dynamic Hebrew weather display note
    note = "הותאם לפי הגדרות ברירת מחדל"
    source = styling_context.weather_source_applied
    target_time = styling_context.target_time_of_day

    if source == "user_explicit_override":
        feel_translation = {
            "freezing": "קפוא במיוחד ❄️",
            "cold": "קר ❄️",
            "mild": "נוח / מתון 🌤️",
            "warm": "חמים ☀️",
            "hot": "שרב / חם ☀️"
        }
        feel_desc = feel_translation.get(styling_context.inferred_temperature_feeling, "ספציפי")
        note = f"הותאם לפי בקשתך למזג אוויר {feel_desc}"
    elif source == "gps_forecast_weather":
        time_translation = {
            "morning": "הבוקר",
            "afternoon": "הצהריים",
            "evening": "הערב",
            "night": "הלילה"
        }
        time_desc = time_translation.get(target_time, "היום")
        note = f"הותאם לתחזית המקומית לשעות {time_desc}"
    elif source == "gps_live_weather":
        note = "הותאם לפי מזג האוויר הנוכחי במיקומך"

    return ParseContextResponse(
        weather=weather_info,
        styling_context=styling_context,
        weather_display_note_he=note,
        timestamp=datetime.utcnow().isoformat() + "Z"
    )


@router.post(
    "/generate",
    response_model=RecommendationResponse,
    status_code=status.HTTP_200_OK,
    summary="Generate Outfit Recommendations",
    description=(
        "Generates optimal outfit recommendations for the authenticated user's available closet items "
        "using a k-Partite NetworkX graph engine, fashion color/pattern compatibility scoring, "
        "and personalized Gemini Hebrew stylist rationale explanations."
    ),
)
async def generate_recommendations(
    req: RecommendationRequest,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Generate outfit recommendations for the authenticated user.
    """
    try:
        owner_id = UUID(user_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid user ID format in authentication token.",
        )

    # 1. Query available clothing items owned by user (is_in_closet == True)
    stmt = select(ClothingItem).where(
        ClothingItem.user_id == owner_id,
        ClothingItem.is_in_closet == True,
    )
    result = await db.execute(stmt)
    items_db = list(result.scalars().all())

    # 2. Minimum items check (< 2 available items -> HTTP 400 Bad Request)
    if len(items_db) < 2:
        logger.warning(f"User '{user_id}' requested recommendations with only {len(items_db)} available closet items.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Not enough available items in closet to generate outfits.",
        )

    # 3. Convert SQLAlchemy models to dictionaries for graph builder
    item_dicts: List[dict] = []
    for item in items_db:
        emb = item.embedding
        if hasattr(emb, "tolist"):
            emb = emb.tolist()

        item_dicts.append({
            "id": str(item.id),
            "name": item.name,
            "category": item.category,
            "color_hex": item.color_hex,
            "season": item.season,
            "style_tags": item.style_tags or [],
            "image_url": item.image_url,
            "is_in_closet": item.is_in_closet,
            "embedding": emb,
        })

    # 4. Generate text prompt embedding if prompt is provided
    query_embedding = None
    if req.prompt and req.prompt.strip():
        try:
            logger.info(f"Generating prompt embedding for prompt: '{req.prompt}'")
            query_embedding = await asyncio.to_thread(generate_text_embedding, req.prompt.strip())
        except Exception as e:
            logger.warning(f"Failed to generate text prompt embedding, falling back to pure edge scoring: {str(e)}")
            query_embedding = None

    # 5. Construct in-memory Wardrobe Graph
    builder = WardrobeGraphBuilder()
    graph = builder.build_user_wardrobe_graph(item_dicts)

    # 6. Run Max-Weight Clique Outfit Recommendation Engine
    engine = OutfitRecommendationEngine()
    outfits_raw = engine.find_best_outfits(
        graph=graph,
        query_embedding=query_embedding,
        top_k=req.top_k,
        require_outerwear=req.require_outerwear,
    )

    # 7. Generate Hebrew stylist rationales in parallel for all returned outfits
    rationale_tasks = [
        generate_outfit_rationale(outfit.get("items", []), user_prompt=req.prompt)
        for outfit in outfits_raw
    ]
    rationales = await asyncio.gather(*rationale_tasks) if rationale_tasks else []

    # 8. Format response
    formatted_outfits: List[OutfitResponse] = []
    for outfit, rationale in zip(outfits_raw, rationales):
        item_responses = [
            OutfitItemResponse(
                id=str(it.get("id", "")),
                name=str(it.get("name", "")),
                category=str(it.get("category", "")),
                color_hex=str(it.get("color_hex", "")),
                image_url=str(it.get("image_url", "")),
                style_tags=list(it.get("style_tags") or []),
            )
            for it in outfit.get("items", [])
        ]
        formatted_outfits.append(
            OutfitResponse(
                items=item_responses,
                template_type=outfit.get("template_type", "standard"),
                total_score=float(outfit.get("total_score", 0.0)),
                edge_score=float(outfit.get("edge_score", 0.0)),
                relevance_score=float(outfit.get("relevance_score", 0.0)),
                rationale=rationale,
            )
        )

    return RecommendationResponse(
        outfits=formatted_outfits,
        count=len(formatted_outfits),
    )
