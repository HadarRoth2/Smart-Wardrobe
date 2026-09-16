"""
Max-Weight Clique Outfit Recommendation Engine.
Searches the in-memory NetworkX k-Partite wardrobe graph for optimal mutually compatible outfit combinations.
Incorporates:
- Multi-edge compatibility scoring
- Contextual & semantic prompt relevance
- Adaptive taste centroid alignment (EPIC-3 Personalization)
- Exponential decay wear recency penalties (EPIC-3 Recency)
- Controlled Top-K Softmax sampling with temperature parameter (EPIC-3 Stochastic Sampling)
"""

import heapq
import random
import logging
from typing import Any, Dict, List, Optional, Set, Tuple, Union
import networkx as nx
import numpy as np

from app.services.graph_service import normalize_category
from app.services.scoring_service import compute_cosine_similarity

logger = logging.getLogger(__name__)


def compute_metadata_relevance(node_data: Dict[str, Any], styling_context: Dict[str, Any]) -> float:
    """
    Computes a relevance score adjustment (between -1.0 and 1.0) based on
    structured styling constraints like avoided colors, style vibes, occasion, and formality.
    """
    # 1. Color Filtering: If color matches any avoided colors, penalize heavily
    color_hex = str(node_data.get("color_hex", "")).strip().lower()
    avoided_colors = [c.strip().lower() for c in (styling_context.get("avoid_colors") or [])]
    if color_hex in avoided_colors:
        return -10.0  # Hard negative / filter

    relevance_boost = 0.0

    # 2. Preferred Colors Boost
    preferred_colors = [c.strip().lower() for c in (styling_context.get("preferred_colors") or [])]
    if color_hex in preferred_colors:
        relevance_boost += 0.4

    # 3. Formality Alignment
    context_formality = styling_context.get("formality")
    if context_formality:
        item_tags = [t.lower() for t in (node_data.get("style_tags") or [])]
        if context_formality.lower() in item_tags:
            relevance_boost += 0.3

    # 4. Style Vibe Alignment
    style_vibes = [v.lower() for v in (styling_context.get("style_vibe") or [])]
    if style_vibes:
        item_tags = [t.lower() for t in (node_data.get("style_tags") or [])]
        overlap = set(style_vibes) & set(item_tags)
        if overlap:
            relevance_boost += 0.3 * len(overlap)

    return float(min(1.0, max(-1.0, relevance_boost)))


def sample_top_k_outfits(
    candidate_outfits: List[Dict[str, Any]],
    k: int = 8,
    temperature: float = 0.5,
    num_recommendations: int = 3,
    deterministic: bool = False,
    random_seed: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """
    Controlled Top-K Softmax sampling with temperature parameter (tau) over candidate outfits.
    
    Formula:
        S_scaled = (S - max(S)) / tau
        P(outfit_m) = exp(S_scaled_m) / sum(exp(S_scaled_j))
        
    Args:
        candidate_outfits: List of candidate outfit dicts containing 'total_score'.
        k: Size of the candidate pool from which to sample.
        temperature: Softmax temperature tau (>0). Lower concentrates mass on rank 1, higher flattens.
        num_recommendations: Number of distinct outfits to select.
        deterministic: If True, bypasses sampling and selects top outfits by score.
        random_seed: Optional numpy random seed for reproducibility in tests.
        
    Returns:
        List[Dict[str, Any]]: Sampled list of distinct outfits with selection probabilities.
    """
    if not candidate_outfits:
        return []

    # Sort all candidates descending by total_score
    sorted_candidates = sorted(candidate_outfits, key=lambda x: x.get("total_score", 0.0), reverse=True)

    # Prune to Top-K pool (ensure pool is at least num_recommendations if available)
    pool_size = max(k, num_recommendations)
    pool = sorted_candidates[:pool_size]

    n_select = min(num_recommendations, len(pool))
    if n_select == 0:
        return []

    # If deterministic mode is requested or temperature is effectively zero
    if deterministic or temperature <= 1e-4:
        selected = [dict(it) for it in pool[:n_select]]
        for item in selected:
            item["selection_probability"] = 1.0
            item["temperature"] = float(temperature)
        return selected

    # Extract score vector S
    scores = np.array([float(o.get("total_score", 0.0)) for o in pool], dtype=np.float64)

    # Numerically stable Softmax calculation
    tau = max(1e-4, float(temperature))
    scaled_scores = (scores - np.max(scores)) / tau
    exp_scores = np.exp(scaled_scores)
    sum_exp = np.sum(exp_scores)

    if sum_exp <= 0 or np.isnan(sum_exp) or np.isinf(sum_exp):
        probabilities = np.ones(len(pool)) / len(pool)
    else:
        probabilities = exp_scores / sum_exp

    # Re-normalize to guarantee exact sum to 1.0 for np.random.choice
    probabilities = probabilities / np.sum(probabilities)

    # Set random seed if provided (useful for deterministic tests)
    rng = np.random.default_rng(random_seed) if random_seed is not None else np.random.default_rng()

    # Sample without replacement
    chosen_indices = rng.choice(len(pool), size=n_select, replace=False, p=probabilities)

    # Sort sampled results descending by total_score for presentation clarity
    chosen_indices = sorted(chosen_indices, key=lambda idx: pool[idx].get("total_score", 0.0), reverse=True)

    results = []
    for idx in chosen_indices:
        outfit = dict(pool[idx])
        outfit["selection_probability"] = round(float(probabilities[idx]), 4)
        outfit["temperature"] = round(float(temperature), 4)
        results.append(outfit)

    return results


class OutfitRecommendationEngine:
    """
    Candidate Generation & Ranking Engine for smart wardrobe outfits.
    Evaluates subgraphs/cliques in the user wardrobe graph and scores combinations using:
    S_composite = w_compat * S_edges + w_context * S_relevance + w_style * S_style
    S_final = S_composite * P_outfit_recency
    Followed by controlled Top-K Softmax sampling.
    """

    def find_best_outfits(
        self,
        graph: nx.Graph,
        query_embedding: Optional[List[float]] = None,
        styling_context: Optional[Dict[str, Any]] = None,
        user_style_centroid: Optional[Union[List[float], np.ndarray]] = None,
        item_recency_penalties: Optional[Dict[str, float]] = None,
        top_k: int = 3,
        temperature: float = 0.5,
        k_candidates: int = 8,
        deterministic: bool = False,
        random_seed: Optional[int] = None,
        require_outerwear: bool = False,
        shuffle: bool = False,
    ) -> List[Dict[str, Any]]:
        """
        Find top_k highest scoring outfit combinations (cliques) in the wardrobe graph.

        Supported Templates:
        - Standard: 1 top + 1 bottom + 1 shoes (+ optional 1 outerwear)
        - One-Piece: 1 one_piece + 1 shoes (+ optional 1 outerwear)

        Composite Scoring (EPIC-3 Sub-Task 1.4 & 2.1):
        S_composite = w_compat * S_edges + w_context * S_relevance + w_style * S_style
        S_final = S_composite * P_outfit_recency
        - Warm State (Personalized): w_compat = 0.40, w_context = 0.40, w_style = 0.20 (sum = 1.0)
        - Cold Start (No profile):  w_compat = 0.50, w_context = 0.50, w_style = 0.00 (sum = 1.0)

        Sampling (EPIC-3 Sub-Task 2.2):
        Top-K Softmax sampling with temperature parameter over generated candidates.
        """
        if graph.number_of_nodes() == 0:
            return []

        # Determine if we have query context
        has_prompt = query_embedding is not None
        has_styling_ctx = styling_context is not None and isinstance(styling_context, dict)
        node_relevance: Dict[str, float] = {}

        # 1. Pre-compute unit vector representation of query embedding if provided
        q_unit = None
        if has_prompt:
            q_arr = query_embedding if isinstance(query_embedding, np.ndarray) else np.asarray(query_embedding, dtype=np.float32)
            if q_arr.size > 0:
                q_norm = float(np.linalg.norm(q_arr))
                q_unit = q_arr / q_norm if q_norm > 0 else q_arr

        # 2. Pre-compute unit vector representation of user style centroid (EPIC-3)
        v_style_unit = None
        has_style = user_style_centroid is not None and len(user_style_centroid) > 0
        if has_style:
            s_arr = user_style_centroid if isinstance(user_style_centroid, np.ndarray) else np.asarray(user_style_centroid, dtype=np.float32)
            if s_arr.size > 0:
                s_norm = float(np.linalg.norm(s_arr))
                v_style_unit = s_arr / s_norm if s_norm > 0 else s_arr

        # Determine dynamic composite score weights
        if has_style and v_style_unit is not None:
            w_compat = 0.40
            w_context = 0.40
            w_style = 0.20
        else:
            w_compat = 0.50
            w_context = 0.50
            w_style = 0.00

        # 3. Compute hybrid relevance and style alignment scores per node
        node_style_score: Dict[str, float] = {}

        for n, data in graph.nodes(data=True):
            node_id = str(n)
            
            # Base semantic relevance (from CLIP)
            clip_rel = 0.5  # Default middle score if no prompt/embedding
            if has_prompt:
                unit_v = data.get("_unit_vec")
                if unit_v is not None and q_unit is not None:
                    dot = float(np.dot(q_unit, unit_v))
                    dot = max(-1.0, min(1.0, dot))
                    clip_rel = (dot + 1.0) / 2.0
                else:
                    clip_rel = compute_cosine_similarity(query_embedding, data.get("embedding"))
            
            # Metadata-based rule relevance (from parsed Gemini context)
            meta_rel = 0.0
            if has_styling_ctx:
                meta_rel = compute_metadata_relevance(data, styling_context)

            # Check if strictly filtered out (e.g. avoided color matched)
            if meta_rel <= -9.0:
                node_relevance[node_id] = 0.0
            else:
                # Scale metadata relevance from [-1.0, 1.0] to [0.0, 1.0]
                meta_scaled = max(0.0, min(1.0, (meta_rel + 1.0) / 2.0))
                
                # Combine CLIP semantic and Metadata rules
                if has_prompt:
                    node_relevance[node_id] = 0.50 * clip_rel + 0.50 * meta_scaled
                else:
                    node_relevance[node_id] = meta_scaled

            # Add random perturbation if shuffling is requested to introduce novel variations
            if shuffle:
                node_relevance[node_id] += random.uniform(-0.15, 0.15)
                node_relevance[node_id] = max(0.0, min(1.0, node_relevance[node_id]))

            # Style alignment score against user centroid
            if has_style and v_style_unit is not None:
                unit_v = data.get("_unit_vec")
                if unit_v is not None:
                    dot = float(np.dot(v_style_unit, unit_v))
                else:
                    dot = compute_cosine_similarity(v_style_unit, data.get("embedding"))
                dot = max(-1.0, min(1.0, dot))
                node_style_score[node_id] = (dot + 1.0) / 2.0
            else:
                node_style_score[node_id] = 0.0

        # 4. Pre-build edge weights map & adjacency sets
        edge_weights_map: Dict[Tuple[str, str], float] = {}
        for u, v, data in graph.edges(data=True):
            w = float(data.get("weight", 0.0))
            if shuffle:
                w += random.uniform(-0.15, 0.15)
                w = max(0.0, min(1.0, w))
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

        # Helper to compute composite score and recency penalty across nodes
        def compute_candidate_score(s_edges: float, s_rel: float, node_ids: Tuple[str, ...]) -> Tuple[float, float, float]:
            if has_style and v_style_unit is not None:
                s_style = sum(node_style_score.get(n, 0.0) for n in node_ids) / float(len(node_ids))
            else:
                s_style = 0.0
            
            s_comp = (w_compat * s_edges) + (w_context * s_rel) + (w_style * s_style)
            
            # Recency wear penalty multiplier (EPIC-3 Sub-Task 2.1)
            if item_recency_penalties:
                p_recency = sum(item_recency_penalties.get(str(n), 1.0) for n in node_ids) / float(len(node_ids))
            else:
                p_recency = 1.0

            s_final = s_comp * p_recency
            return min(1.0, max(0.0, float(s_final))), float(s_style), float(p_recency)

        # Min-heap to retain candidate pool for sampling
        candidate_pool_size = max(k_candidates * 2, top_k * 4, 20)
        candidate_heap: List[Tuple[float, float, float, float, float, str, Tuple[str, ...]]] = []

        def add_item(score: float, s_edges: float, s_rel: float, s_style: float, p_recency: float, tmpl_type: str, nodes: Tuple[str, ...]):
            item = (score, s_edges, s_rel, s_style, p_recency, tmpl_type, nodes)
            if len(candidate_heap) < candidate_pool_size:
                heapq.heappush(candidate_heap, item)
            elif score > candidate_heap[0][0]:
                heapq.heapreplace(candidate_heap, item)
        # Extract layer constraints from styling context
        layer_constraints = None
        if styling_context:
            if isinstance(styling_context, dict):
                layer_constraints = styling_context.get("layer_constraints")
            elif hasattr(styling_context, "layer_constraints"):
                layer_constraints = styling_context.layer_constraints

        # In single_layer conditions (e.g. warm/hot/summer weather >= 24°C / 31°C), NEVER attach outerwear unless require_outerwear is explicitly True
        allow_outerwear = bool(outerwears)
        if layer_constraints == "single_layer" and not require_outerwear:
            allow_outerwear = False

        has_outerwear = allow_outerwear

        # -------------------------------------------------------------
        # 1. Standard Template Candidates (Tops + Bottoms + Shoes (+ Outerwear))
        # -------------------------------------------------------------
        for t in tops:
            t_neighbors = adj[t]
            cand_b_set = t_neighbors & bottoms
            cand_s_set = t_neighbors & shoes
            if not cand_b_set or not cand_s_set:
                continue

            # Candidate neighbor pruning for dense graph scaling
            cand_b = sorted(cand_b_set, key=lambda b: edge_weights_map[(t, b)], reverse=True)[:8] if len(cand_b_set) > 8 else list(cand_b_set)
            cand_s_list = sorted(cand_s_set, key=lambda s: edge_weights_map[(t, s)], reverse=True)[:8] if len(cand_s_set) > 8 else list(cand_s_set)
            cand_s = set(cand_s_list)

            for b in cand_b:
                b_neighbors = adj[b]
                valid_shoes = cand_s & b_neighbors
                if not valid_shoes:
                    continue

                w_tb = edge_weights_map[(t, b)]
                rel_t = node_relevance.get(t, 0.5)
                rel_b = node_relevance.get(b, 0.5)

                for s in valid_shoes:
                    base_nodes = (t, b, s)
                    w_ts = edge_weights_map[(t, s)]
                    w_bs = edge_weights_map[(b, s)]
                    base_edge_sum = w_tb + w_ts + w_bs
                    s_edges_3 = base_edge_sum / 3.0

                    rel_s = node_relevance.get(s, 0.5)
                    s_rel_3 = (rel_t + rel_b + rel_s) / 3.0
                    
                    score_3, s_style_3, p_rec_3 = compute_candidate_score(s_edges_3, s_rel_3, base_nodes)

                    if not require_outerwear:
                        add_item(score_3, s_edges_3, s_rel_3, s_style_3, p_rec_3, "standard", base_nodes)

                    if has_outerwear:
                        s_neighbors = adj[s]
                        cand_o = t_neighbors & b_neighbors & s_neighbors & outerwears
                        if cand_o:
                            best_o = None
                            best_4_score = -1.0
                            best_4_edges = 0.0
                            best_4_rel = 0.0
                            best_4_style = 0.0
                            best_4_rec = 1.0

                            for o in cand_o:
                                w_to = edge_weights_map[(t, o)]
                                w_bo = edge_weights_map[(b, o)]
                                w_so = edge_weights_map[(s, o)]
                                s_edges_4 = (base_edge_sum + w_to + w_bo + w_so) / 6.0

                                rel_o = node_relevance.get(o, 0.5)
                                s_rel_4 = (rel_t + rel_b + rel_s + rel_o) / 4.0
                                
                                cand_4_nodes = (t, b, s, o)
                                score_4, s_style_4, p_rec_4 = compute_candidate_score(s_edges_4, s_rel_4, cand_4_nodes)

                                if score_4 > best_4_score:
                                    best_4_score = score_4
                                    best_4_edges = s_edges_4
                                    best_4_rel = s_rel_4
                                    best_4_style = s_style_4
                                    best_4_rec = p_rec_4
                                    best_o = o

                            if best_o is not None:
                                add_item(best_4_score, best_4_edges, best_4_rel, best_4_style, best_4_rec, "standard", (t, b, s, best_o))

        # -------------------------------------------------------------
        # 2. One-Piece Template Candidates (One_Piece + Shoes (+ Outerwear))
        # -------------------------------------------------------------
        for op in one_pieces:
            op_neighbors = adj[op]
            valid_shoes_set = op_neighbors & shoes
            if not valid_shoes_set:
                continue

            valid_shoes = sorted(valid_shoes_set, key=lambda s: edge_weights_map[(op, s)], reverse=True)[:8] if len(valid_shoes_set) > 8 else list(valid_shoes_set)
            rel_op = node_relevance.get(op, 0.5)

            for s in valid_shoes:
                base_nodes = (op, s)
                w_ops = edge_weights_map[(op, s)]
                s_edges_2 = w_ops

                rel_s = node_relevance.get(s, 0.5)
                s_rel_2 = (rel_op + rel_s) / 2.0
                
                score_2, s_style_2, p_rec_2 = compute_candidate_score(s_edges_2, s_rel_2, base_nodes)

                if not require_outerwear:
                    add_item(score_2, s_edges_2, s_rel_2, s_style_2, p_rec_2, "one_piece", base_nodes)

                if has_outerwear:
                    s_neighbors = adj[s]
                    cand_o = op_neighbors & s_neighbors & outerwears
                    if cand_o:
                        best_o = None
                        best_3_score = -1.0
                        best_3_edges = 0.0
                        best_3_rel = 0.0
                        best_3_style = 0.0
                        best_3_rec = 1.0

                        for o in cand_o:
                            w_opo = edge_weights_map[(op, o)]
                            w_so = edge_weights_map[(s, o)]
                            s_edges_3 = (w_ops + w_opo + w_so) / 3.0

                            rel_o = node_relevance.get(o, 0.5)
                            s_rel_3 = (rel_op + rel_s + rel_o) / 3.0
                            
                            cand_3_nodes = (op, s, o)
                            score_3, s_style_3, p_rec_3 = compute_candidate_score(s_edges_3, s_rel_3, cand_3_nodes)

                            if score_3 > best_3_score:
                                best_3_score = score_3
                                best_3_edges = s_edges_3
                                best_3_rel = s_rel_3
                                best_3_style = s_style_3
                                best_3_rec = p_rec_3
                                best_o = o

                        if best_o is not None:
                            add_item(best_3_score, best_3_edges, best_3_rel, best_3_style, best_3_rec, "one_piece", (op, s, best_o))

        # -------------------------------------------------------------
        # 3. Fallback: Partial 2-Piece Combinations if no full clique candidate found
        # -------------------------------------------------------------
        if not candidate_heap and not require_outerwear:
            for t in tops:
                t_neighbors = adj[t]
                rel_t = node_relevance.get(t, 0.5)
                for b in (t_neighbors & bottoms):
                    w = edge_weights_map[(t, b)]
                    rel = (rel_t + node_relevance.get(b, 0.5)) / 2.0
                    nodes_2 = (t, b)
                    score, s_style, p_rec = compute_candidate_score(w, rel, nodes_2)
                    add_item(score, w, rel, s_style, p_rec, "standard", nodes_2)
                for s in (t_neighbors & shoes):
                    w = edge_weights_map[(t, s)]
                    rel = (rel_t + node_relevance.get(s, 0.5)) / 2.0
                    nodes_2 = (t, s)
                    score, s_style, p_rec = compute_candidate_score(w, rel, nodes_2)
                    add_item(score, w, rel, s_style, p_rec, "standard", nodes_2)
            for b in bottoms:
                b_neighbors = adj[b]
                rel_b = node_relevance.get(b, 0.5)
                for s in (b_neighbors & shoes):
                    w = edge_weights_map[(b, s)]
                    rel = (rel_b + node_relevance.get(s, 0.5)) / 2.0
                    nodes_2 = (b, s)
                    score, s_style, p_rec = compute_candidate_score(w, rel, nodes_2)
                    add_item(score, w, rel, s_style, p_rec, "standard", nodes_2)

        if not candidate_heap:
            return []

        # Sort extracted candidates descending by score
        candidates_sorted = sorted(candidate_heap, key=lambda x: x[0], reverse=True)

        # Deduplicate outfits by node ID set and construct clean candidate dicts
        candidate_pool: List[Dict[str, Any]] = []
        seen_sets: Set[Tuple[str, ...]] = set()

        for total_score, edge_score, relevance_score, style_score, recency_penalty, template_type, nodes in candidates_sorted:
            sorted_nodes = tuple(sorted(nodes))
            if sorted_nodes not in seen_sets:
                seen_sets.add(sorted_nodes)

                # Clean item dicts
                items_data = []
                for n in nodes:
                    item_dict = dict(graph.nodes[n])
                    if "id" not in item_dict:
                        item_dict["id"] = str(n)
                    item_dict.pop("_unit_vec", None)
                    item_dict.pop("_np_embedding", None)
                    item_dict.pop("_has_pattern", None)
                    items_data.append(item_dict)

                outfit = {
                    "items": items_data,
                    "total_score": round(total_score, 4),
                    "edge_score": round(edge_score, 4),
                    "relevance_score": round(relevance_score, 4),
                    "style_score": round(style_score, 4),
                    "recency_penalty": round(recency_penalty, 4),
                    "template_type": template_type,
                }
                candidate_pool.append(outfit)

        # Apply controlled Top-K Softmax sampling
        sampled_outfits = sample_top_k_outfits(
            candidate_outfits=candidate_pool,
            k=k_candidates,
            temperature=temperature,
            num_recommendations=top_k,
            deterministic=deterministic,
            random_seed=random_seed,
        )

        return sampled_outfits
