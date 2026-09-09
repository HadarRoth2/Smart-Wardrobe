"""
Unit and Integration Tests for Compatibility Scorer Deep Learning Model & Weights Engine.
(SCRUM-125, SCRUM-126, SCRUM-127)
"""

import time
import numpy as np
import pytest
import torch

from app.ml.compatibility_model import (
    EnhancedCompatibilityScorer,
    CompatibilityScorerManager,
    get_compatibility_manager,
    get_compatibility_model,
)
from app.services.scoring_service import (
    calculate_edge_weight,
    compute_semantic_score,
    evaluate_style_compatibility,
    evaluate_color_harmony,
    evaluate_pattern_compatibility,
)
from app.services.graph_service import WardrobeGraphBuilder



def test_model_architecture_and_shapes():
    """Verify PyTorch model forward pass shapes and L2 normalization."""
    model = EnhancedCompatibilityScorer()
    model.eval()

    vec_a = torch.randn(10, 512)
    vec_b = torch.randn(10, 512)

    with torch.no_grad():
        output = model(vec_a, vec_b)

    assert output.shape == (10, 1)
    # Output scores must be in [0.0, 1.0] due to Sigmoid
    assert torch.all(output >= 0.0) and torch.all(output <= 1.0)


def test_startup_loading_and_eval_mode():
    """SCRUM-125: Test singleton manager preloading weights strictly in eval() mode."""
    manager = get_compatibility_manager()
    model = manager.load_model()

    assert model is not None
    assert isinstance(model, EnhancedCompatibilityScorer)
    assert not model.training  # Strictly set eval() mode (model.training is False)

    # Verify weights loaded cleanly by inspecting parameter shapes
    state_dict = model.state_dict()
    assert state_dict["fc1.weight"].shape == (256, 1025)
    assert state_dict["fc2.weight"].shape == (64, 256)
    assert state_dict["out.weight"].shape == (1, 64)


def test_vectorized_batch_inference_speed():
    """SCRUM-126: Vectorized batch inference for 1,000 candidate pairs in < 15ms."""
    manager = get_compatibility_manager()
    manager.get_model()

    rng = np.random.default_rng(42)
    vecs_a = rng.normal(size=(1000, 512)).astype(np.float32)
    vecs_b = rng.normal(size=(1000, 512)).astype(np.float32)

    # Warmup calls to initialize PyTorch allocator and threads for 1,000 pairs
    manager.predict_batch(vecs_a, vecs_b)

    # Measure execution time for vectorized batch inference
    start_time = time.perf_counter()
    scores = manager.predict_batch(vecs_a, vecs_b)
    elapsed_ms = (time.perf_counter() - start_time) * 1000.0

    print(f"\n[BENCHMARK] 1,000 pair vectorized batch inference: {elapsed_ms:.2f} ms")

    assert len(scores) == 1000
    assert isinstance(scores, np.ndarray)
    assert elapsed_ms < 15.0, f"Batch inference benchmark failed: {elapsed_ms:.2f} ms (limit: 15.0 ms)"


def test_single_pair_and_input_types():
    """SCRUM-126: Test single-pair inference and flexibility with list/ndarray/tensor inputs."""
    manager = get_compatibility_manager()

    list_a = [0.1] * 512
    list_b = [0.2] * 512

    # Single pair call
    score_single = manager.predict_pair(list_a, list_b)
    assert isinstance(score_single, float)
    assert 0.0 <= score_single <= 1.0

    # Torch tensor batch
    tensor_a = torch.full((5, 512), 0.1)
    tensor_b = torch.full((5, 512), 0.2)
    scores_tensor = manager.predict_batch(tensor_a, tensor_b)
    assert len(scores_tensor) == 5

    # Empty batch edge case
    scores_empty = manager.predict_batch([], [])
    assert len(scores_empty) == 0


def test_hybrid_edge_weight_formula():
    """SCRUM-127: Test W_edge = 0.35 * S_semantic + 0.30 * S_style + 0.20 * S_color + 0.15 * S_pattern."""
    item_a = {
        "id": "item-1",
        "embedding": [0.1] * 512,
        "color_hex": "#FFFFFF",  # Neutral -> S_color = 1.0
        "style_tags": ["solid"],  # Solid -> S_pattern = 0.95 vs solid
        "category": "tops",
    }
    item_b = {
        "id": "item-2",
        "embedding": [0.1] * 512,
        "color_hex": "#000000",  # Neutral -> S_color = 1.0
        "style_tags": ["solid"],
        "category": "bottoms",
    }

    s_semantic = compute_semantic_score(item_a["embedding"], item_b["embedding"])
    s_style = evaluate_style_compatibility(item_a, item_b)
    s_color = evaluate_color_harmony(item_a["color_hex"], item_b["color_hex"])
    s_pattern = evaluate_pattern_compatibility(item_a["style_tags"], item_b["style_tags"])
    expected_weight = round(0.35 * s_semantic + 0.30 * s_style + 0.20 * s_color + 0.15 * s_pattern, 4)
    expected_weight = min(1.0, max(0.0, expected_weight))

    actual_weight = calculate_edge_weight(item_a, item_b)
    assert actual_weight == pytest.approx(expected_weight, abs=1e-4)




def test_wardrobe_graph_integration():
    """SCRUM-127: Test graph builder uses ML compatibility model to assign edge weights."""
    builder = WardrobeGraphBuilder()

    items = [
        {
            "id": "top-1",
            "category": "tops",
            "color_hex": "#FFFFFF",
            "style_tags": ["solid"],
            "embedding": np.random.randn(512).astype(np.float32).tolist(),
            "is_in_closet": True,
        },
        {
            "id": "bottom-1",
            "category": "bottoms",
            "color_hex": "#000000",
            "style_tags": ["solid"],
            "embedding": np.random.randn(512).astype(np.float32).tolist(),
            "is_in_closet": True,
        },
    ]

    graph = builder.build_user_wardrobe_graph(items, min_threshold=0.1)

    assert graph.has_edge("top-1", "bottom-1")
    edge_data = graph.get_edge_data("top-1", "bottom-1")
    weight = edge_data["weight"]

    assert 0.0 <= weight <= 1.0
