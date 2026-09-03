"""
Unit and Statistical Distribution Tests for Stochastic Top-K Softmax Sampling (EPIC-3 Sub-Task 2.2).
Validates:
- Temperature properties of Softmax (tau -> 0 concentrates mass, tau -> inf flattens distribution)
- Deterministic mode override
- Statistical diversity and variety across sampling iterations
- Strict uniqueness of sampled outfits in each response (sampling without replacement)
"""

import numpy as np
from app.services.recommendation_engine import sample_top_k_outfits


def test_softmax_temperature_properties():
    """Verify temperature scaling behavior on candidate outfit probability distributions."""
    candidates = [
        {"id": "outfit_1", "total_score": 0.90},
        {"id": "outfit_2", "total_score": 0.80},
        {"id": "outfit_3", "total_score": 0.70},
        {"id": "outfit_4", "total_score": 0.60},
    ]

    scores = np.array([0.90, 0.80, 0.70, 0.60])

    # 1. Low Temperature (tau = 0.05): Should strongly sharpen distribution towards rank 1
    tau_low = 0.05
    s_low = (scores - np.max(scores)) / tau_low
    p_low = np.exp(s_low) / np.sum(np.exp(s_low))
    assert p_low[0] > 0.85, f"Expected top rank probability > 0.85, got {p_low[0]:.4f}"

    res_low = sample_top_k_outfits(candidates, k=4, temperature=0.05, num_recommendations=1, random_seed=42)
    assert len(res_low) == 1
    assert res_low[0]["id"] == "outfit_1"
    assert res_low[0]["selection_probability"] > 0.85
    print(f"[OK] Low temperature (tau=0.05) sharpened probability mass: P(rank_1) = {res_low[0]['selection_probability']:.4f}")

    # 2. High Temperature (tau = 5.0): Should flatten distribution towards ~0.25 each
    tau_high = 5.0
    s_high = (scores - np.max(scores)) / tau_high
    p_high = np.exp(s_high) / np.sum(np.exp(s_high))
    for p in p_high:
        assert np.isclose(p, 0.25, atol=0.05), f"Expected flat prob ~0.25, got {p:.4f}"

    res_high = sample_top_k_outfits(candidates, k=4, temperature=5.0, num_recommendations=1, random_seed=42)
    assert np.isclose(res_high[0]["selection_probability"], 0.25, atol=0.05)
    print(f"[OK] High temperature (tau=5.0) flattened distribution: P(sampled) = {res_high[0]['selection_probability']:.4f}")


def test_deterministic_override():
    """Verify deterministic=True returns exact top candidates in strictly descending score order."""
    candidates = [
        {"id": "outfit_c", "total_score": 0.75},
        {"id": "outfit_a", "total_score": 0.95},
        {"id": "outfit_d", "total_score": 0.65},
        {"id": "outfit_b", "total_score": 0.85},
    ]

    selected = sample_top_k_outfits(
        candidates,
        k=4,
        temperature=1.0,
        num_recommendations=3,
        deterministic=True,
    )

    assert len(selected) == 3
    assert selected[0]["id"] == "outfit_a" and selected[0]["total_score"] == 0.95
    assert selected[1]["id"] == "outfit_b" and selected[1]["total_score"] == 0.85
    assert selected[2]["id"] == "outfit_c" and selected[2]["total_score"] == 0.75
    assert all(item["selection_probability"] == 1.0 for item in selected)
    print("[OK] test_deterministic_override passed (strictly sorted top 3 returned)!")


def test_no_duplicate_outfits_in_single_response():
    """Verify that sampling never selects duplicate outfits within a single recommendation batch."""
    candidates = [
        {"id": f"outfit_{i}", "total_score": 0.50 + i * 0.05}
        for i in range(10)
    ]

    for seed in range(50):
        selected = sample_top_k_outfits(
            candidates,
            k=8,
            temperature=0.7,
            num_recommendations=4,
            random_seed=seed,
        )
        assert len(selected) == 4
        ids = [it["id"] for it in selected]
        assert len(set(ids)) == 4, f"Found duplicate in selection: {ids}"

    print("[OK] test_no_duplicate_outfits_in_single_response passed over 50 batches!")


def test_sampling_diversity():
    """Verify that over 300 runs, lower-ranked candidates are selected with positive probability."""
    candidates = [
        {"id": "rank_1", "total_score": 0.90},
        {"id": "rank_2", "total_score": 0.75},
        {"id": "rank_3", "total_score": 0.60},
        {"id": "rank_4", "total_score": 0.45},
        {"id": "rank_5", "total_score": 0.30},
    ]

    first_choice_counts = {c["id"]: 0 for c in candidates}
    total_iterations = 300

    for i in range(total_iterations):
        selected = sample_top_k_outfits(
            candidates,
            k=5,
            temperature=0.25,
            num_recommendations=1,
            random_seed=i + 100,
        )
        first_choice_counts[selected[0]["id"]] += 1

    # Rank 1 should be chosen significantly more frequently than Rank 5
    assert first_choice_counts["rank_1"] > first_choice_counts["rank_5"]
    assert first_choice_counts["rank_1"] > 100
    # Lower ranks must still be sampled (variety/exploration)
    assert first_choice_counts["rank_2"] > 0
    assert first_choice_counts["rank_3"] > 0

    print(
        f"[OK] test_sampling_diversity passed! "
        f"Distribution over {total_iterations} runs: {first_choice_counts}"
    )


def main():
    print("--- Running Stochastic Top-K Softmax Sampling Tests (EPIC-3 Sub-Task 2.2) ---")
    test_softmax_temperature_properties()
    test_deterministic_override()
    test_no_duplicate_outfits_in_single_response()
    test_sampling_diversity()
    print("\nALL STOCHASTIC SAMPLING TESTS PASSED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
