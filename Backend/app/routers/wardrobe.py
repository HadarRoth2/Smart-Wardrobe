import uuid
import math
import asyncio
import logging
from typing import Optional, List, Dict, Any, Set
import networkx as nx
from fastapi import APIRouter, Depends, Query, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.core.auth import get_current_user
from app.models import User, ClothingItem
from app.services.graph_service import WardrobeGraphBuilder, normalize_category
from app.services.orphan_detection_service import OrphanDetectionService, FOUNDATIONAL_CATEGORIES
from app.services.candidate_retrieval_service import CandidateRetrievalService
from app.services.clique_simulation_service import IncrementalCliqueSimulator
from app.services.gap_scoring_service import GapScoringService
from app.services.gap_explanation_service import GapExplanationService

from app.schemas.gap_analysis import (
    GapAnalysisResponse,
    WardrobeHealthSummary,
    RecommendedAdditionOut,
    OwnedItemPreview,
    UnlockedOutfit,
    GapScoringWeights,
)

router = APIRouter(prefix="/wardrobe", tags=["Wardrobe Gap Analysis"])
logger = logging.getLogger(__name__)


@router.get("/gap-analysis", response_model=GapAnalysisResponse, status_code=status.HTTP_200_OK)
async def get_wardrobe_gap_analysis(
    season: Optional[str] = Query(default="all", description="Target season filter (e.g. summer, winter, all_season, all)"),
    target_category: Optional[str] = Query(default=None, description="Filter candidate recommendations by master_category (tops, bottoms, outerwear, shoes)"),
    target_orphan_id: Optional[str] = Query(default=None, description="Filter recommendations to specifically rescue this target orphan closet item"),
    gender: Optional[str] = Query(default=None, description="Optional target gender filter override ('women', 'men')"),
    sort_by: Optional[str] = Query(default="gap_score", description="Sorting field: 'gap_score', 'delta_cliques', or 'rescued_orphans'"),
    order: Optional[str] = Query(default="desc", description="Sorting order: 'desc' or 'asc'"),
    page: int = Query(default=1, ge=1, description="Page number for pagination"),
    page_size: int = Query(default=5, ge=1, le=20, description="Items per page"),
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Orchestrates the entire Wardrobe Gap Analysis & Smart Shopping Recommendations pipeline:
    1. Loads active user closet items and constructs wardrobe compatibility graph G.
    2. Runs graph analysis to detect isolated / orphan bottleneck items and existing outfit cliques.
    3. Retrieves deduplicated, season/audience-appropriate candidate catalog items.
    4. Performs fast incremental clique simulation (Delta Cliques) per candidate.
    5. Computes composite GapScore with multi-objective ranking and redundancy penalty.
    6. Returns paginated, sorted smart shopping recommendations with wardrobe health metrics.
    """
    logger.info(
        f"[GAP ANALYSIS] Starting pipeline for user={user_id}, season={season}, "
        f"category={target_category}, sort_by={sort_by}, order={order}, page={page}, page_size={page_size}"
    )

    try:
        user_uuid = uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid user ID format in authentication token.",
        )

    # 1. Fetch user's active closet items
    stmt = select(ClothingItem).where(
        ClothingItem.user_id == user_uuid,
        ClothingItem.is_in_closet == True,
        ClothingItem.embedding.isnot(None),
    )
    res = await db.execute(stmt)
    clothing_items = res.scalars().all()
    total_owned_items = len(clothing_items)

    closet_items_map: Dict[str, ClothingItem] = {str(item.id): item for item in clothing_items}

    # If closet is completely empty, return empty health summary & empty recommendations
    if total_owned_items == 0:
        return GapAnalysisResponse(
            wardrobe_health=WardrobeHealthSummary(
                total_owned_items=0,
                total_existing_outfits=0,
                total_orphans=0,
                diversity_score=0.0,
            ),
            orphan_items=[],
            page=page,
            page_size=page_size,
            total_candidates=0,
            total_pages=0,
            recommendations=[],
        )

    # Convert closet items to dict representation for GraphBuilder
    items_dicts: List[Dict[str, Any]] = []
    for it in clothing_items:
        emb = list(it.embedding) if it.embedding is not None else None
        items_dicts.append({
            "id": str(it.id),
            "name": it.name,
            "category": it.category,
            "color_hex": it.color_hex,
            "season": it.season,
            "style_tags": it.style_tags or [],
            "embedding": emb,
            "image_url": it.image_url,
            "is_in_closet": it.is_in_closet,
        })

    # 2. Construct wardrobe graph and detect orphans
    graph_builder = WardrobeGraphBuilder()
    closet_graph = graph_builder.build_user_wardrobe_graph(items=items_dicts, min_threshold=0.35)

    orphan_detector = OrphanDetectionService(graph_builder=graph_builder)
    orphan_result = orphan_detector.find_orphan_items(graph=closet_graph, user_id=user_id, include_underutilized=True)
    orphan_ids_set: Set[str] = {o.item_id for o in orphan_result.orphan_items}
    total_orphans = orphan_result.orphan_count

    # 3. Calculate baseline existing outfits count & diversity score
    total_existing_outfits = 0
    for clique in nx.enumerate_all_cliques(closet_graph):
        if len(clique) >= 3:
            cats = {normalize_category(closet_graph.nodes[n].get("category")) for n in clique}
            if FOUNDATIONAL_CATEGORIES.issubset(cats):
                total_existing_outfits += 1

    categories_present = {normalize_category(it.category) for it in clothing_items}
    cat_coverage = len(categories_present.intersection({"tops", "bottoms", "shoes", "outerwear"})) / 4.0
    utilization_rate = max(0.0, 1.0 - (total_orphans / max(total_owned_items, 1)))
    diversity_score = round(float(max(0.0, min(1.0, 0.5 * cat_coverage + 0.5 * utilization_rate))), 2)

    health_summary = WardrobeHealthSummary(
        total_owned_items=total_owned_items,
        total_existing_outfits=total_existing_outfits,
        total_orphans=total_orphans,
        diversity_score=diversity_score,
    )

    # 4. Fetch candidate catalog items from DB with vector deduplication
    user_record = await db.get(User, user_uuid)
    if not user_record:
        user_record = User(
            id=user_uuid,
            email=f"user_{user_uuid}@smartwardrobe.app",
            password_hash="supabase_authenticated",
            gender=gender if gender else "women",
        )
        db.add(user_record)
        await db.commit()
    elif gender and user_record.gender != gender:
        user_record.gender = gender
        await db.commit()

    db_gender = user_record.gender if user_record and hasattr(user_record, 'gender') and user_record.gender else "women"
    target_gender = gender.lower().strip() if (gender and gender.lower().strip() in ["women", "men", "unisex"]) else db_gender

    raw_candidates = await CandidateRetrievalService.get_filtered_candidates(
        db=db,
        user_id=user_uuid,
        target_gender=target_gender,
        target_season=season or "all",
        similarity_threshold=0.85,
    )

    # Apply optional master_category filter
    if target_category:
        norm_target_cat = normalize_category(target_category)
        raw_candidates = [
            c for c in raw_candidates if normalize_category(c.master_category) == norm_target_cat
        ]

    # 5. Run Incremental Clique Simulation and GapScore calculation for each candidate
    weights = GapScoringWeights()
    evaluated_recommendations: List[RecommendedAdditionOut] = []

    for cand in raw_candidates:
        sim_res = IncrementalCliqueSimulator.simulate_candidate_addition(
            graph=closet_graph,
            candidate=cand,
            orphan_node_ids=orphan_ids_set,
            min_clique_size=3,
            min_threshold=0.35,
        )

        redundancy = GapScoringService.compute_redundancy(
            candidate=cand,
            closet_items=items_dicts,
        )

        gap_score = GapScoringService.calculate_gap_score(
            delta_cliques=sim_res.delta_clique_count,
            rescued_orphans=sim_res.rescued_orphan_count,
            redundancy=redundancy,
            weights=weights,
        )

        # Count cliques specifically unlocking the target orphan (if specified)
        target_orphan_clique_count = 0
        if target_orphan_id:
            target_orphan_cliques = [clq for clq in sim_res.new_cliques if str(target_orphan_id) in clq]
            target_orphan_clique_count = len(target_orphan_cliques)
            # If target_orphan_id is specified but this candidate does not rescue it, skip candidate
            if target_orphan_clique_count == 0:
                continue

        # Build preview of completed existing items and structured unlocked outfits
        paired_node_ids: Set[str] = set()
        for clq in sim_res.new_cliques:
            for nid in clq:
                if nid != str(cand.id):
                    paired_node_ids.add(str(nid))

        completed_items: List[OwnedItemPreview] = []
        for nid in sorted(list(paired_node_ids)):
            owned_it = closet_items_map.get(nid)
            if owned_it:
                completed_items.append(
                    OwnedItemPreview(
                        id=nid,
                        name=owned_it.name,
                        master_category=owned_it.category,
                        color_family=owned_it.color_hex or "neutral",
                        image_url=owned_it.image_url,
                        is_rescued_orphan=(nid in orphan_ids_set),
                        is_candidate=False,
                    )
                )

        # Helper to sort items inside outfit by natural dressing order
        def get_cat_sort_order(cat_name: str) -> int:
            c = (cat_name or "").lower()
            if "top" in c or "shirt" in c or "blouse" in c or "tank" in c:
                return 1
            if "one_piece" in c or "dress" in c or "jumpsuit" in c:
                return 1
            if "bottom" in c or "pant" in c or "skirt" in c or "jean" in c or "trouser" in c or "short" in c:
                return 2
            if "shoe" in c or "boot" in c or "sneaker" in c or "heel" in c or "sandal" in c or "footwear" in c:
                return 3
            if "outer" in c or "jacket" in c or "coat" in c or "blazer" in c or "cardigan" in c:
                return 4
            return 5

        # Construct full UnlockedOutfit objects
        unlocked_outfits: List[UnlockedOutfit] = []
        cand_preview_item = OwnedItemPreview(
            id=str(cand.id),
            name=cand.name,
            master_category=cand.master_category,
            color_family=cand.color_family,
            image_url=cand.image_url,
            is_rescued_orphan=False,
            is_candidate=True,
        )

        cand_dict_repr = IncrementalCliqueSimulator._coerce_candidate_dict(cand)
        cand_neighbor_scores = dict(IncrementalCliqueSimulator.find_candidate_neighbors(closet_graph, cand_dict_repr, min_threshold=0.0))

        for clq_index, clq in enumerate(sim_res.new_cliques):
            outfit_pieces: List[OwnedItemPreview] = [cand_preview_item]
            rescued_in_outfit = 0
            contains_target_orphan = False

            # Compute pairwise compatibility score for this specific outfit clique
            edge_scores: List[float] = []
            sub_nodes = [nid for nid in clq if nid != str(cand.id)]
            for i in range(len(sub_nodes)):
                for j in range(i + 1, len(sub_nodes)):
                    u, v = sub_nodes[i], sub_nodes[j]
                    if closet_graph.has_edge(u, v):
                        edge_scores.append(closet_graph[u][v].get("weight", 0.6))
                edge_scores.append(cand_neighbor_scores.get(sub_nodes[i], 0.6))

            outfit_compatibility = round(float(sum(edge_scores) / len(edge_scores)), 4) if edge_scores else 0.85

            for nid in clq:
                if nid != str(cand.id):
                    owned_it = closet_items_map.get(nid)
                    if owned_it:
                        is_orphan = (nid in orphan_ids_set)
                        if is_orphan:
                            rescued_in_outfit += 1
                        if target_orphan_id and nid == str(target_orphan_id):
                            contains_target_orphan = True
                        outfit_pieces.append(
                            OwnedItemPreview(
                                id=nid,
                                name=owned_it.name,
                                master_category=owned_it.category,
                                color_family=owned_it.color_hex or "neutral",
                                image_url=owned_it.image_url,
                                is_rescued_orphan=is_orphan,
                                is_candidate=False,
                            )
                        )

            outfit_pieces.sort(key=lambda p: get_cat_sort_order(p.master_category))
            if contains_target_orphan:
                vibe_text = "משלים ומחלץ את הפריט הנבחר מהארון ✨"
            elif rescued_in_outfit > 0:
                vibe_text = "מחבר פריט תקוע מהארון ✨"
            else:
                vibe_text = "שילוב חדש מושלם 👌"

            unlocked_outfits.append(
                UnlockedOutfit(
                    id=f"clq_{cand.id}_{clq_index}",
                    items=outfit_pieces,
                    rescued_orphan_count=rescued_in_outfit,
                    has_rescued_orphan=(rescued_in_outfit > 0),
                    score=outfit_compatibility,
                    style_vibe=vibe_text,
                )
            )

        # Sort outfits: prioritize target orphan, then rescues, then highest compatibility score
        if target_orphan_id:
            unlocked_outfits.sort(
                key=lambda o: (
                    any(p.id == str(target_orphan_id) for p in o.items),
                    o.has_rescued_orphan,
                    o.score,
                    o.rescued_orphan_count
                ),
                reverse=True
            )
        else:
            unlocked_outfits.sort(key=lambda o: (o.has_rescued_orphan, o.score, o.rescued_orphan_count), reverse=True)

        rec_out = RecommendedAdditionOut(
            candidate_id=str(cand.id),
            name=cand.name,
            master_category=cand.master_category,
            sub_category=cand.sub_category,
            color_family=cand.color_family,
            is_neutral_anchor=bool(cand.is_neutral_anchor),
            image_url=cand.image_url,
            gap_score=gap_score,
            delta_cliques=target_orphan_clique_count if target_orphan_id else sim_res.delta_clique_count,
            rescued_orphans_count=sim_res.rescued_orphan_count,
            completed_existing_items=completed_items,
            unlocked_outfits=unlocked_outfits[:12],
            projected_outfit_combinations_count=target_orphan_clique_count if target_orphan_id else sim_res.delta_clique_count,
        )
        evaluated_recommendations.append(rec_out)

    # 6. Sorting
    is_descending = (order.lower() != "asc")
    sort_field = (sort_by or "gap_score").lower()

    if target_orphan_id:
        # In targeted rescue mode, rank by marginal yield for that orphan first
        sort_key = lambda x: (x.delta_cliques, x.gap_score, x.rescued_orphans_count)
    elif sort_field == "delta_cliques":
        sort_key = lambda x: (x.delta_cliques, x.gap_score, x.rescued_orphans_count)
    elif sort_field == "rescued_orphans":
        sort_key = lambda x: (x.rescued_orphans_count, x.gap_score, x.delta_cliques)
    else:  # default 'gap_score'
        sort_key = lambda x: (x.gap_score, x.rescued_orphans_count, x.delta_cliques)

    evaluated_recommendations.sort(key=sort_key, reverse=is_descending)

    # In targeted rescue mode, limit to top 5 recommendations
    effective_page_size = min(page_size, 5) if target_orphan_id else page_size

    # 7. Pagination
    total_candidates = len(evaluated_recommendations)
    total_pages = math.ceil(total_candidates / effective_page_size) if total_candidates > 0 else 0
    start_idx = (page - 1) * effective_page_size
    end_idx = start_idx + effective_page_size
    paginated_recs = evaluated_recommendations[start_idx:end_idx]

    # 8. Enrich paginated recommendations with AI Hebrew styling explanations in parallel
    async def enrich_item_explanation(rec: RecommendedAdditionOut) -> None:
        rescued = [it.model_dump() for it in rec.completed_existing_items if it.is_rescued_orphan]
        paired = [it.model_dump() for it in rec.completed_existing_items]
        rec.explanation = await GapExplanationService.generate_explanation(
            candidate_name=rec.name,
            candidate_category=rec.master_category,
            candidate_color=rec.color_family,
            rescued_items=rescued,
            completed_items=paired,
            delta_cliques_count=rec.delta_cliques,
        )

    if paginated_recs:
        await asyncio.gather(*(enrich_item_explanation(r) for r in paginated_recs))

    logger.info(
        f"[GAP ANALYSIS] Pipeline complete for user={user_id}. "
        f"Evaluated {total_candidates} candidates (target_orphan={target_orphan_id}), returning page {page}/{total_pages} with {len(paginated_recs)} items."
    )

    return GapAnalysisResponse(
        wardrobe_health=health_summary,
        orphan_items=orphan_result.orphan_items,
        page=page,
        page_size=effective_page_size,
        total_candidates=total_candidates,
        total_pages=total_pages,
        recommendations=paginated_recs,
    )

