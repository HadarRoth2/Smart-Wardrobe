import logging
from typing import Dict, List, Any, Optional, Set, Tuple
import networkx as nx
import numpy as np

from app.models import CandidateCatalogItem
from app.services.graph_service import normalize_category, can_connect_categories
from app.services.scoring_service import (
    _has_pattern,
    evaluate_color_harmony,
    evaluate_style_compatibility,
    can_connect_styles,
)
from app.schemas.clique_simulation import CandidateSimulationResult, SimulationBatchResult

logger = logging.getLogger(__name__)

FOUNDATIONAL_CATEGORIES: Set[str] = frozenset({"tops", "bottoms", "shoes"})


class IncrementalCliqueSimulator:
    """
    Fast incremental clique simulation engine (Delta Cliques).
    Simulates virtually planting candidate shopping items into the user's wardrobe graph
    to evaluate newly unlocked complete outfits (Delta Cliques) and rescued orphan items.
    """

    @staticmethod
    def _coerce_candidate_dict(candidate: Dict[str, Any] | CandidateCatalogItem) -> Dict[str, Any]:
        """
        Coerces a CandidateCatalogItem model or dictionary into a normalized dictionary.
        """
        if isinstance(candidate, CandidateCatalogItem):
            raw_emb = list(candidate.clip_embedding) if candidate.clip_embedding is not None else None
            return {
                "id": str(candidate.id),
                "name": str(candidate.name),
                "category": normalize_category(candidate.master_category),
                "sub_category": str(candidate.sub_category or ""),
                "color_hex": str(candidate.color_family),
                "style_tags": [],
                "embedding": raw_emb,
            }
        
        raw_cat = candidate.get("category") or candidate.get("master_category", "")
        return {
            "id": str(candidate.get("id", "")),
            "name": str(candidate.get("name", "Candidate Item")),
            "category": normalize_category(raw_cat),
            "sub_category": str(candidate.get("sub_category", "")),
            "color_hex": str(candidate.get("color_hex") or candidate.get("color_family", "#000000")),
            "style_tags": candidate.get("style_tags", []),
            "embedding": candidate.get("embedding") or candidate.get("clip_embedding"),
        }

    @classmethod
    def evaluate_candidate_edge(
        cls,
        candidate: Dict[str, Any],
        closet_node_data: Dict[str, Any],
        min_threshold: float = 0.35,
    ) -> Optional[float]:
        """
        Evaluates pairwise compatibility between candidate item c and closet item v.
        Returns compatibility weight in [0.0, 1.0] if weight >= min_threshold, else None.
        """
        cat_c = candidate["category"]
        cat_v = normalize_category(closet_node_data.get("category"))

        # Category constraint check (no intra-category, one_piece rules)
        if not can_connect_categories(cat_c, cat_v):
            return None

        # Style & Formality clash check (e.g. sports tights + formal heels prohibited)
        if not can_connect_styles(candidate, closet_node_data):
            return None

        # 1. Semantic Similarity (CLIP)
        emb_c = candidate.get("embedding")
        emb_v = closet_node_data.get("_unit_vec") if "_unit_vec" in closet_node_data else closet_node_data.get("embedding")

        if emb_c is not None and emb_v is not None:
            vec_c = np.asarray(emb_c, dtype=np.float32)
            norm_c = float(np.linalg.norm(vec_c))
            unit_c = (vec_c / norm_c) if norm_c > 0 else vec_c

            vec_v = np.asarray(emb_v, dtype=np.float32)
            norm_v = float(np.linalg.norm(vec_v))
            unit_v = (vec_v / norm_v) if norm_v > 0 else vec_v

            dot_val = float(np.dot(unit_c, unit_v))
            s_semantic = (float(np.clip(dot_val, -1.0, 1.0)) + 1.0) / 2.0
        else:
            s_semantic = 0.50

        # 2. Style Harmony
        s_style = evaluate_style_compatibility(candidate, closet_node_data)

        # 3. Color Harmony
        color_c = candidate.get("color_hex", "")
        color_v = closet_node_data.get("color_hex", "")
        s_color = evaluate_color_harmony(color_c, color_v)

        # 4. Pattern Compatibility
        has_p_c = _has_pattern(candidate.get("style_tags"))
        has_p_v = closet_node_data.get("_has_pattern", _has_pattern(closet_node_data.get("style_tags")))

        if has_p_c and has_p_v:
            s_pattern = 0.20
        elif has_p_c != has_p_v:
            s_pattern = 1.0
        else:
            s_pattern = 0.95

        weight = round(0.35 * s_semantic + 0.30 * s_style + 0.20 * s_color + 0.15 * s_pattern, 4)
        weight = min(1.0, max(0.0, weight))

        return weight if weight >= min_threshold else None


    @classmethod
    def find_candidate_neighbors(
        cls,
        graph: nx.Graph,
        candidate: Dict[str, Any],
        min_threshold: float = 0.35,
    ) -> List[Tuple[str, float]]:
        """
        Finds all compatible neighbor nodes in G and their edge weights.
        """
        neighbors = []
        for node_id, data in graph.nodes(data=True):
            weight = cls.evaluate_candidate_edge(candidate, data, min_threshold=min_threshold)
            if weight is not None:
                neighbors.append((str(node_id), weight))
        return neighbors

    @classmethod
    def simulate_candidate_addition(
        cls,
        graph: nx.Graph,
        candidate: Dict[str, Any] | CandidateCatalogItem,
        orphan_node_ids: Optional[Set[str]] = None,
        min_clique_size: int = 3,
        min_threshold: float = 0.35,
    ) -> CandidateSimulationResult:
        """
        Fast Incremental Clique Simulation (Delta Cliques) for a single candidate item:
        1. Evaluates compatibility against existing items to construct N(c).
        2. Applies Early Pruning if |N(c)| < min_clique_size - 1.
        3. Restricts clique finding strictly to the induced subgraph G[N(c)].
        4. Validates foundational {tops, bottoms, shoes} category constraints.
        5. Tracks rescued orphan items that are unlocked by this candidate.
        """
        cand_dict = cls._coerce_candidate_dict(candidate)
        cand_id = cand_dict["id"]
        cand_name = cand_dict["name"]
        cand_category = cand_dict["category"]
        orphans_set = set(orphan_node_ids) if orphan_node_ids else set()

        # Step 1: Compute compatibility edges with closet items -> N(c)
        neighbor_edges = cls.find_candidate_neighbors(graph, cand_dict, min_threshold=min_threshold)
        neighbor_ids = [nid for nid, _ in neighbor_edges]
        neighbor_weights_map = {nid: w for nid, w in neighbor_edges}
        degree_c = len(neighbor_ids)

        required_neighbor_clique_size = min_clique_size - 1  # 2 for 3-cliques

        # Step 2: Early Pruning
        if degree_c < required_neighbor_clique_size:
            logger.debug(
                f"Candidate '{cand_name}' early pruned: degree {degree_c} < {required_neighbor_clique_size}"
            )
            return CandidateSimulationResult(
                candidate_id=cand_id,
                candidate_name=cand_name,
                candidate_category=cand_category,
                compatible_neighbors_count=degree_c,
                delta_clique_count=0,
                rescued_orphan_ids=[],
                rescued_orphan_count=0,
                new_cliques=[],
                average_new_clique_weight=0.0,
            )

        # Step 3: Fast Local Clique Finding on Induced Subgraph G[N(c)]
        induced_subgraph = graph.subgraph(neighbor_ids)

        new_cliques: List[List[str]] = []
        rescued_orphans: Set[str] = set()
        clique_weights: List[float] = []

        # Enumerate cliques in induced subgraph
        for sub_clique in nx.enumerate_all_cliques(induced_subgraph):
            if len(sub_clique) < 1:
                continue

            # Full outfit candidate clique: K union {c}
            full_clique_nodes = list(sub_clique) + [cand_id]

            # Category constraint: {tops, bottoms, shoes} OR {one_piece, shoes}
            categories_in_clique = {cand_category} | {
                normalize_category(graph.nodes[nid].get("category")) for nid in sub_clique
            }

            is_valid = False
            if "one_piece" in categories_in_clique:
                is_valid = ("shoes" in categories_in_clique)
            else:
                is_valid = (len(sub_clique) >= required_neighbor_clique_size and FOUNDATIONAL_CATEGORIES.issubset(categories_in_clique))

            if is_valid:
                new_cliques.append(full_clique_nodes)

                # Track rescued orphans in this new outfit
                for nid in sub_clique:
                    if str(nid) in orphans_set:
                        rescued_orphans.add(str(nid))

                # Calculate average edge weight in the newly formed clique
                weights_in_clique = []
                # Edges within sub_clique
                for i in range(len(sub_clique)):
                    for j in range(i + 1, len(sub_clique)):
                        u, v = sub_clique[i], sub_clique[j]
                        if graph.has_edge(u, v):
                            weights_in_clique.append(graph[u][v].get("weight", 0.5))
                # Edges between candidate c and sub_clique nodes
                for nid in sub_clique:
                    weights_in_clique.append(neighbor_weights_map.get(nid, 0.5))

                if weights_in_clique:
                    clique_weights.append(sum(weights_in_clique) / len(weights_in_clique))

        avg_clique_weight = round(float(np.mean(clique_weights)), 4) if clique_weights else 0.0

        logger.info(
            f"Candidate '{cand_name}' simulation: formed {len(new_cliques)} new cliques, "
            f"rescued {len(rescued_orphans)} orphans"
        )

        return CandidateSimulationResult(
            candidate_id=cand_id,
            candidate_name=cand_name,
            candidate_category=cand_category,
            compatible_neighbors_count=degree_c,
            delta_clique_count=len(new_cliques),
            rescued_orphan_ids=sorted(list(rescued_orphans)),
            rescued_orphan_count=len(rescued_orphans),
            new_cliques=new_cliques,
            average_new_clique_weight=avg_clique_weight,
        )

    @classmethod
    def simulate_candidate_batch(
        cls,
        graph: nx.Graph,
        candidates: List[Dict[str, Any] | CandidateCatalogItem],
        orphan_node_ids: Optional[Set[str]] = None,
        min_clique_size: int = 3,
        min_threshold: float = 0.35,
    ) -> List[CandidateSimulationResult]:
        """
        Simulates all candidates independently in isolated virtual runs.
        """
        results = []
        for cand in candidates:
            res = cls.simulate_candidate_addition(
                graph=graph,
                candidate=cand,
                orphan_node_ids=orphan_node_ids,
                min_clique_size=min_clique_size,
                min_threshold=min_threshold,
            )
            results.append(res)
        return results
