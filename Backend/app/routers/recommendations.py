"""
FastAPI Router for Outfit Recommendations API.
Exposes POST /generate endpoint to generate optimal outfits using graph engine & compatibility scorer.
"""

import asyncio
import logging
from uuid import UUID
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models import ClothingItem
from app.core.auth import get_current_user
from app.schemas.recommendation import (
    RecommendationRequest,
    RecommendationResponse,
    OutfitResponse,
    OutfitItemResponse,
)
from app.services.graph_service import WardrobeGraphBuilder
from app.services.recommendation_engine import OutfitRecommendationEngine
from app.services.ai_service import generate_text_embedding, generate_outfit_rationale

router = APIRouter()
logger = logging.getLogger(__name__)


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
