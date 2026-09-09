"""
In-Memory k-Partite Wardrobe Graph Construction Service.
Uses NetworkX to build a k-Partite compatibility graph of clothing items.
"""

from typing import Any, Dict, List, Optional
import networkx as nx
import numpy as np

from app.services.scoring_service import (
    _has_pattern,
    evaluate_color_harmony,
    evaluate_style_compatibility,
    can_connect_styles,
)


# Supported clothing categories
SUPPORTED_CATEGORIES = frozenset({
    "tops",
    "bottoms",
    "shoes",
    "outerwear",
    "one_piece",
    "accessories",
})

# Categories that one_piece CANNOT connect to
ONE_PIECE_FORBIDDEN = frozenset({"tops", "bottoms"})


def normalize_category(category: Optional[str]) -> str:
    """Normalize category string to lowercase stripped standard format."""
    if not category or not isinstance(category, str):
        return "unknown"
    cat = category.strip().lower()
    if cat in ("dresses", "dress", "jumpsuit", "one-piece", "onepiece"):
        return "one_piece"
    if cat in ("top", "shirts", "shirt", "t-shirt"):
        return "tops"
    if cat in ("bottom", "pants", "trousers", "skirt", "skirts"):
        return "bottoms"
    if cat in ("shoe", "footwear"):
        return "shoes"
    if cat in ("jacket", "coat", "jackets", "coats"):
        return "outerwear"
    if cat in ("accessory", "bags", "bag"):
        return "accessories"
    return cat


def can_connect_categories(cat_a: str, cat_b: str) -> bool:
    """
    Check if two categories can have an edge between them according to k-Partite rules.
    Rules:
    1. Strictly NO intra-category edges (cat_a == cat_b -> False).
    2. one_piece CANNOT connect to tops or bottoms.
    """
    norm_a = normalize_category(cat_a)
    norm_b = normalize_category(cat_b)

    # 1. No intra-category edges
    if norm_a == norm_b:
        return False

    # 2. Special one_piece rules
    if norm_a == "one_piece" and norm_b in ONE_PIECE_FORBIDDEN:
        return False
    if norm_b == "one_piece" and norm_a in ONE_PIECE_FORBIDDEN:
        return False

    return True


class WardrobeGraphBuilder:
    """
    Constructs an in-memory NetworkX Graph representing clothing item compatibility.
    """

    def build_user_wardrobe_graph(
        self, items: List[Dict[str, Any]], min_threshold: float = 0.35
    ) -> nx.Graph:
        """
        Build a k-Partite NetworkX Graph from user clothing items.

        - Filters for available items (is_in_closet is True/not False).
        - Adds item nodes with metadata.
        - Connects cross-category items with compatibility edge weight >= min_threshold.
        """
        graph = nx.Graph()

        # 1. Filter available items & pre-process metadata for high performance
        valid_items: List[Dict[str, Any]] = []
        for item in items:
            if not isinstance(item, dict):
                continue
            # Filter availability (is_in_closet != False and status != 'in_laundry')
            if item.get("is_in_closet") is False:
                continue
            status_val = str(item.get("status", "")).lower()
            if status_val in ("in_laundry", "donated", "archived"):
                continue

            item_id = str(item.get("id", ""))
            if not item_id:
                continue

            category = normalize_category(item.get("category"))
            item_data = dict(item)
            item_data["id"] = item_id
            item_data["category"] = category

            # Pre-convert and normalize all item embeddings to numpy.ndarray once before pairing loops
            raw_emb = item.get("embedding")
            if raw_emb is not None:
                arr = raw_emb if isinstance(raw_emb, np.ndarray) else np.asarray(raw_emb, dtype=np.float32)
                if arr.size > 0:
                    norm = float(np.linalg.norm(arr))
                    normalized_arr = (arr / norm) if norm > 0 else arr
                    item_data["_unit_vec"] = normalized_arr
                    item_data["_np_embedding"] = arr

            # Pre-compute pattern flag once per item
            item_data["_has_pattern"] = _has_pattern(item.get("style_tags"))

            valid_items.append(item_data)

            # Add node to NetworkX graph with full metadata attributes
            graph.add_node(item_id, **item_data)

        # 2. Group items by category to quickly iterate valid category pairs
        items_by_cat: Dict[str, List[Dict[str, Any]]] = {}
        for item in valid_items:
            items_by_cat.setdefault(item["category"], []).append(item)

        categories = list(items_by_cat.keys())
        n_cats = len(categories)

        for i in range(n_cats):
            cat_a = categories[i]
            list_a = items_by_cat[cat_a]
            for j in range(i + 1, n_cats):
                cat_b = categories[j]
                if not can_connect_categories(cat_a, cat_b):
                    continue

                list_b = items_by_cat[cat_b]

                # Vectorized batch prediction for all pairs between list_a and list_b
                has_vecs_a = all("_np_embedding" in it for it in list_a)
                has_vecs_b = all("_np_embedding" in it for it in list_b)

                sim_mat = None
                if has_vecs_a and has_vecs_b:
                    try:
                        from app.ml.compatibility_model import get_compatibility_manager
                        mat_a = np.vstack([it["_np_embedding"] for it in list_a])
                        mat_b = np.vstack([it["_np_embedding"] for it in list_b])

                        batch_a = np.repeat(mat_a, len(list_b), axis=0)
                        batch_b = np.tile(mat_b, (len(list_a), 1))

                        scores = get_compatibility_manager().predict_batch(batch_a, batch_b)
                        sim_mat = scores.reshape((len(list_a), len(list_b)))
                    except Exception:
                        pass

                if sim_mat is None:
                    has_units_a = all("_unit_vec" in it for it in list_a)
                    has_units_b = all("_unit_vec" in it for it in list_b)
                    if has_units_a and has_units_b:
                        mat_a = np.vstack([it["_unit_vec"] for it in list_a])
                        mat_b = np.vstack([it["_unit_vec"] for it in list_b])
                        sim_mat = (np.clip(np.matmul(mat_a, mat_b.T), -1.0, 1.0) + 1.0) / 2.0

                for idx_a, item_a in enumerate(list_a):
                    color_a = item_a.get("color_hex", "")
                    has_p_a = item_a["_has_pattern"]
                    id_a = item_a["id"]

                    for idx_b, item_b in enumerate(list_b):
                        # Strict style clash check (e.g. sporty leggings with formal heels)
                        if not can_connect_styles(item_a, item_b):
                            continue

                        color_b = item_b.get("color_hex", "")
                        has_p_b = item_b["_has_pattern"]
                        id_b = item_b["id"]

                        if sim_mat is not None:
                            s_semantic = float(sim_mat[idx_a, idx_b])
                        else:
                            s_semantic = 0.5

                        # Style harmony
                        s_style = evaluate_style_compatibility(item_a, item_b)

                        # Color harmony (cached)
                        s_color = evaluate_color_harmony(color_a, color_b)

                        # Pattern compatibility
                        if has_p_a and has_p_b:
                            s_pattern = 0.20
                        elif has_p_a != has_p_b:
                            s_pattern = 1.0
                        else:
                            s_pattern = 0.95

                        weight = round(0.35 * s_semantic + 0.30 * s_style + 0.20 * s_color + 0.15 * s_pattern, 4)
                        weight = min(1.0, max(0.0, weight))

                        if weight >= min_threshold:
                            graph.add_edge(id_a, id_b, weight=weight)


        return graph

    def get_category_nodes(self, graph: nx.Graph, category: str) -> List[str]:
        """
        Get node IDs of all nodes in graph belonging to the specified category.
        """
        target_cat = normalize_category(category)
        matching_nodes = []
        for node_id, data in graph.nodes(data=True):
            node_cat = normalize_category(data.get("category"))
            if node_cat == target_cat:
                matching_nodes.append(str(node_id))
        return matching_nodes

    def get_graph_summary(self, graph: nx.Graph) -> Dict[str, Any]:
        """
        Returns summary dictionary for the given NetworkX wardrobe graph:
        - total_nodes: int
        - nodes_per_category: dict[str, int]
        - total_edges: int
        - average_edge_weight: float (rounded to 4 decimal places, 0.0 if 0 edges)
        """
        total_nodes = graph.number_of_nodes()
        total_edges = graph.number_of_edges()

        nodes_per_category: Dict[str, int] = {}
        for _, data in graph.nodes(data=True):
            cat = normalize_category(data.get("category"))
            nodes_per_category[cat] = nodes_per_category.get(cat, 0) + 1

        if total_edges > 0:
            weights = [
                data["weight"] for _, _, data in graph.edges(data=True) if "weight" in data
            ]
            avg_weight = round(sum(weights) / len(weights), 4) if weights else 0.0
        else:
            avg_weight = 0.0

        return {
            "total_nodes": total_nodes,
            "nodes_per_category": nodes_per_category,
            "total_edges": total_edges,
            "average_edge_weight": avg_weight,
        }
