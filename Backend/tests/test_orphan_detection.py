import os
import sys
import uuid
import asyncio
import networkx as nx
import numpy as np

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database import AsyncSessionLocal
from app.models import ClothingItem, User
from app.services.orphan_detection_service import OrphanDetectionService
from app.services.graph_service import WardrobeGraphBuilder
from app.schemas.orphan import OrphanItem, OrphanAnalysisResult


# =========================================================================
# UNIT TESTS: GRAPH ORPHAN DETECTION LOGIC
# =========================================================================

def test_isolated_node_flagged_as_orphan():
    """
    Test that a completely isolated node (degree 0) is flagged as an orphan.
    """
    graph = nx.Graph()
    graph.add_node("top_1", name="White Tee", category="tops", color_hex="#FFFFFF")
    graph.add_node("bot_1", name="Black Jeans", category="bottoms", color_hex="#000000")
    # No edges

    service = OrphanDetectionService()
    result = service.find_orphan_items(graph, user_id="user_123")

    assert result.total_items == 2
    assert result.orphan_count == 2
    reasons = {item.item_id: item.orphan_reason for item in result.orphan_items}
    assert reasons["top_1"] == "isolated_and_no_outfit"
    assert reasons["bot_1"] == "isolated_and_no_outfit"


def test_degree_1_item_flagged_as_orphan():
    """
    Test that an item with degree 1 is flagged as an orphan.
    """
    graph = nx.Graph()
    graph.add_node("top_1", name="White Tee", category="tops", color_hex="#FFFFFF")
    graph.add_node("bot_1", name="Black Jeans", category="bottoms", color_hex="#000000")
    graph.add_edge("top_1", "bot_1", weight=0.8)

    service = OrphanDetectionService()
    result = service.find_orphan_items(graph, user_id="user_123")

    assert result.total_items == 2
    assert result.orphan_count == 2
    for item in result.orphan_items:
        assert item.degree == 1
        assert item.valid_3clique_count == 0
        assert item.orphan_reason == "isolated_and_no_outfit"


def test_high_degree_without_valid_3clique_flagged_as_orphan():
    """
    Test an item that has degree >= 2, but fails to form any valid 3-clique with {tops, bottoms, shoes}.
    Example: Top connected to Bottom A and Bottom B, but Bottom A and Bottom B have no shoes / no 3-clique.
    """
    graph = nx.Graph()
    graph.add_node("top_1", name="Green Statement Top", category="tops", color_hex="#00FF00")
    graph.add_node("bot_1", name="Black Jeans", category="bottoms", color_hex="#000000")
    graph.add_node("bot_2", name="Denim Skirt", category="bottoms", color_hex="#0000FF")

    # top_1 connects to both bottoms, but bottoms cannot connect to each other (same category)
    graph.add_edge("top_1", "bot_1", weight=0.8)
    graph.add_edge("top_1", "bot_2", weight=0.8)

    service = OrphanDetectionService()
    result = service.find_orphan_items(graph, user_id="user_123")

    assert result.total_items == 3
    # All 3 items are orphans because no valid 3-clique exists (no shoes in wardrobe)
    assert result.orphan_count == 3
    top_orphan = next(item for item in result.orphan_items if item.item_id == "top_1")
    assert top_orphan.degree == 2
    assert top_orphan.valid_3clique_count == 0
    assert top_orphan.orphan_reason == "no_valid_outfit"


def test_valid_3clique_nodes_not_orphans():
    """
    Test that nodes participating in a valid foundational 3-clique {tops, bottoms, shoes}
    are NOT flagged as orphans.
    """
    graph = nx.Graph()
    # Foundational triangle: Top + Bottom + Shoes
    graph.add_node("top_1", name="White Tee", category="tops", color_hex="#FFFFFF")
    graph.add_node("bot_1", name="Black Jeans", category="bottoms", color_hex="#000000")
    graph.add_node("sho_1", name="White Sneakers", category="shoes", color_hex="#FFFFFF")

    graph.add_edge("top_1", "bot_1", weight=0.9)
    graph.add_edge("bot_1", "sho_1", weight=0.9)
    graph.add_edge("top_1", "sho_1", weight=0.9)

    # Add an isolated orphan item: Yellow Jacket
    graph.add_node("out_1", name="Neon Jacket", category="outerwear", color_hex="#FFFF00")

    service = OrphanDetectionService()
    result = service.find_orphan_items(graph, user_id="user_123")

    assert result.total_items == 4
    assert result.orphan_count == 1
    assert result.orphan_items[0].item_id == "out_1"
    assert result.orphan_items[0].orphan_reason == "isolated_and_no_outfit"


# =========================================================================
# INTEGRATION TESTS: DATABASE END-TO-END PIPELINE
# =========================================================================

async def test_orphan_detection_database_pipeline():
    """
    Integration test creating a temporary user with:
    1. A valid 3-clique: White Linen Top + Blue Jeans + White Sneakers.
    2. An orphan item: Neon Pink Heels that don't match the top/bottom.
    Verifies that analyze_user_orphans detects only the orphan item.
    """
    test_user_id = uuid.uuid4()
    dummy_vec = [0.1] * 512

    async with AsyncSessionLocal() as session:
        try:
            # 1. Create temporary user
            user = User(
                id=test_user_id,
                email=f"orphan_test_{uuid.uuid4().hex[:8]}@example.com",
                password_hash="mock_hash",
            )
            session.add(user)
            await session.flush()

            # 2. Add compatible foundation items
            top = ClothingItem(
                id=uuid.uuid4(),
                user_id=test_user_id,
                name="Classic White Tee",
                category="tops",
                color_hex="#FFFFFF",
                season="all_season",
                style_tags=["sporty", "casual"],
                is_in_closet=True,
                embedding=dummy_vec,
                image_url="http://example.com/top.jpg",
            )
            bottom = ClothingItem(
                id=uuid.uuid4(),
                user_id=test_user_id,
                name="Dark Indigo Jeans",
                category="bottoms",
                color_hex="#000080",
                season="all_season",
                style_tags=["sporty", "casual"],
                is_in_closet=True,
                embedding=dummy_vec,
                image_url="http://example.com/bottom.jpg",
            )
            shoes = ClothingItem(
                id=uuid.uuid4(),
                user_id=test_user_id,
                name="White Leather Sneakers",
                category="shoes",
                color_hex="#FFFFFF",
                season="all_season",
                style_tags=["sporty", "casual"],
                is_in_closet=True,
                embedding=dummy_vec,
                image_url="http://example.com/shoes.jpg",
            )
            # Add an isolated orphan item
            orphan_heels = ClothingItem(
                id=uuid.uuid4(),
                user_id=test_user_id,
                name="Neon Pink Stilettos",
                category="shoes",
                color_hex="#FF1493",
                season="summer",
                style_tags=["formal", "glam"],
                is_in_closet=True,
                # Distinct vector that has low similarity
                embedding=[-0.1] * 512,
                image_url="http://example.com/heels.jpg",
            )

            session.add_all([top, bottom, shoes, orphan_heels])
            await session.commit()

            # 3. Run OrphanDetectionService pipeline (threshold=0.60)
            service = OrphanDetectionService()
            analysis = await service.analyze_user_orphans(db=session, user_id=test_user_id, min_threshold=0.60)


            assert analysis.total_items == 4
            orphan_ids = [item.item_id for item in analysis.orphan_items]
            assert str(orphan_heels.id) in orphan_ids, "Neon Pink Stilettos must be flagged as orphan"
            assert str(top.id) not in orphan_ids, "White Top is part of valid 3-clique and not an orphan"


        finally:
            # 4. Cleanup
            del_user = await session.get(User, test_user_id)
            if del_user:
                await session.delete(del_user)
                await session.commit()


async def run_all_tests():
    print("==================================================")
    print("Orphan Detection Service Test Suite")
    print("==================================================")

    print("\n[1/5] Testing Isolated Node (Degree 0)...")
    test_isolated_node_flagged_as_orphan()
    print("  -> Passed: Isolated items correctly flagged as orphans.")

    print("\n[2/5] Testing Low Degree Node (Degree 1)...")
    test_degree_1_item_flagged_as_orphan()
    print("  -> Passed: Degree 1 items correctly flagged as orphans.")

    print("\n[3/5] Testing Degree >= 2 without 3-Clique...")
    test_high_degree_without_valid_3clique_flagged_as_orphan()
    print("  -> Passed: Multi-edge items lacking 3-cliques correctly flagged as orphans.")

    print("\n[4/5] Testing Valid 3-Clique Foundation...")
    test_valid_3clique_nodes_not_orphans()
    print("  -> Passed: Complete outfit participants correctly preserved as non-orphans.")

    print("\n[5/5] Running End-to-End Database Pipeline Integration Test...")
    await test_orphan_detection_database_pipeline()
    print("  -> Passed: Full closet graph analysis pipeline executed cleanly.")

    print("\n==================================================")
    print("[SUCCESS] ALL ORPHAN DETECTION TESTS PASSED!")
    print("==================================================")


if __name__ == "__main__":
    asyncio.run(run_all_tests())
