"""
Max-Weight Clique Outfit Recommendation Engine.
Searches the in-memory NetworkX k-Partite wardrobe graph for optimal mutually compatible outfit combinations.
"""

import heapq
from typing import Any, Dict, List, Optional, Set, Tuple
import networkx as nx
import numpy as np

from app.services.graph_service import normalize_category
from app.services.scoring_service import compute_cosine_similarity


class OutfitRecommendationEngine:
    """
    Max-Weight Clique Outfit Recommendation Engine.
    """

    def find_best_outfits(
        self,
        graph: nx.Graph,
        query_embedding: Optional[List[float]] = None,
        top_k: int = 3,
        require_outerwear: bool = False,
    ) -> List[Dict[str, Any]]:
        """
        Find top_k highest scoring outfit combinations (cliques) in the wardrobe graph.

        Supported Templates:
        - Standard: 1 top + 1 bottom + 1 shoes (+ optional 1 outerwear)
        - One-Piece: 1 one_piece + 1 shoes (+ optional 1 outerwear)

        Scoring:
        Final_Score = (1 - lambda) * S_edges + lambda * S_relevance
        (lambda = 0.35 if query_embedding is provided, else 0.0)
        """
        if graph.number_of_nodes() == 0:
            return []

        lambda_weight = 0.35 if query_embedding is not None else 0.0

        # Pre-compute relevance score per node if query_embedding is provided
        node_relevance: Dict[str, float] = {}
        if query_embedding is not None:
            q_arr = query_embedding if isinstance(query_embedding, np.ndarray) else np.asarray(query_embedding, dtype=np.float32)
            if q_arr.size > 0:
                q_norm = float(np.linalg.norm(q_arr))
                q_unit = q_arr / q_norm if q_norm > 0 else q_arr
                for n, data in graph.nodes(data=True):
                    unit_v = data.get("_unit_vec")
                    if unit_v is not None:
                        dot = float(np.dot(q_unit, unit_v))
                        dot = max(-1.0, min(1.0, dot))
                        node_relevance[str(n)] = (dot + 1.0) / 2.0
                    else:
                        node_relevance[str(n)] = compute_cosine_similarity(query_embedding, data.get("embedding"))

        # Pre-build edge weights map & adjacency sets for ultra-fast candidate clique evaluation
        edge_weights_map: Dict[Tuple[str, str], float] = {}
        for u, v, data in graph.edges(data=True):
            w = float(data.get("weight", 0.0))
            su, sv = str(u), str(v)
            edge_weights_map[(su, sv)] = w
            edge_weights_map[(sv, su)] = w

        adj: Dict[str, Set[str]] = {}
        nodes_by_cat: Dict[str, List[str]] = {}
        for n, data in graph.nodes(data=True):
            node_id = str(n)
            adj[node_id] = set(graph.neighbors(n))
            cat = normalize_category(data.get("category"))
            nodes_by_cat.setdefault(cat, []).append(node_id)

        tops = set(nodes_by_cat.get("tops", []))
        bottoms = set(nodes_by_cat.get("bottoms", []))
        shoes = set(nodes_by_cat.get("shoes", []))
        outerwears = set(nodes_by_cat.get("outerwear", []))
        one_pieces = set(nodes_by_cat.get("one_piece", []))

        # Min-heap to retain top candidates
        max_heap_size = max(15, top_k * 4)
        candidate_heap: List[Tuple[float, float, float, str, Tuple[str, ...]]] = []

        def add_item(score: float, s_edges: float, s_rel: float, tmpl_type: str, nodes: Tuple[str, ...]):
            score = min(1.0, max(0.0, float(score)))
            item = (score, s_edges, s_rel, tmpl_type, nodes)
            if len(candidate_heap) < max_heap_size:
                heapq.heappush(candidate_heap, item)
            elif score > candidate_heap[0][0]:
                heapq.heapreplace(candidate_heap, item)

        has_outerwear = bool(outerwears)

        # -------------------------------------------------------------
        # 1. Standard Template Candidates (Tops + Bottoms + Shoes (+ Outerwear))
        # -------------------------------------------------------------
        for t in tops:
            t_neighbors = adj[t]
            cand_b_set = t_neighbors & bottoms
            cand_s_set = t_neighbors & shoes
            if not cand_b_set or not cand_s_set:
                continue

            # Candidate neighbor pruning for dense graph scaling (top 8 neighbors per category)
            cand_b = sorted(cand_b_set, key=lambda b: edge_weights_map[(t, b)], reverse=True)[:8] if len(cand_b_set) > 8 else list(cand_b_set)
            cand_s_list = sorted(cand_s_set, key=lambda s: edge_weights_map[(t, s)], reverse=True)[:8] if len(cand_s_set) > 8 else list(cand_s_set)
            cand_s = set(cand_s_list)

            for b in cand_b:
                b_neighbors = adj[b]
                valid_shoes = cand_s & b_neighbors
                if not valid_shoes:
                    continue

                w_tb = edge_weights_map[(t, b)]
                rel_t = node_relevance.get(t, 0.0) if node_relevance else 0.0
                rel_b = node_relevance.get(b, 0.0) if node_relevance else 0.0

                for s in valid_shoes:
                    base_nodes = (t, b, s)
                    w_ts = edge_weights_map[(t, s)]
                    w_bs = edge_weights_map[(b, s)]
                    base_edge_sum = w_tb + w_ts + w_bs
                    s_edges_3 = base_edge_sum / 3.0

                    if node_relevance:
                        rel_s = node_relevance.get(s, 0.0)
                        base_rel_sum = rel_t + rel_b + rel_s
                        s_rel_3 = base_rel_sum / 3.0
                        score_3 = (1.0 - lambda_weight) * s_edges_3 + lambda_weight * s_rel_3
                    else:
                        base_rel_sum = 0.0
                        s_rel_3 = 0.0
                        score_3 = s_edges_3

                    if not require_outerwear:
                        add_item(score_3, s_edges_3, s_rel_3, "standard", base_nodes)

                    if has_outerwear:
                        s_neighbors = adj[s]
                        cand_o = t_neighbors & b_neighbors & s_neighbors & outerwears
                        if cand_o:
                            best_o = None
                            best_4_score = -1.0
                            best_4_edges = 0.0
                            best_4_rel = 0.0

                            for o in cand_o:
                                w_to = edge_weights_map[(t, o)]
                                w_bo = edge_weights_map[(b, o)]
                                w_so = edge_weights_map[(s, o)]
                                s_edges_4 = (base_edge_sum + w_to + w_bo + w_so) / 6.0

                                if node_relevance:
                                    rel_o = node_relevance.get(o, 0.0)
                                    s_rel_4 = (base_rel_sum + rel_o) / 4.0
                                    score_4 = (1.0 - lambda_weight) * s_edges_4 + lambda_weight * s_rel_4
                                else:
                                    s_rel_4 = 0.0
                                    score_4 = s_edges_4

                                if score_4 > best_4_score:
                                    best_4_score = score_4
                                    best_4_edges = s_edges_4
                                    best_4_rel = s_rel_4
                                    best_o = o

                            if best_o is not None:
                                add_item(best_4_score, best_4_edges, best_4_rel, "standard", (t, b, s, best_o))

        # -------------------------------------------------------------
        # 2. One-Piece Template Candidates (One_Piece + Shoes (+ Outerwear))
        # -------------------------------------------------------------
        for op in one_pieces:
            op_neighbors = adj[op]
            valid_shoes_set = op_neighbors & shoes
            if not valid_shoes_set:
                continue

            valid_shoes = sorted(valid_shoes_set, key=lambda s: edge_weights_map[(op, s)], reverse=True)[:8] if len(valid_shoes_set) > 8 else list(valid_shoes_set)
            rel_op = node_relevance.get(op, 0.0) if node_relevance else 0.0

            for s in valid_shoes:
                base_nodes = (op, s)
                w_ops = edge_weights_map[(op, s)]
                s_edges_2 = w_ops

                if node_relevance:
                    rel_s = node_relevance.get(s, 0.0)
                    base_rel_sum = rel_op + rel_s
                    s_rel_2 = base_rel_sum / 2.0
                    score_2 = (1.0 - lambda_weight) * s_edges_2 + lambda_weight * s_rel_2
                else:
                    base_rel_sum = 0.0
                    s_rel_2 = 0.0
                    score_2 = s_edges_2

                if not require_outerwear:
                    add_item(score_2, s_edges_2, s_rel_2, "one_piece", base_nodes)

                if has_outerwear:
                    s_neighbors = adj[s]
                    cand_o = op_neighbors & s_neighbors & outerwears
                    if cand_o:
                        best_o = None
                        best_3_score = -1.0
                        best_3_edges = 0.0
                        best_3_rel = 0.0

                        for o in cand_o:
                            w_opo = edge_weights_map[(op, o)]
                            w_so = edge_weights_map[(s, o)]
                            s_edges_3 = (w_ops + w_opo + w_so) / 3.0

                            if node_relevance:
                                rel_o = node_relevance.get(o, 0.0)
                                s_rel_3 = (base_rel_sum + rel_o) / 3.0
                                score_3 = (1.0 - lambda_weight) * s_edges_3 + lambda_weight * s_rel_3
                            else:
                                s_rel_3 = 0.0
                                score_3 = s_edges_3

                            if score_3 > best_3_score:
                                best_3_score = score_3
                                best_3_edges = s_edges_3
                                best_3_rel = s_rel_3
                                best_o = o

                        if best_o is not None:
                            add_item(best_3_score, best_3_edges, best_3_rel, "one_piece", (op, s, best_o))

        # -------------------------------------------------------------
        # 3. Fallback: Partial 2-Piece Combinations if no full clique candidate found
        # -------------------------------------------------------------
        if not candidate_heap and not require_outerwear:
            for t in tops:
                t_neighbors = adj[t]
                rel_t = node_relevance.get(t, 0.0) if node_relevance else 0.0
                for b in (t_neighbors & bottoms):
                    w = edge_weights_map[(t, b)]
                    rel = (rel_t + node_relevance.get(b, 0.0)) / 2.0 if node_relevance else 0.0
                    score = (1.0 - lambda_weight) * w + lambda_weight * rel
                    add_item(score, w, rel, "standard", (t, b))
                for s in (t_neighbors & shoes):
                    w = edge_weights_map[(t, s)]
                    rel = (rel_t + node_relevance.get(s, 0.0)) / 2.0 if node_relevance else 0.0
                    score = (1.0 - lambda_weight) * w + lambda_weight * rel
                    add_item(score, w, rel, "standard", (t, s))
            for b in bottoms:
                b_neighbors = adj[b]
                rel_b = node_relevance.get(b, 0.0) if node_relevance else 0.0
                for s in (b_neighbors & shoes):
                    w = edge_weights_map[(b, s)]
                    rel = (rel_b + node_relevance.get(s, 0.0)) / 2.0 if node_relevance else 0.0
                    score = (1.0 - lambda_weight) * w + lambda_weight * rel
                    add_item(score, w, rel, "standard", (b, s))

        if not candidate_heap:
            return []

        # Sort extracted candidates descending by score
        candidates_sorted = sorted(candidate_heap, key=lambda x: x[0], reverse=True)

        # Deduplicate outfits by node ID set and construct clean output dicts for top_k
        unique_outfits: List[Dict[str, Any]] = []
        seen_sets: Set[Tuple[str, ...]] = set()

        for total_score, edge_score, relevance_score, template_type, nodes in candidates_sorted:
            sorted_nodes = tuple(sorted(nodes))
            if sorted_nodes not in seen_sets:
                seen_sets.add(sorted_nodes)

                # Clean item dicts only for returned top outfits
                items_data = []
                for n in nodes:
                    item_dict = dict(graph.nodes[n])
                    item_dict.pop("_unit_vec", None)
                    item_dict.pop("_np_embedding", None)
                    item_dict.pop("_has_pattern", None)
                    items_data.append(item_dict)

                outfit = {
                    "items": items_data,
                    "total_score": round(total_score, 4),
                    "edge_score": round(edge_score, 4),
                    "relevance_score": round(relevance_score, 4),
                    "template_type": template_type,
                }
                unique_outfits.append(outfit)
                if len(unique_outfits) == top_k:
                    break

        return unique_outfits
