import os
import sys
import numpy as np

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.gap_scoring_service import GapScoringService
from app.schemas.gap_analysis import GapScoringWeights, GapRecommendationItem
from app.schemas.clique_simulation import CandidateSimulationResult


# =========================================================================
# UNIT TESTS: FORMULA & REDUNDANCY
# =========================================================================

def test_gap_score_formula_calculation():
    """
    Test exact mathematical computation of GapScore(c) = (w1 * DeltaCliques) + (w2 * RescuedOrphans) - (w3 * Redundancy).
    """
    # 1. Default weights: w1=1.0, w2=2.0, w3=1.5
    score = GapScoringService.calculate_gap_score(
        delta_cliques=3,
        rescued_orphans=2,
        redundancy=0.40,
        weights=GapScoringWeights(w1_cliques=1.0, w2_orphans=2.0, w3_redundancy=1.5),
    )
    # Expected: (1.0 * 3) + (2.0 * 2) - (1.5 * 0.40) = 3 + 4 - 0.60 = 6.40
    assert score == 6.40

    # 2. Custom weights: w1=2.0, w2=3.0, w3=1.0
    custom_score = GapScoringService.calculate_gap_score(
        delta_cliques=2,
        rescued_orphans=1,
        redundancy=0.50,
        weights=GapScoringWeights(w1_cliques=2.0, w2_orphans=3.0, w3_redundancy=1.0),
    )
    # Expected: (2.0 * 2) + (3.0 * 1) - (1.0 * 0.50) = 4 + 3 - 0.50 = 6.50
    assert custom_score == 6.50


def test_redundancy_computation_same_category():
    """
    Test that redundancy is calculated as max cosine similarity across existing closet items in the SAME category.
    """
    vec_candidate = [1.0, 0.0, 0.0] + [0.0] * 509  # 512-dim unit vector
    vec_closet_1 = [0.9, 0.1, 0.0] + [0.0] * 509   # High similarity top
    vec_closet_2 = [0.3, 0.7, 0.0] + [0.0] * 509   # Moderate similarity top
    vec_closet_shoe = [1.0, 0.0, 0.0] + [0.0] * 509 # Identical vector, but in 'shoes' category

    candidate = {
        "id": "cand_top_01",
        "name": "White Linen Top",
        "category": "tops",
        "embedding": vec_candidate,
    }

    closet_items = [
        {"id": "c1", "category": "tops", "embedding": vec_closet_1},
        {"id": "c2", "category": "tops", "embedding": vec_closet_2},
        {"id": "c3", "category": "shoes", "embedding": vec_closet_shoe},  # Must be ignored due to category mismatch
    ]

    redundancy = GapScoringService.compute_redundancy(candidate, closet_items)

    # Cosine similarity between vec_candidate and vec_closet_1: dot([1,0,0], [0.9,0.1,0]/norm)
    norm1 = np.linalg.norm(vec_closet_1)
    expected_sim = round(float(0.9 / norm1), 4)

    assert redundancy == expected_sim
    assert redundancy > 0.90


def test_redundancy_zero_when_category_empty():
    """
    Test that redundancy is 0.0 when the user owns no items in that category.
    """
    candidate = {
        "id": "cand_shoes_01",
        "name": "Leather Boots",
        "category": "shoes",
        "embedding": [0.1] * 512,
    }

    # Closet only has tops and bottoms
    closet_items = [
        {"id": "c1", "category": "tops", "embedding": [0.1] * 512},
        {"id": "c2", "category": "bottoms", "embedding": [0.1] * 512},
    ]

    redundancy = GapScoringService.compute_redundancy(candidate, closet_items)
    assert redundancy == 0.0


# =========================================================================
# UNIT TESTS: MULTI-OBJECTIVE RANKING & SELECTION
# =========================================================================

def test_rank_and_select_recommendations():
    """
    Test multi-objective ranking where an orphan-rescuing candidate with low redundancy
    ranks higher than a candidate with high Delta-Cliques but high redundancy and zero orphan rescues.
    """
    vec_a = [0.1] * 512
    vec_b = [0.9] * 512

    # Simulated Candidate A: High orphan rescue, low redundancy
    sim_a = CandidateSimulationResult(
        candidate_id="cand_a",
        candidate_name="Statement Blazer",
        candidate_category="outerwear",
        compatible_neighbors_count=4,
        delta_clique_count=2,
        rescued_orphan_ids=["orph_1", "orph_2"],
        rescued_orphan_count=2,
        new_cliques=[["orph_1", "bot_1", "cand_a"], ["orph_2", "bot_2", "cand_a"]],
    )
    cand_a_dict = {
        "id": "cand_a",
        "name": "Statement Blazer",
        "category": "outerwear",
        "sub_category": "blazer",
        "color_family": "navy",
        "embedding": vec_a,
    }

    # Simulated Candidate B: Higher DeltaCliques, but 0 orphan rescues and high redundancy
    sim_b = CandidateSimulationResult(
        candidate_id="cand_b",
        candidate_name="Another Black Tee",
        candidate_category="tops",
        compatible_neighbors_count=6,
        delta_clique_count=4,
        rescued_orphan_ids=[],
        rescued_orphan_count=0,
        new_cliques=[],
    )
    cand_b_dict = {
        "id": "cand_b",
        "name": "Another Black Tee",
        "category": "tops",
        "sub_category": "tshirt",
        "color_family": "black",
        "embedding": vec_b,
    }

    # User closet has a very similar black tee (redundancy ~ 1.0) and no outerwear (redundancy = 0.0)
    closet_items = [
        {"id": "closet_top_1", "category": "tops", "embedding": vec_b},
    ]

    weights = GapScoringWeights(w1_cliques=1.0, w2_orphans=2.0, w3_redundancy=1.5, top_k_recommendations=5)

    recommendations = GapScoringService.rank_and_select_recommendations(
        simulated_pairs=[(sim_a, cand_a_dict), (sim_b, cand_b_dict)],
        closet_items=closet_items,
        weights=weights,
    )

    # Candidate A Score: (1.0 * 2) + (2.0 * 2) - (1.5 * 0.0) = 2 + 4 - 0 = 6.0
    # Candidate B Score: (1.0 * 4) + (2.0 * 0) - (1.5 * 1.0) = 4 + 0 - 1.5 = 2.5
    assert len(recommendations) == 2
    assert recommendations[0].candidate_id == "cand_a"
    assert recommendations[0].gap_score == 6.0
    assert recommendations[1].candidate_id == "cand_b"
    assert recommendations[1].gap_score == 2.5


def test_top_k_limiting():
    """
    Test that rank_and_select_recommendations respects top_k_recommendations constraint.
    """
    simulated_pairs = []
    for i in range(10):
        sim = CandidateSimulationResult(
            candidate_id=f"cand_{i}",
            candidate_name=f"Item {i}",
            candidate_category="tops",
            compatible_neighbors_count=2,
            delta_clique_count=i,
            rescued_orphan_count=0,
        )
        cand_dict = {"id": f"cand_{i}", "name": f"Item {i}", "category": "tops", "embedding": [0.1] * 512}
        simulated_pairs.append((sim, cand_dict))

    weights = GapScoringWeights(top_k_recommendations=3)
    results = GapScoringService.rank_and_select_recommendations(
        simulated_pairs=simulated_pairs,
        closet_items=[],
        weights=weights,
    )

    assert len(results) == 3
    # Top item must be cand_9 with highest delta_clique_count
    assert results[0].candidate_id == "cand_9"


def run_all_tests():
    print("==================================================")
    print("Gap Scoring & Multi-Objective Ranking Test Suite")
    print("==================================================")

    print("\n[1/4] Testing GapScore Formula Calculation...")
    test_gap_score_formula_calculation()
    print("  -> Passed: Mathematical formula verified with default and custom weights.")

    print("\n[2/4] Testing Redundancy Metric (Same Category)...")
    test_redundancy_computation_same_category()
    print("  -> Passed: Max cosine similarity computed accurately across category items.")

    print("\n[3/4] Testing Redundancy Zero on Empty Category...")
    test_redundancy_zero_when_category_empty()
    print("  -> Passed: Unrepresented categories correctly receive 0.0 redundancy.")

    print("\n[4/4] Testing Multi-Objective Ranking and Top-K Selection...")
    test_rank_and_select_recommendations()
    test_top_k_limiting()
    print("  -> Passed: High-yield orphan-rescuing items ranked at top.")

    print("\n==================================================")
    print("[SUCCESS] ALL GAP SCORING TESTS PASSED!")
    print("==================================================")


if __name__ == "__main__":
    run_all_tests()
