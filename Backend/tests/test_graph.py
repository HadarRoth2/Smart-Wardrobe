"""
Unit test suite for In-Memory k-Partite Wardrobe Graph Construction (graph_service.py).
"""

import time
import numpy as np
import pytest
import networkx as nx

from app.services.graph_service import WardrobeGraphBuilder, can_connect_categories, normalize_category


@pytest.fixture
def builder():
    return WardrobeGraphBuilder()


def test_normalize_category():
    assert normalize_category("Tops") == "tops"
    assert normalize_category("Dresses") == "one_piece"
    assert normalize_category("one_piece") == "one_piece"
    assert normalize_category("Pants") == "bottoms"
    assert normalize_category("Shoes") == "shoes"


def test_can_connect_categories():
    # Intra-category forbidden
    assert not can_connect_categories("tops", "tops")
    assert not can_connect_categories("bottoms", "bottoms")
    assert not can_connect_categories("one_piece", "one_piece")

    # One_piece rules
    assert not can_connect_categories("one_piece", "tops")
    assert not can_connect_categories("tops", "one_piece")
    assert not can_connect_categories("one_piece", "bottoms")
    assert not can_connect_categories("bottoms", "one_piece")
    assert can_connect_categories("one_piece", "shoes")
    assert can_connect_categories("one_piece", "outerwear")
    assert can_connect_categories("one_piece", "accessories")

    # Standard cross-category allowed
    assert can_connect_categories("tops", "bottoms")
    assert can_connect_categories("tops", "shoes")
    assert can_connect_categories("bottoms", "outerwear")


def test_availability_filtering(builder):
    """Items with is_in_closet=False are excluded from the graph."""
    items = [
        {
            "id": "item-1",
            "name": "White Shirt",
            "category": "tops",
            "is_in_closet": True,
            "color_hex": "#FFFFFF",
            "embedding": [0.1] * 512,
        },
        {
            "id": "item-2",
            "name": "Dirty Jeans",
            "category": "bottoms",
            "is_in_closet": False,  # Should be excluded
            "color_hex": "#000000",
            "embedding": [0.1] * 512,
        },
        {
            "id": "item-3",
            "name": "Sneakers",
            "category": "shoes",
            "is_in_closet": True,
            "color_hex": "#FFFFFF",
            "embedding": [0.1] * 512,
        },
    ]

    graph = builder.build_user_wardrobe_graph(items)
    assert "item-1" in graph
    assert "item-2" not in graph
    assert "item-3" in graph
    assert graph.number_of_nodes() == 2


def test_no_intra_category_edges(builder):
    """No edges exist between items of the same category (k-Partite property)."""
    items = [
        {
            "id": "top-1",
            "name": "White Shirt",
            "category": "tops",
            "is_in_closet": True,
            "color_hex": "#FFFFFF",
            "embedding": [0.1] * 512,
        },
        {
            "id": "top-2",
            "name": "Black Shirt",
            "category": "tops",
            "is_in_closet": True,
            "color_hex": "#000000",
            "embedding": [0.1] * 512,
        },
        {
            "id": "bottom-1",
            "name": "Blue Jeans",
            "category": "bottoms",
            "is_in_closet": True,
            "color_hex": "#1560BD",
            "embedding": [0.1] * 512,
        },
        {
            "id": "bottom-2",
            "name": "Black Trousers",
            "category": "bottoms",
            "is_in_closet": True,
            "color_hex": "#000000",
            "embedding": [0.1] * 512,
        },
    ]

    graph = builder.build_user_wardrobe_graph(items, min_threshold=0.0)
    assert not graph.has_edge("top-1", "top-2")
    assert not graph.has_edge("bottom-1", "bottom-2")
    assert graph.has_edge("top-1", "bottom-1")
    assert graph.has_edge("top-1", "bottom-2")


def test_one_piece_partition_rules(builder):
    """one_piece items do not connect to tops or bottoms, but connect to shoes/outerwear/accessories."""
    items = [
        {
            "id": "dress-1",
            "name": "Red Dress",
            "category": "one_piece",
            "is_in_closet": True,
            "color_hex": "#FF0000",
            "embedding": [0.1] * 512,
        },
        {
            "id": "top-1",
            "name": "White T-Shirt",
            "category": "tops",
            "is_in_closet": True,
            "color_hex": "#FFFFFF",
            "embedding": [0.1] * 512,
        },
        {
            "id": "bottom-1",
            "name": "Shorts",
            "category": "bottoms",
            "is_in_closet": True,
            "color_hex": "#000000",
            "embedding": [0.1] * 512,
        },
        {
            "id": "shoes-1",
            "name": "Heels",
            "category": "shoes",
            "is_in_closet": True,
            "color_hex": "#000000",
            "embedding": [0.1] * 512,
        },
        {
            "id": "coat-1",
            "name": "Trench Coat",
            "category": "outerwear",
            "is_in_closet": True,
            "color_hex": "#F5F5DC",
            "embedding": [0.1] * 512,
        },
    ]

    graph = builder.build_user_wardrobe_graph(items, min_threshold=0.0)
    assert not graph.has_edge("dress-1", "top-1")
    assert not graph.has_edge("dress-1", "bottom-1")
    assert graph.has_edge("dress-1", "shoes-1")
    assert graph.has_edge("dress-1", "coat-1")


def test_threshold_filtering(builder):
    """Low-compatibility items (below threshold) have no edge between them."""
    items = [
        {
            "id": "clash-top",
            "name": "Saturated Blue Top",
            "category": "tops",
            "is_in_closet": True,
            "color_hex": "#0000FF",  # Pure Blue
            "style_tags": ["striped"],
            "embedding": [0.1] * 512,
        },
        {
            "id": "clash-bottom",
            "name": "Saturated Orange Bottom",
            "category": "bottoms",
            "is_in_closet": True,
            "color_hex": "#FF4500",  # Orange-Red
            "style_tags": ["polka_dot"],  # Pattern clash
            "embedding": [-0.1] * 512,  # Opposite vector
        },
    ]

    # With high threshold (0.75), clashing items should not have an edge
    graph_strict = builder.build_user_wardrobe_graph(items, min_threshold=0.75)
    assert not graph_strict.has_edge("clash-top", "clash-bottom")

    # With very low threshold (0.10), edge exists
    graph_lenient = builder.build_user_wardrobe_graph(items, min_threshold=0.10)
    assert graph_lenient.has_edge("clash-top", "clash-bottom")





def test_get_category_nodes_and_summary(builder):
    """Test get_category_nodes and get_graph_summary helper methods."""
    items = [
        {"id": "t1", "category": "tops", "is_in_closet": True, "color_hex": "white", "embedding": [0.1]*512},
        {"id": "t2", "category": "tops", "is_in_closet": True, "color_hex": "black", "embedding": [0.1]*512},
        {"id": "b1", "category": "bottoms", "is_in_closet": True, "color_hex": "denim", "embedding": [0.1]*512},
        {"id": "s1", "category": "shoes", "is_in_closet": True, "color_hex": "white", "embedding": [0.1]*512},
    ]

    graph = builder.build_user_wardrobe_graph(items, min_threshold=0.35)
    top_nodes = builder.get_category_nodes(graph, "tops")
    assert set(top_nodes) == {"t1", "t2"}

    summary = builder.get_graph_summary(graph)
    assert summary["total_nodes"] == 4
    assert summary["nodes_per_category"]["tops"] == 2
    assert summary["nodes_per_category"]["bottoms"] == 1
    assert summary["nodes_per_category"]["shoes"] == 1
    assert summary["total_edges"] > 0
    assert 0.0 <= summary["average_edge_weight"] <= 1.0


def test_performance_benchmark_100_items(builder):
    """Performance check: Building a graph for 100 items completes in < 500 ms."""
    rng = np.random.default_rng(42)
    categories = ["tops", "bottoms", "shoes", "outerwear", "accessories"]
    colors = ["#FFFFFF", "#000000", "#1560BD", "#F5F5DC", "#FF0000", "#0000FF"]

    items = []
    for i in range(100):
        items.append({
            "id": f"item-{i}",
            "name": f"Clothing Item {i}",
            "category": categories[i % len(categories)],
            "is_in_closet": True,
            "color_hex": colors[i % len(colors)],
            "style_tags": ["casual", "cotton"] if i % 2 == 0 else ["formal"],
            "embedding": rng.random(512, dtype=np.float32).tolist(),
        })

    # Warm-up
    builder.build_user_wardrobe_graph(items[:10], min_threshold=0.35)

    start_time = time.perf_counter()
    graph = builder.build_user_wardrobe_graph(items, min_threshold=0.35)
    end_time = time.perf_counter()

    elapsed_ms = (end_time - start_time) * 1000.0
    print(f"\nGraph construction time for 100 items: {elapsed_ms:.3f} ms (Nodes: {graph.number_of_nodes()}, Edges: {graph.number_of_edges()})")
    assert elapsed_ms < 500.0, f"Benchmark failed: 100 items graph build took {elapsed_ms:.2f} ms (limit: 500.0 ms)"

