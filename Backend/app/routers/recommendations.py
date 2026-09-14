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
from sqlalchemy import select, or_

from app.database import get_db
from app.models import ClothingItem, FavoriteOutfit, ClothingStatus
from app.core.auth import get_current_user
from app.schemas.context import ParseContextRequest, ParseContextResponse
from app.schemas.recommendation import (
    RecommendationRequest,
    RecommendationResponse,
    OutfitResponse,
    OutfitItemResponse,
    ShuffleSlotRequest,
    ShuffleSlotResponse,
    FavoriteOutfitToggleRequest,
    FavoriteToggleResponse,
    FavoriteOutfitResponse,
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
    logger.info(f"[GENERATE_OUTFITS_REQUEST] prompt: {req.prompt}, shuffle: {req.shuffle}, styling_context: {req.styling_context}")
    try:
        owner_id = UUID(user_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid user ID format in authentication token.",
        )

    # 1. Query available clothing items owned by user (is_in_closet == True, status == in_wardrobe, strictly excluding in_laundry)
    stmt = select(ClothingItem).where(
        ClothingItem.user_id == owner_id,
        ClothingItem.is_in_closet.is_(True),
        or_(
            ClothingItem.status == ClothingStatus.IN_WARDROBE.value,
            ClothingItem.status == "in_wardrobe",
            ClothingItem.status.is_(None),
        ),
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
            "status": item.status,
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

    # 5. Fetch user style profile and wear recency penalties (EPIC-3 Sub-Tasks 1.4 & 2.1)
    target_category = None
    if req.styling_context and isinstance(req.styling_context, dict):
        vibes = req.styling_context.get("style_vibe") or []
        if vibes and isinstance(vibes, list) and len(vibes) > 0:
            target_category = vibes[0]
        elif req.styling_context.get("occasion"):
            target_category = str(req.styling_context.get("occasion"))

    user_style_centroid = None
    item_recency_penalties = None
    try:
        from app.services.personalization_service import PersonalizationService
        personalization_svc = PersonalizationService()
        if target_category:
            profile = await personalization_svc.get_user_style_profile(db=db, user_id=owner_id, style_category=target_category)
            if profile and profile.centroid_embedding:
                user_style_centroid = profile.centroid_embedding
        if user_style_centroid is None:
            # Fallback to general or highest interaction profile if any
            profiles = await personalization_svc.get_all_user_style_profiles(db=db, user_id=owner_id)
            if profiles and profiles[0].centroid_embedding:
                user_style_centroid = profiles[0].centroid_embedding

        # Fetch recency penalties for all items in wardrobe
        item_ids = [it.id for it in items_db]
        item_recency_penalties = await personalization_svc.calculate_recency_penalty(
            db=db, user_id=owner_id, item_ids=item_ids, lambda_decay=3.0
        )
    except Exception as e:
        logger.warning(f"Failed to fetch user personalization profiles/recency penalties: {str(e)}")

    # 6. Construct in-memory Wardrobe Graph
    builder = WardrobeGraphBuilder()
    graph = builder.build_user_wardrobe_graph(item_dicts)

    # 7. Run Max-Weight Clique Outfit Recommendation Engine with Personalization, Recency & Stochastic Sampling
    engine = OutfitRecommendationEngine()
    outfits_raw = engine.find_best_outfits(
        graph=graph,
        query_embedding=query_embedding,
        styling_context=req.styling_context,
        user_style_centroid=user_style_centroid,
        item_recency_penalties=item_recency_penalties,
        top_k=req.top_k,
        temperature=req.temperature if req.temperature is not None else 0.5,
        k_candidates=req.k_candidates or 8,
        deterministic=req.deterministic or False,
        require_outerwear=req.require_outerwear,
        shuffle=req.shuffle,
    )

    # 8. Generate stylist rationales in parallel for all returned outfits
    rationale_tasks = [
        generate_outfit_rationale(
            outfit.get("items", []),
            user_prompt=req.prompt,
            language=req.language or "he",
        )
        for outfit in outfits_raw
    ]
    rationales = await asyncio.gather(*rationale_tasks) if rationale_tasks else []

    # 9. Format response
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
                style_score=float(outfit.get("style_score", 0.0)),
                recency_penalty=float(outfit.get("recency_penalty", 1.0)),
                selection_probability=outfit.get("selection_probability"),
                temperature=outfit.get("temperature"),
                rationale=rationale,
            )
        )

    return RecommendationResponse(
        outfits=formatted_outfits,
        count=len(formatted_outfits),
    )


@router.post(
    "/shuffle-slot",
    response_model=ShuffleSlotResponse,
    status_code=status.HTTP_200_OK,
    summary="Shuffle a Specific Outfit Item Slot",
    description="Finds a compatible replacement item for a specific category within the current outfit.",
)
async def shuffle_outfit_slot(
    req: ShuffleSlotRequest,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Find a compatible replacement item for a specific category within the current outfit.
    """
    import random
    import numpy as np
    from app.services.recommendation_engine import compute_metadata_relevance
    from app.services.graph_service import normalize_category
    from app.services.scoring_service import compute_cosine_similarity
    
    try:
        owner_id = UUID(user_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid user ID format in authentication token.",
        )

    # 1. Fetch user's available items (is_in_closet == True and status == in_wardrobe, strictly excluding in_laundry)
    stmt = select(ClothingItem).where(
        ClothingItem.user_id == owner_id,
        ClothingItem.is_in_closet.is_(True),
        or_(
            ClothingItem.status == ClothingStatus.IN_WARDROBE.value,
            ClothingItem.status == "in_wardrobe",
            ClothingItem.status.is_(None),
        ),
    )
    res = await db.execute(stmt)
    items_db = list(res.scalars().all())
    
    # Map items by ID
    items_map = {str(item.id): item for item in items_db}
    
    # Validate items in payload exist in user's closet
    other_item_ids = [iid for iid in req.current_item_ids if iid in items_map]
    if not other_item_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid items provided in the current outfit.",
        )
        
    # Find the current item in the shuffle category
    shuffled_cat = normalize_category(req.shuffle_category)
    current_cat_item_id = None
    for iid in other_item_ids:
        if normalize_category(items_map[iid].category) == shuffled_cat:
            current_cat_item_id = iid
            break
            
    # The other items we must keep and check compatibility with
    fixed_item_ids = [iid for iid in other_item_ids if iid != current_cat_item_id]
    
    # 2. Build graph
    item_dicts = []
    for item in items_db:
        emb = item.embedding
        if hasattr(emb, "tolist"):
            emb = emb.tolist()
        item_dicts.append({
            "id": str(item.id),
            "name": item.name,
            "category": item.category,
            "color_hex": item.color_hex,
            "style_tags": item.style_tags or [],
            "is_in_closet": item.is_in_closet,
            "status": item.status,
            "embedding": emb,
        })
        
    builder = WardrobeGraphBuilder()
    graph = builder.build_user_wardrobe_graph(item_dicts)
    
    # 3. Find candidates in shuffle_category that are connected to ALL fixed_item_ids
    candidates = []
    all_nodes_in_cat = builder.get_category_nodes(graph, shuffled_cat)
    
    # Compute relevance scores for candidate nodes
    query_embedding = None
    if req.prompt and req.prompt.strip():
        try:
            query_embedding = await asyncio.to_thread(generate_text_embedding, req.prompt.strip())
        except Exception as e:
            logger.warning(f"Failed to generate text prompt embedding for shuffle: {str(e)}")
            query_embedding = None
            
    q_unit = None
    if query_embedding is not None:
        q_arr = np.asarray(query_embedding, dtype=np.float32)
        if q_arr.size > 0:
            q_norm = float(np.linalg.norm(q_arr))
            q_unit = q_arr / q_norm if q_norm > 0 else q_arr

    # Pre-build edge weights map
    edge_weights_map: Dict[Tuple[str, str], float] = {}
    for u, v, data in graph.edges(data=True):
        w = float(data.get("weight", 0.0))
        edge_weights_map[(str(u), str(v))] = w
        edge_weights_map[(str(v), str(u))] = w

    for node_id in all_nodes_in_cat:
        # Exclude current item to guarantee a swap
        if node_id == current_cat_item_id:
            continue
            
        # Verify it is compatible with all fixed items in the outfit
        is_compatible = True
        edge_weight_sum = 0.0
        for fixed_id in fixed_item_ids:
            if not graph.has_edge(node_id, fixed_id):
                is_compatible = False
                break
            edge_weight_sum += edge_weights_map[(node_id, fixed_id)]
            
        if not is_compatible:
            continue
            
        node_data = graph.nodes[node_id]
        
        # Calculate relevance
        clip_rel = 0.5
        if query_embedding is not None:
            unit_v = node_data.get("_unit_vec")
            if unit_v is not None and q_unit is not None:
                dot = float(np.dot(q_unit, unit_v))
                dot = max(-1.0, min(1.0, dot))
                clip_rel = (dot + 1.0) / 2.0
            else:
                clip_rel = compute_cosine_similarity(query_embedding, node_data.get("embedding"))
                
        meta_rel = 0.0
        if req.styling_context:
            meta_rel = compute_metadata_relevance(node_data, req.styling_context)
            
        if meta_rel <= -9.0:
            continue
            
        meta_scaled = max(0.0, min(1.0, (meta_rel + 1.0) / 2.0))
        relevance = 0.50 * clip_rel + 0.50 * meta_scaled if query_embedding is not None else meta_scaled
        
        # Combined score: average compatibility edges * relevance
        avg_edge_weight = (edge_weight_sum / len(fixed_item_ids)) if fixed_item_ids else 1.0
        final_score = avg_edge_weight * relevance
        
        candidates.append((final_score, node_id))
        
    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="לא נמצא פריט לבוש חלופי מתאים בארון שתואם לשאר חלקי הלוק ❌",
        )
        
    # Sort descending by score
    candidates.sort(key=lambda x: x[0], reverse=True)
    
    # Introduce small randomized exploration among the top 3 candidates to rotate through them
    selected_idx = random.randint(0, min(2, len(candidates) - 1))
    _, selected_node_id = candidates[selected_idx]
    
    # Recalculate scores for the new outfit combination
    new_item_ids = fixed_item_ids + [selected_node_id]
    
    # Edge compatibility score
    edge_sum = 0.0
    edge_count = 0
    for i in range(len(new_item_ids)):
        for j in range(i + 1, len(new_item_ids)):
            u, v = new_item_ids[i], new_item_ids[j]
            edge_sum += edge_weights_map.get((u, v), 0.0)
            edge_count += 1
    edge_score = (edge_sum / edge_count) if edge_count > 0 else 1.0
    
    # Relevance score for all new combination items
    new_node_relevance = {}
    for node_id in new_item_ids:
        node_data = graph.nodes[node_id]
        clip_rel = 0.5
        if query_embedding is not None:
            unit_v = node_data.get("_unit_vec")
            if unit_v is not None and q_unit is not None:
                dot = float(np.dot(q_unit, unit_v))
                dot = max(-1.0, min(1.0, dot))
                clip_rel = (dot + 1.0) / 2.0
            else:
                clip_rel = compute_cosine_similarity(query_embedding, node_data.get("embedding"))
                
        meta_rel = 0.0
        if req.styling_context:
            meta_rel = compute_metadata_relevance(node_data, req.styling_context)
            
        meta_scaled = max(0.0, min(1.0, (meta_rel + 1.0) / 2.0))
        new_node_relevance[node_id] = 0.50 * clip_rel + 0.50 * meta_scaled if query_embedding is not None else meta_scaled

    rel_sum = sum(new_node_relevance[iid] for iid in new_item_ids)
    relevance_score = rel_sum / len(new_item_ids)
    total_score = edge_score * relevance_score
    
    # Generate the updated stylist rationale for the new combination
    new_items_data = []
    for iid in new_item_ids:
        it = items_map[iid]
        new_items_data.append({
            "id": str(it.id),
            "name": it.name,
            "category": it.category,
            "color_hex": it.color_hex,
            "style_tags": it.style_tags or []
        })
        
    rationale = await generate_outfit_rationale(
        new_items_data,
        user_prompt=req.prompt,
        language=req.language or "he",
    )
    
    db_item = items_map[selected_node_id]
    return ShuffleSlotResponse(
        replacement_item=OutfitItemResponse(
            id=str(db_item.id),
            name=db_item.name,
            category=db_item.category,
            color_hex=db_item.color_hex,
            image_url=db_item.image_url,
            style_tags=db_item.style_tags or []
        ),
        total_score=round(total_score, 4),
        edge_score=round(edge_score, 4),
        relevance_score=round(relevance_score, 4),
        rationale=rationale
    )


@router.post(
    "/favorites/toggle",
    response_model=FavoriteToggleResponse,
    status_code=status.HTTP_200_OK,
    summary="Toggle Favorite Outfit Status",
    description="Saves or removes an outfit combination in the user's persistent favorite outfits list.",
)
async def toggle_favorite_outfit(
    req: FavoriteOutfitToggleRequest,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        owner_id = UUID(user_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid user ID format in authentication token.",
        )

    # Convert all item IDs to standard UUID string representation, sorted to avoid order mismatches
    try:
        sorted_ids = sorted([str(UUID(iid)) for iid in req.item_ids])
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more item IDs have an invalid UUID format.",
        )

    # Look for an existing favorite outfit with the exact same items
    stmt = select(FavoriteOutfit).where(FavoriteOutfit.user_id == owner_id)
    res = await db.execute(stmt)
    existing_favs = list(res.scalars().all())

    match = None
    for fav in existing_favs:
        # Compare sorted list of item IDs
        if sorted(fav.item_ids) == sorted_ids:
            match = fav
            break

    if match:
        # Remove from database (unfavorite)
        await db.delete(match)
        await db.commit()
        return FavoriteToggleResponse(status="removed")
    else:
        # Save to database (favorite)
        new_fav = FavoriteOutfit(
            user_id=owner_id,
            item_ids=[str(UUID(iid)) for iid in req.item_ids],
            total_score=req.total_score,
            rationale=req.rationale
        )
        db.add(new_fav)
        await db.commit()
        await db.refresh(new_fav)
        return FavoriteToggleResponse(status="added", id=str(new_fav.id))


@router.get(
    "/favorites",
    response_model=List[FavoriteOutfitResponse],
    status_code=status.HTTP_200_OK,
    summary="Get User Favorite Outfits",
    description="Loads all persistent favorite outfit combinations saved by the authenticated user, fetching latest garment details.",
)
async def get_favorite_outfits(
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        owner_id = UUID(user_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid user ID format in authentication token.",
        )

    # Fetch all user favorites ordered by creation date
    stmt = select(FavoriteOutfit).where(FavoriteOutfit.user_id == owner_id).order_by(FavoriteOutfit.created_at.desc())
    res = await db.execute(stmt)
    favs = list(res.scalars().all())

    # Collect all unique clothing item IDs to query them in bulk
    all_item_ids = set()
    for fav in favs:
        for iid in fav.item_ids:
            try:
                all_item_ids.add(UUID(iid))
            except ValueError:
                continue

    if all_item_ids:
        item_stmt = select(
            ClothingItem.id,
            ClothingItem.name,
            ClothingItem.category,
            ClothingItem.color_hex,
            ClothingItem.image_url,
            ClothingItem.style_tags,
        ).where(ClothingItem.id.in_(all_item_ids))
        item_res = await db.execute(item_stmt)
        items_map = {str(row.id): row for row in item_res.all()}
    else:
        items_map = {}

    response = []
    for fav in favs:
        item_responses = []
        is_valid = True
        for iid in fav.item_ids:
            item = items_map.get(iid)
            if not item:
                # If an item forming this favorite outfit was deleted from the closet, skip this outfit
                is_valid = False
                break
            item_responses.append(
                OutfitItemResponse(
                    id=str(item.id),
                    name=item.name,
                    category=item.category,
                    color_hex=item.color_hex,
                    image_url=item.image_url,
                    style_tags=item.style_tags or []
                )
            )
        if is_valid:
            response.append(
                FavoriteOutfitResponse(
                    id=str(fav.id),
                    items=item_responses,
                    total_score=fav.total_score,
                    rationale=fav.rationale,
                    created_at=fav.created_at
                )
            )

    return response
