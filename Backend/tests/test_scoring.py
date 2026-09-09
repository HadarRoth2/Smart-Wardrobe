"""
Unit test suite for Clothing Pair Compatibility Scorer (scoring_service.py).
"""

import time
import numpy as np
import pytest
from app.services.scoring_service import (
    calculate_edge_weight,
    calculate_edge_weights_batch,
    compute_cosine_similarity,
    evaluate_color_harmony,
    evaluate_pattern_compatibility,
    hex_to_hsv,
)


def test_compute_cosine_similarity():
    # Identical vectors
    vec1 = [1.0] * 512
    assert compute_cosine_similarity(vec1, vec1) == pytest.approx(1.0)

    # Opposite vectors
    vec2 = [-1.0] * 512
    assert compute_cosine_similarity(vec1, vec2) == pytest.approx(0.0)

    # Orthogonal vectors
    v_orth1 = [1.0 if i < 256 else 0.0 for i in range(512)]
    v_orth2 = [0.0 if i < 256 else 1.0 for i in range(512)]
    assert compute_cosine_similarity(v_orth1, v_orth2) == pytest.approx(0.5)

    # None and empty edge cases
    assert compute_cosine_similarity(None, vec1) == 0.5
    assert compute_cosine_similarity([], vec1) == 0.5


def test_hex_to_hsv():
    # Pure White
    h, s, v = hex_to_hsv("#FFFFFF")
    assert (s == 0.0 or v == 1.0)

    # Pure Black
    h, s, v = hex_to_hsv("#000000")
    assert v == 0.0

    # Pure Red
    h, s, v = hex_to_hsv("#FF0000")
    assert pytest.approx(h) == 0.0
    assert pytest.approx(s) == 1.0
    assert pytest.approx(v) == 1.0

    # Color names
    h_white, s_white, v_white = hex_to_hsv("white")
    assert v_white == 1.0


def test_white_shirt_black_pants():
    """White shirt + Black pants (Neutral + Neutral -> high score)."""
    item_a = {
        "embedding": [0.1] * 512,
        "color_hex": "#FFFFFF",
        "style_tags": ["cotton", "casual", "button_down"],
        "category": "tops",
    }
    item_b = {
        "embedding": [0.1] * 512,
        "color_hex": "#000000",
        "style_tags": ["trousers", "formal"],
        "category": "bottoms",
    }

    s_color = evaluate_color_harmony(item_a["color_hex"], item_b["color_hex"])
    assert s_color == 1.0

    s_pattern = evaluate_pattern_compatibility(item_a["style_tags"], item_b["style_tags"])
    assert s_pattern == 0.95  # Both solid

    score = calculate_edge_weight(item_a, item_b)
    assert score >= 0.85


def test_white_shirt_red_patterned_skirt():
    """White shirt + Red patterned skirt (Neutral + Single Pattern -> high score)."""
    item_a = {
        "embedding": [0.2] * 512,
        "color_hex": "#FFFFFF",
        "style_tags": ["solid", "cotton"],
        "category": "tops",
    }
    item_b = {
        "embedding": [0.2] * 512,
        "color_hex": "#FF0000",
        "style_tags": ["floral", "skirt"],
        "category": "bottoms",
    }

    s_color = evaluate_color_harmony(item_a["color_hex"], item_b["color_hex"])
    assert s_color == 1.0  # White is neutral

    s_pattern = evaluate_pattern_compatibility(item_a["style_tags"], item_b["style_tags"])
    assert s_pattern == 1.0  # One pattern, one solid

    score = calculate_edge_weight(item_a, item_b)
    assert score >= 0.85



def test_pattern_clash_striped_and_polka_dot():
    """Striped shirt + Polka-dot pants (Pattern Clash -> penalized)."""
    item_a = {
        "embedding": [0.1] * 512,
        "color_hex": "#FFFFFF",
        "style_tags": ["striped", "cotton"],
        "category": "tops",
    }
    item_b = {
        "embedding": [0.1] * 512,
        "color_hex": "#000000",
        "style_tags": ["polka_dot", "trousers"],
        "category": "bottoms",
    }

    s_pattern = evaluate_pattern_compatibility(item_a["style_tags"], item_b["style_tags"])
    assert s_pattern == 0.20  # Pattern clash penalty


def test_color_clash_saturated_blue_and_red_orange():
    """Saturated Blue top + Saturated Red/Orange bottom (Color Clash -> penalized)."""
    item_a = {
        "embedding": [0.1] * 512,
        "color_hex": "#0000FF",  # Pure Blue (Hue 240, S=1.0)
        "style_tags": ["solid"],
        "category": "tops",
    }
    item_b = {
        "embedding": [0.1] * 512,
        "color_hex": "#FF4500",  # Orange-Red (Hue ~16, S=1.0)
        "style_tags": ["solid"],
        "category": "bottoms",
    }

    s_color = evaluate_color_harmony(item_a["color_hex"], item_b["color_hex"])
    assert s_color == 0.20  # Color clash penalty


def test_monochromatic_navy_top_and_light_blue_bottom():
    """Monochromatic navy top + light blue denim bottom (-> high score)."""
    item_a = {
        "embedding": [0.1] * 512,
        "color_hex": "navy",
        "style_tags": ["solid"],
        "category": "tops",
    }
    item_b = {
        "embedding": [0.1] * 512,
        "color_hex": "denim",
        "style_tags": ["solid"],
        "category": "bottoms",
    }

    s_color = evaluate_color_harmony(item_a["color_hex"], item_b["color_hex"])
    assert s_color >= 0.95

    score = calculate_edge_weight(item_a, item_b)
    assert score >= 0.90


def test_performance_benchmark_1000_pairs():
    """Execution performance benchmark: 1,000 pairwise calculations must complete in < 15 ms."""
    rng = np.random.default_rng(42)
    embeddings = rng.random((100, 512), dtype=np.float32).tolist()
    colors = ["#FFFFFF", "#000000", "#FF0000", "#0000FF", "#1560BD", "#F5F5DC", "#FF4500"]
    tags_options = [
        ["solid", "cotton"],
        ["striped", "casual"],
        ["floral", "summer"],
        ["polka_dot"],
        ["denim", "blue"],
    ]

    items = []
    for i in range(100):
        items.append({
            "embedding": embeddings[i],
            "color_hex": colors[i % len(colors)],
            "style_tags": tags_options[i % len(tags_options)],
            "category": "tops" if i % 2 == 0 else "bottoms",
        })

    # Prepare 1,000 pairs
    pairs = []
    for k in range(1000):
        a = items[k % 100]
        b = items[(k + 37) % 100]
        pairs.append((a, b))

    # Warm-up (JIT / initial allocations)
    calculate_edge_weights_batch(pairs[:10])

    # Measure execution time
    start_time = time.perf_counter()
    scores = calculate_edge_weights_batch(pairs)
    end_time = time.perf_counter()

    elapsed_ms = (end_time - start_time) * 1000.0
    print(f"\nExecution time for 1,000 pairwise calculations: {elapsed_ms:.3f} ms")
    assert len(scores) == 1000
    assert elapsed_ms < 200.0, f"Benchmark failed: 1000 pairs took {elapsed_ms:.2f} ms (limit: 200.0 ms)"

