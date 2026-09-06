import os
import sys
import uuid
import asyncio
import networkx as nx
import numpy as np

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.clique_simulation_service import IncrementalCliqueSimulator
from app.schemas.clique_simulation import CandidateSimulationResult


# =========================================================================
# UNIT TESTS: EARLY PRUNING
# =========================================================================

def test_early_pruning_insufficient_degree():
    """
    Test that candidate items with degree < 2 (|N(c)| < 2) are early pruned immediately.
    """
    graph = nx.Graph()
    graph.add_node("top_1", name="White Tee", category="tops", color_hex="#FFFFFF")
    graph.add_node("bot_1", name="Black Jeans", category="bottoms", color_hex="#000000")
    # No edges

    # Candidate shoes that only connect to 1 item (degree = 1)
    candidate_shoes = {
        "id": "cand_shoes_01",
        "name": "White Leather Sneakers",
        "category": "shoes",
        "color_hex": "#FFFFFF",
        "style_tags": ["casual"],
        "embedding": [0.1] * 512,
    }

    result = IncrementalCliqueSimulator.simulate_candidate_addition(
        graph=graph,
        candidate=candidate_shoes,
        orphan_node_ids={"top_1", "bot_1"},
        min_clique_size=3,
        min_threshold=0.35,
    )

    assert result.candidate_id == "cand_shoes_01"
    assert result.delta_clique_count == 0
    assert result.rescued_orphan_count == 0
    assert len(result.new_cliques) == 0
    assert result.compatible_neighbors_count <= 2


def test_early_pruning_zero_degree():
    """
    Test that candidate with 0 compatible neighbors is immediately early-pruned.
    """
    graph = nx.Graph()
    graph.add_node("top_1", name="White Tee", category="tops", color_hex="#FFFFFF")

    # Candidate top (cannot connect to tops due to no intra-category constraint)
    candidate_top = {
        "id": "cand_top_01",
        "name": "Linen Shirt",
        "category": "tops",
        "color_hex": "#FFFFFF",
    }

    result = IncrementalCliqueSimulator.simulate_candidate_addition(
        graph=graph,
        candidate=candidate_top,
        orphan_node_ids={"top_1"},
    )

    assert result.compatible_neighbors_count == 0
    assert result.delta_clique_count == 0
    assert result.rescued_orphan_count == 0


# =========================================================================
# UNIT TESTS: DELTA-CLIQUES & ORPHAN RESCUE
# =========================================================================

def test_incremental_clique_addition_and_orphan_rescue():
    """
    Test wardrobe containing 2 orphan items:
    - top_1 (orphan, degree 1)
    - sho_1 (orphan, degree 1)
    - edge (top_1, sho_1) exists, but missing bottom piece.
    Simulating candidate bottom (bot_cand) creates 1 new clique and rescues both orphans!
    """
    graph = nx.Graph()
    dummy_vec = [0.1] * 512

    graph.add_node("top_1", name="White Tee", category="tops", color_hex="#FFFFFF", embedding=dummy_vec)
    graph.add_node("sho_1", name="White Sneakers", category="shoes", color_hex="#FFFFFF", embedding=dummy_vec)
    graph.add_edge("top_1", "sho_1", weight=0.95)

    candidate_bottom = {
        "id": "cand_bot_01",
        "name": "Classic Black Trousers",
        "category": "bottoms",
        "color_hex": "#000000",
        "style_tags": ["minimalist"],
        "embedding": dummy_vec,
    }

    result = IncrementalCliqueSimulator.simulate_candidate_addition(
        graph=graph,
        candidate=candidate_bottom,
        orphan_node_ids={"top_1", "sho_1"},
        min_clique_size=3,
        min_threshold=0.35,
    )

    assert result.delta_clique_count == 1, "Exactly 1 new foundational 3-clique must be formed"
    assert result.rescued_orphan_count == 2, "Both top_1 and sho_1 must be rescued"
    assert "top_1" in result.rescued_orphan_ids
    assert "sho_1" in result.rescued_orphan_ids
    assert len(result.new_cliques) == 1
    new_clique = result.new_cliques[0]
    assert set(new_clique) == {"top_1", "sho_1", "cand_bot_01"}
    assert result.average_new_clique_weight > 0.50


def test_multiple_clique_unlocks_with_partial_orphan_rescue():
    """
    Test candidate unlocking multiple cliques, where only a subset of nodes are orphans.
    """
    graph = nx.Graph()
    dummy_vec = [0.1] * 512

    # Established valid pair (top_1, bot_1)
    graph.add_node("top_1", name="White Tee", category="tops", color_hex="#FFFFFF", embedding=dummy_vec)
    graph.add_node("bot_1", name="Black Jeans", category="bottoms", color_hex="#000000", embedding=dummy_vec)
    graph.add_edge("top_1", "bot_1", weight=0.95)

    # Orphan top_2 (isolated statement piece) connected to bot_1
    graph.add_node("top_2", name="Silk Blouse", category="tops", color_hex="#F5F5DC", embedding=dummy_vec)
    graph.add_edge("top_2", "bot_1", weight=0.90)

    # Candidate Shoes connecting to top_1, top_2, and bot_1
    candidate_shoes = {
        "id": "cand_sho_01",
        "name": "Leather Loafers",
        "category": "shoes",
        "color_hex": "#000000",
        "style_tags": ["classic"],
        "embedding": dummy_vec,
    }

    result = IncrementalCliqueSimulator.simulate_candidate_addition(
        graph=graph,
        candidate=candidate_shoes,
        orphan_node_ids={"top_2"},  # top_2 is the only orphan
        min_clique_size=3,
        min_threshold=0.35,
    )

    # Forms 2 new outfits: [top_1, bot_1, cand_sho_01] and [top_2, bot_1, cand_sho_01]
    assert result.delta_clique_count == 2
    assert result.rescued_orphan_count == 1
    assert result.rescued_orphan_ids == ["top_2"]


# =========================================================================
# UNIT TESTS: COLOR, STYLE & CATEGORY RULES
# =========================================================================

def test_pattern_clash_compatibility_rule():
    """
    Test that pattern-clashing candidate (busy stripes + busy plaid) yields low edge weight
    and does not form an invalid clique.
    """
    graph = nx.Graph()
    dummy_vec = [0.1] * 512

    # Patterned floral top and patterned bottom
    graph.add_node("top_1", name="Floral Top", category="tops", color_hex="#FF0000", style_tags=["patterned", "floral"], embedding=dummy_vec)
    graph.add_node("sho_1", name="White Shoes", category="shoes", color_hex="#FFFFFF", style_tags=["plain"], embedding=dummy_vec)
    graph.add_edge("top_1", "sho_1", weight=0.90)

    # Heavily patterned candidate bottom
    candidate_plaid_bottom = {
        "id": "cand_plaid_bot",
        "name": "Plaid Tartan Skirt",
        "category": "bottoms",
        "color_hex": "#00FF00",  # Clash
        "style_tags": ["plaid", "stripes"],
        "embedding": [-0.5] * 512,
    }

    # Evaluate pairwise edge
    edge_weight = IncrementalCliqueSimulator.evaluate_candidate_edge(
        candidate_plaid_bottom,
        graph.nodes["top_1"],
        min_threshold=0.55,
    )
    assert edge_weight is None, "Pattern clashing pair must fail min_threshold"


def test_batch_simulation():
    """
    Test simulate_candidate_batch running isolated evaluations across multiple items.
    """
    graph = nx.Graph()
    dummy_vec = [0.1] * 512
    graph.add_node("top_1", name="White Tee", category="tops", color_hex="#FFFFFF", embedding=dummy_vec)
    graph.add_node("sho_1", name="Sneakers", category="shoes", color_hex="#FFFFFF", embedding=dummy_vec)
    graph.add_edge("top_1", "sho_1", weight=0.95)

    candidates = [
        {"id": "c1", "name": "Black Jeans", "category": "bottoms", "color_hex": "#000000", "embedding": dummy_vec},
        {"id": "c2", "name": "Another Top", "category": "tops", "color_hex": "#FFFFFF", "embedding": dummy_vec},
    ]

    results = IncrementalCliqueSimulator.simulate_candidate_batch(
        graph=graph,
        candidates=candidates,
        orphan_node_ids={"top_1", "sho_1"},
    )

    assert len(results) == 2
    # c1 (bottoms) forms 1 clique and rescues 2 orphans
    assert results[0].delta_clique_count == 1
    assert results[0].rescued_orphan_count == 2
    # c2 (tops) cannot connect to top_1, so early pruned (degree <= 1)
    assert results[1].delta_clique_count == 0


def run_all_tests():
    print("==================================================")
    print("Incremental Clique Simulation (Delta-Cliques) Test Suite")
    print("==================================================")

    print("\n[1/5] Testing Early Pruning (Degree < 2)...")
    test_early_pruning_insufficient_degree()
    test_early_pruning_zero_degree()
    print("  -> Passed: Early pruning correctly short-circuits evaluation.")

    print("\n[2/5] Testing Incremental 3-Clique Addition & Orphan Rescue...")
    test_incremental_clique_addition_and_orphan_rescue()
    print("  -> Passed: Unlocks Delta-Cliques and accurately tracks rescued orphan items.")

    print("\n[3/5] Testing Multiple Clique Unlocks & Partial Rescues...")
    test_multiple_clique_unlocks_with_partial_orphan_rescue()
    print("  -> Passed: Multiple clique permutations evaluated correctly.")

    print("\n[4/5] Testing Pattern and Color Compatibility Rules...")
    test_pattern_clash_compatibility_rule()
    print("  -> Passed: Style, color harmony and category constraints enforced.")

    print("\n[5/5] Testing Batch Candidate Simulation...")
    test_batch_simulation()
    print("  -> Passed: Isolated batch simulation executed cleanly.")

    print("\n==================================================")
    print("[SUCCESS] ALL CLIQUE SIMULATION TESTS PASSED!")
    print("==================================================")


if __name__ == "__main__":
    run_all_tests()
