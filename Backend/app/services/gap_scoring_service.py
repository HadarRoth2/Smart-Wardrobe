import logging
from typing import Dict, List, Any, Optional, Tuple
import numpy as np

from app.models import CandidateCatalogItem
from app.services.graph_service import normalize_category
from app.schemas.clique_simulation import CandidateSimulationResult
from app.schemas.gap_analysis import GapScoringWeights, GapRecommendationItem

logger = logging.getLogger(__name__)


class GapScoringService:
    """
    Computes composite GapScore and ranks shopping candidates based on multi-objective optimization:
    GapScore(c) = (w1 * DeltaCliques(c)) + (w2 * RescuedOrphans(c)) - (w3 * Redundancy(c))
    """

    @classmethod
    def compute_redundancy(
        cls,
        candidate: Dict[str, Any] | CandidateCatalogItem,
        closet_items: List[Dict[str, Any]],
    ) -> float:
        """
        Quantifies how redundant candidate c is relative to items the user already owns
        in the same category/archetype:
        Redundancy(c) = max_{u in Closet_same_category} ( Cosine_Similarity(c.embedding, u.embedding) )
        Returns float in [0.0, 1.0]. Returns 0.0 if user has no items in that category.
        """
        if isinstance(candidate, CandidateCatalogItem):
            cand_cat = normalize_category(candidate.master_category)
            cand_emb = candidate.clip_embedding
        else:
            raw_cat = candidate.get("category") or candidate.get("master_category", "")
            cand_cat = normalize_category(raw_cat)
            cand_emb = candidate.get("embedding") or candidate.get("clip_embedding")

        if cand_emb is None:
            return 0.0

        vec_c = np.asarray(cand_emb, dtype=np.float32)
        norm_c = float(np.linalg.norm(vec_c))
        if norm_c == 0:
            return 0.0
        unit_c = vec_c / norm_c

        # Filter closet items with the same master category
        same_category_items = [
            it for it in closet_items
            if normalize_category(it.get("category")) == cand_cat and it.get("embedding") is not None
        ]

        if not same_category_items:
            return 0.0

        similarities: List[float] = []
        for it in same_category_items:
            raw_emb_v = it.get("embedding")
            vec_v = np.asarray(raw_emb_v, dtype=np.float32)
            norm_v = float(np.linalg.norm(vec_v))
            if norm_v == 0:
                continue
            unit_v = vec_v / norm_v

            # Cosine similarity for unit vectors is dot product
            cos_sim = float(np.dot(unit_c, unit_v))
            # Clamp to [0.0, 1.0] for redundancy metric
            clamped_sim = max(0.0, min(1.0, cos_sim))
            similarities.append(clamped_sim)

        max_redundancy = max(similarities) if similarities else 0.0
        return round(float(max_redundancy), 4)

    @classmethod
    def calculate_gap_score(
        cls,
        delta_cliques: int,
        rescued_orphans: int,
        redundancy: float,
        weights: GapScoringWeights = GapScoringWeights(),
    ) -> float:
        """
        Calculates the composite GapScore:
        GapScore(c) = (w1 * DeltaCliques(c)) + (w2 * RescuedOrphans(c)) - (w3 * Redundancy(c))
        """
        score = (
            (weights.w1_cliques * delta_cliques)
            + (weights.w2_orphans * rescued_orphans)
            - (weights.w3_redundancy * redundancy)
        )
        return round(float(score), 4)

    @classmethod
    def score_candidate(
        cls,
        candidate_simulation: CandidateSimulationResult,
        candidate_item: Dict[str, Any] | CandidateCatalogItem,
        closet_items: List[Dict[str, Any]],
        weights: GapScoringWeights = GapScoringWeights(),
    ) -> GapRecommendationItem:
        """
        Calculates redundancy, applies multi-objective GapScore formula, and constructs
        a scored GapRecommendationItem.
        """
        redundancy = cls.compute_redundancy(candidate_item, closet_items)
        gap_score = cls.calculate_gap_score(
            delta_cliques=candidate_simulation.delta_clique_count,
            rescued_orphans=candidate_simulation.rescued_orphan_count,
            redundancy=redundancy,
            weights=weights,
        )

        if isinstance(candidate_item, CandidateCatalogItem):
            cand_id = str(candidate_item.id)
            name = str(candidate_item.name)
            master_category = str(candidate_item.master_category)
            sub_category = str(candidate_item.sub_category)
            color_family = str(candidate_item.color_family)
            image_url = candidate_item.image_url
            is_neutral_anchor = bool(candidate_item.is_neutral_anchor)
        else:
            cand_id = str(candidate_item.get("id", candidate_simulation.candidate_id))
            name = str(candidate_item.get("name", candidate_simulation.candidate_name))
            master_category = str(candidate_item.get("master_category") or candidate_item.get("category", "tops"))
            sub_category = str(candidate_item.get("sub_category", "standard"))
            color_family = str(candidate_item.get("color_family") or candidate_item.get("color_hex", "#000000"))
            image_url = candidate_item.get("image_url")
            is_neutral_anchor = bool(candidate_item.get("is_neutral_anchor", False))

        return GapRecommendationItem(
            candidate_id=cand_id,
            name=name,
            master_category=master_category,
            sub_category=sub_category,
            color_family=color_family,
            image_url=image_url,
            is_neutral_anchor=is_neutral_anchor,
            delta_clique_count=candidate_simulation.delta_clique_count,
            rescued_orphan_ids=candidate_simulation.rescued_orphan_ids,
            rescued_orphan_count=candidate_simulation.rescued_orphan_count,
            redundancy_score=redundancy,
            gap_score=gap_score,
            new_outfits_preview=candidate_simulation.new_cliques[:5],
        )

    @classmethod
    def rank_and_select_recommendations(
        cls,
        simulated_pairs: List[Tuple[CandidateSimulationResult, Dict[str, Any] | CandidateCatalogItem]],
        closet_items: List[Dict[str, Any]],
        weights: GapScoringWeights = GapScoringWeights(),
    ) -> List[GapRecommendationItem]:
        """
        Scores all simulated candidates, ranks them descending by GapScore, and selects
        the top K recommendations.
        """
        scored_recommendations: List[GapRecommendationItem] = []

        for sim_res, cand_item in simulated_pairs:
            scored_item = cls.score_candidate(
                candidate_simulation=sim_res,
                candidate_item=cand_item,
                closet_items=closet_items,
                weights=weights,
            )
            scored_recommendations.append(scored_item)

        # Multi-attribute sorting: primary = gap_score desc, secondary = rescued_orphan_count desc, tertiary = redundancy asc
        scored_recommendations.sort(
            key=lambda item: (
                item.gap_score,
                item.rescued_orphan_count,
                item.delta_clique_count,
                -item.redundancy_score,
            ),
            reverse=True,
        )

        top_k = weights.top_k_recommendations
        selected = scored_recommendations[:top_k]

        logger.info(
            f"GapScoringService: Evaluated {len(scored_recommendations)} candidates, "
            f"selected top {len(selected)} items (highest score: {selected[0].gap_score if selected else 0.0})"
        )

        return selected
