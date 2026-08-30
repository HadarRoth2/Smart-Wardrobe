"""
Max-Weight Clique Outfit Recommendation Engine.
Searches the in-memory NetworkX k-Partite wardrobe graph for optimal mutually compatible outfit combinations.
"""

import heapq
import random
import logging
from typing import Any, Dict, List, Optional, Set, Tuple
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
    avoid_colors = [str(c).strip().lower() for c in styling_context.get("avoid_colors", []) if c]
    
    # Simple color name/hex approximations
    color_name_map = {
        "black": "#000000", "שחור": "#000000",
        "white": "#ffffff", "לבן": "#ffffff",
        "red": "#ff0000", "אדום": "#ff0000",
        "blue": "#0000ff", "כחול": "#0000ff",
        "green": "#008000", "ירוק": "#008000",
        "yellow": "#ffff00", "צהוב": "#ffff00",
        "pink": "#ffc0cb", "ורוד": "#ffc0cb",
        "purple": "#800080", "סגול": "#800080",
        "brown": "#a52a2a", "חום": "#a52a2a",
        "grey": "#808080", "gray": "#808080", "אפור": "#808080",
        "beige": "#f5f5dc", "בז'": "#f5f5dc",
    }
    
    for ac in avoid_colors:
        if ac == color_hex:
            return -10.0
        if ac in color_name_map and color_name_map[ac] == color_hex:
            return -10.0
        item_name = str(node_data.get("name", "")).lower()
        if ac in item_name:
            return -10.0
        
    score = 0.0
    style_tags = [str(t).strip().lower() for t in node_data.get("style_tags", []) if t]
    category = str(node_data.get("category", "")).strip().lower()
    
    # Occasion and style vibe flags
    occasion = str(styling_context.get("occasion", "")).strip().lower()
    style_vibes = [str(v).strip().lower() for v in styling_context.get("style_vibe", []) if v]
    
    is_sporty = (occasion == "sports") or any(v in style_vibes for v in ("sporty", "sports", "activewear", "gym"))
    is_formal = (occasion in ("formal", "business", "work")) or any(v in style_vibes for v in ("formal", "elegant", "office", "business", "professional"))
    is_date = (occasion in ("date_night", "party", "social")) or any(v in style_vibes for v in ("romantic", "date", "party", "chic"))
    
    # 2. Sporty Alignment
    if is_sporty:
        if any(tag in style_tags for tag in ("sporty", "sports", "activewear", "gym", "comfortable", "casual")):
            score += 0.5
        if any(tag in style_tags for tag in ("formal", "elegant", "office", "business", "chic", "party")):
            score -= 0.8
        if category == "shoes" and any(tag in style_tags for tag in ("heels", "sandals", "boots", "loafers")):
            score -= 0.8
            
    # 3. Formal/Elegant Alignment
    if is_formal:
        if any(tag in style_tags for tag in ("formal", "elegant", "office", "business", "work", "chic")):
            score += 0.5
        if any(tag in style_tags for tag in ("sporty", "activewear", "streetwear", "casual")):
            score -= 0.6
        if category == "shoes" and any(tag in style_tags for tag in ("sneakers", "sporty")):
            score -= 0.6
            
    # 4. Date Night Alignment
    if is_date:
        if any(tag in style_tags for tag in ("chic", "elegant", "romantic", "date", "party", "night")):
            score += 0.4
        if any(tag in style_tags for tag in ("sporty", "activewear")):
            score -= 0.6
        if category == "shoes" and any(tag in style_tags for tag in ("sneakers", "sporty")):
            score -= 0.5

    # 5. General Vibe matching
    for vibe in style_vibes:
        if vibe in style_tags:
            score += 0.2
            
    # 6. Formality matching
    formality_level = styling_context.get("formality_level", 1)
    if formality_level >= 4:
        if any(tag in style_tags for tag in ("formal", "elegant", "chic")):
            score += 0.3
        if any(tag in style_tags for tag in ("sporty", "casual")):
            score -= 0.5
    elif formality_level <= 2:
        if any(tag in style_tags for tag in ("casual", "comfortable", "basic")):
            score += 0.2
        if any(tag in style_tags for tag in ("formal", "elegant")):
            score -= 0.4
            
    return score


class OutfitRecommendationEngine:
    """
    Max-Weight Clique Outfit Recommendation Engine.
    """

    def find_best_outfits(
        self,
        graph: nx.Graph,
        query_embedding: Optional[List[float]] = None,
        styling_context: Optional[Dict[str, Any]] = None,
        top_k: int = 3,
        require_outerwear: bool = False,
        shuffle: bool = False,
    ) -> List[Dict[str, Any]]:
        """
        Find top_k highest scoring outfit combinations (cliques) in the wardrobe graph.

        Supported Templates:
        - Standard: 1 top + 1 bottom + 1 shoes (+ optional 1 outerwear)
        - One-Piece: 1 one_piece + 1 shoes (+ optional 1 outerwear)

        Scoring:
        Final_Score = S_edges * S_relevance (Multiplicative Scoring)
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

        # 2. Compute hybrid relevance scores per node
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

        # 3. Pre-build edge weights map & adjacency sets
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
                    
                    # Multiplicative score
                    score_3 = s_edges_3 * s_rel_3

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

                                rel_o = node_relevance.get(o, 0.5)
                                s_rel_4 = (rel_t + rel_b + rel_s + rel_o) / 4.0
                                
                                # Multiplicative score
                                score_4 = s_edges_4 * s_rel_4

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
            rel_op = node_relevance.get(op, 0.5)

            for s in valid_shoes:
                base_nodes = (op, s)
                w_ops = edge_weights_map[(op, s)]
                s_edges_2 = w_ops

                rel_s = node_relevance.get(s, 0.5)
                s_rel_2 = (rel_op + rel_s) / 2.0
                
                # Multiplicative score
                score_2 = s_edges_2 * s_rel_2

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

                            rel_o = node_relevance.get(o, 0.5)
                            s_rel_3 = (rel_op + rel_s + rel_o) / 3.0
                            
                            # Multiplicative score
                            score_3 = s_edges_3 * s_rel_3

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
                rel_t = node_relevance.get(t, 0.5)
                for b in (t_neighbors & bottoms):
                    w = edge_weights_map[(t, b)]
                    rel = (rel_t + node_relevance.get(b, 0.5)) / 2.0
                    score = w * rel
                    add_item(score, w, rel, "standard", (t, b))
                for s in (t_neighbors & shoes):
                    w = edge_weights_map[(t, s)]
                    rel = (rel_t + node_relevance.get(s, 0.5)) / 2.0
                    score = w * rel
                    add_item(score, w, rel, "standard", (t, s))
            for b in bottoms:
                b_neighbors = adj[b]
                rel_b = node_relevance.get(b, 0.5)
                for s in (b_neighbors & shoes):
                    w = edge_weights_map[(b, s)]
                    rel = (rel_b + node_relevance.get(s, 0.5)) / 2.0
                    score = w * rel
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
