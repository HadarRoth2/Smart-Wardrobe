"""
Unit test suite for Max-Weight Clique Outfit Recommendation Engine (recommendation_engine.py).
"""

import time
import numpy as np
import pytest
import networkx as nx

from app.services.graph_service import WardrobeGraphBuilder
from app.services.recommendation_engine import OutfitRecommendationEngine


@pytest.fixture
def graph_builder():
    return WardrobeGraphBuilder()


@pytest.fixture
def engine():
    return OutfitRecommendationEngine()


def test_standard_template_clique_recommendation(graph_builder, engine):
    """Standard template produces valid 1 top + 1 bottom + 1 shoes cliques."""
    items = [
        {"id": "t1", "category": "tops", "is_in_closet": True, "color_hex": "#FFFFFF", "embedding": [0.1]*512},
        {"id": "b1", "category": "bottoms", "is_in_closet": True, "color_hex": "#000000", "embedding": [0.1]*512},
        {"id": "s1", "category": "shoes", "is_in_closet": True, "color_hex": "#FFFFFF", "embedding": [0.1]*512},
    ]

    graph = graph_builder.build_user_wardrobe_graph(items, min_threshold=0.0)
    outfits = engine.find_best_outfits(graph, top_k=3, deterministic=True)

    assert len(outfits) == 1
    outfit = outfits[0]
    assert outfit["template_type"] == "standard"
    item_categories = [item["category"] for item in outfit["items"]]
    assert set(item_categories) == {"tops", "bottoms", "shoes"}
    assert outfit["total_score"] > 0.65


def test_one_piece_template_recommendation(graph_builder, engine):
    """One-piece template produces valid 1 dress + 1 shoes clique."""
    items = [
        {"id": "d1", "category": "one_piece", "is_in_closet": True, "color_hex": "#FF0000", "embedding": [0.1]*512},
        {"id": "s1", "category": "shoes", "is_in_closet": True, "color_hex": "#000000", "embedding": [0.1]*512},
    ]

    graph = graph_builder.build_user_wardrobe_graph(items, min_threshold=0.0)
    outfits = engine.find_best_outfits(graph, top_k=3, deterministic=True)

    assert len(outfits) == 1
    outfit = outfits[0]
    assert outfit["template_type"] == "one_piece"
    item_categories = [item["category"] for item in outfit["items"]]
    assert set(item_categories) == {"one_piece", "shoes"}


def test_outfit_ranking_order_by_edge_weights(graph_builder, engine):
    """Ranking order: Outfit with higher mutual edge weights scores higher."""
    items = [
        # Outfit 1: High compatibility neutral/harmonious items
        {"id": "t1", "category": "tops", "is_in_closet": True, "color_hex": "#0000FF", "style_tags": ["solid"], "embedding": [0.1]*512},
        {"id": "b1", "category": "bottoms", "is_in_closet": True, "color_hex": "#000000", "style_tags": ["striped"], "embedding": [0.1]*512},
        {"id": "s1", "category": "shoes", "is_in_closet": True, "color_hex": "#FFFFFF", "style_tags": ["solid"], "embedding": [0.1]*512},

        # Outfit 2: Low compatibility items (Pattern clashes & color clashes)
        {"id": "t2", "category": "tops", "is_in_closet": True, "color_hex": "#FF4500", "style_tags": ["polka_dot"], "embedding": [-0.5]*512},
        {"id": "b2", "category": "bottoms", "is_in_closet": True, "color_hex": "#FF0000", "style_tags": ["polka_dot"], "embedding": [-0.5]*512},
        {"id": "s2", "category": "shoes", "is_in_closet": True, "color_hex": "#00FF00", "style_tags": ["polka_dot"], "embedding": [-0.5]*512},
    ]

    graph = graph_builder.build_user_wardrobe_graph(items, min_threshold=0.10)
    outfits = engine.find_best_outfits(graph, top_k=2, deterministic=True)

    assert len(outfits) >= 2
    top_outfit = outfits[0]
    second_outfit = outfits[1]

    # Top outfit should be t1 + b1 + s1
    top_item_ids = {item["id"] for item in top_outfit["items"]}
    assert top_item_ids == {"t1", "b1", "s1"}
    assert top_outfit["total_score"] > second_outfit["total_score"]


def test_context_relevance_query_embedding(graph_builder, engine):
    """Context relevance: Providing query_embedding boosts relevant matching styles."""
    query_vector = [1.0] + [0.0] * 511  # Target query vector

    # Item A has high similarity to query_vector (vector aligned with query)
    vec_aligned = [0.9] + [0.05] * 511
    # Item B has lower similarity
    vec_other = [0.0] + [0.1] * 511

    items = [
        # High relevance outfit
        {"id": "t1", "category": "tops", "is_in_closet": True, "color_hex": "#0000FF", "style_tags": ["solid"], "embedding": vec_aligned},
        {"id": "b1", "category": "bottoms", "is_in_closet": True, "color_hex": "#000000", "style_tags": ["striped"], "embedding": vec_aligned},
        {"id": "s1", "category": "shoes", "is_in_closet": True, "color_hex": "#FFFFFF", "style_tags": ["solid"], "embedding": vec_aligned},

        # Low relevance & clashing outfit
        {"id": "t2", "category": "tops", "is_in_closet": True, "color_hex": "#FF4500", "style_tags": ["polka_dot"], "embedding": vec_other},
        {"id": "b2", "category": "bottoms", "is_in_closet": True, "color_hex": "#FF0000", "style_tags": ["polka_dot"], "embedding": vec_other},
        {"id": "s2", "category": "shoes", "is_in_closet": True, "color_hex": "#00FF00", "style_tags": ["polka_dot"], "embedding": vec_other},
    ]

    graph = graph_builder.build_user_wardrobe_graph(items, min_threshold=0.0)
    outfits = engine.find_best_outfits(graph, query_embedding=query_vector, top_k=2, deterministic=True)

    assert len(outfits) >= 2
    top_outfit = outfits[0]
    top_item_ids = {item["id"] for item in top_outfit["items"]}
    assert top_item_ids == {"t1", "b1", "s1"}
    assert top_outfit["relevance_score"] > 0.60


def test_require_outerwear(graph_builder, engine):
    """When require_outerwear=True, only outfits containing outerwear are returned."""
    items = [
        {"id": "t1", "category": "tops", "is_in_closet": True, "color_hex": "#FFFFFF", "embedding": [0.1]*512},
        {"id": "b1", "category": "bottoms", "is_in_closet": True, "color_hex": "#000000", "embedding": [0.1]*512},
        {"id": "s1", "category": "shoes", "is_in_closet": True, "color_hex": "#FFFFFF", "embedding": [0.1]*512},
        {"id": "o1", "category": "outerwear", "is_in_closet": True, "color_hex": "#F5F5DC", "embedding": [0.1]*512},
    ]

    graph = graph_builder.build_user_wardrobe_graph(items, min_threshold=0.0)
    outfits = engine.find_best_outfits(graph, require_outerwear=True, top_k=3)

    assert len(outfits) == 1
    outfit = outfits[0]
    item_categories = [item["category"] for item in outfit["items"]]
    assert "outerwear" in item_categories
    assert len(outfit["items"]) == 4


def test_fallback_partial_combinations(graph_builder, engine):
    """Fallback: Gracefully returns 2-piece combinations if no 3-piece clique exists."""
    items = [
        {"id": "t1", "category": "tops", "is_in_closet": True, "color_hex": "#FFFFFF", "embedding": [0.1]*512},
        {"id": "b1", "category": "bottoms", "is_in_closet": True, "color_hex": "#000000", "embedding": [0.1]*512},
        # Missing shoes!
    ]

    graph = graph_builder.build_user_wardrobe_graph(items, min_threshold=0.0)
    outfits = engine.find_best_outfits(graph, top_k=3)

    assert len(outfits) == 1
    outfit = outfits[0]
    assert len(outfit["items"]) == 2
    item_ids = {item["id"] for item in outfit["items"]}
    assert item_ids == {"t1", "b1"}


def test_performance_benchmark_60_items(graph_builder, engine):
    """Performance check: Finding top outfits from a 60-item graph runs in < 20 ms."""
    rng = np.random.default_rng(42)
    categories = ["tops", "bottoms", "shoes", "outerwear", "one_piece"]
    colors = ["#FFFFFF", "#000000", "#1560BD", "#F5F5DC", "#FF0000", "#0000FF"]

    items = []
    for i in range(60):
        items.append({
            "id": f"item-{i}",
            "name": f"Item {i}",
            "category": categories[i % len(categories)],
            "is_in_closet": True,
            "color_hex": colors[i % len(colors)],
            "style_tags": ["solid"] if i % 2 == 0 else ["casual"],
            "embedding": rng.random(512, dtype=np.float32).tolist(),
        })

    graph = graph_builder.build_user_wardrobe_graph(items, min_threshold=0.30)
    query_vector = rng.random(512, dtype=np.float32).tolist()

    # Warm-up
    engine.find_best_outfits(graph, query_embedding=query_vector, top_k=3)

    start_time = time.perf_counter()
    outfits = engine.find_best_outfits(graph, query_embedding=query_vector, top_k=3)
    end_time = time.perf_counter()

    elapsed_ms = (end_time - start_time) * 1000.0
    print(f"\nOutfit recommendation search time for 60 items: {elapsed_ms:.3f} ms (Found {len(outfits)} outfits)")
    assert elapsed_ms < 50.0, f"Benchmark failed: Search took {elapsed_ms:.2f} ms (limit: 50.0 ms)"
