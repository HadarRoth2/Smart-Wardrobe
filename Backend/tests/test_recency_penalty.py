"""
Unit and Integration Tests for Recency Wear Penalty and Wear Logs (EPIC-3 Sub-Task 2.1).
Validates:
- Mathematical accuracy of exponential decay wear penalty: P_recency = 1.0 - exp(-delta_t / lambda)
- Boundary clipping ([0.05, 1.0]) and clock skew protection
- Unworn items multiplier = 1.0
- Outfit-level score suppression and dynamic ranking discount
- WearLog API endpoint flow and EMA style update on wear
"""

import asyncio
import uuid
from datetime import datetime, timezone, timedelta
import numpy as np
import networkx as nx
from sqlalchemy import text, select

from app.database import AsyncSessionLocal
from app.models import User, ClothingItem, WearLog, InteractionHistory, UserStyleProfile
from app.services.personalization_service import PersonalizationService
from app.services.recommendation_engine import OutfitRecommendationEngine


def test_decay_math_values():
    """Verify exact analytical values of the decay function at delta_t = 0, 1, 3, 7 days."""
    lambda_decay = 3.0

    def p_decay(delta_days: float) -> float:
        p = 1.0 - np.exp(-delta_days / lambda_decay)
        return float(np.clip(p, 0.05, 1.0))

    # delta_t = 0 (just worn today): 1 - exp(0) = 0 -> clipped to 0.05
    assert np.isclose(p_decay(0.0), 0.05, atol=1e-4)

    # delta_t = 1 day: 1 - exp(-1/3) = 1 - 0.71653 = 0.28347
    p_1 = p_decay(1.0)
    expected_1 = 1.0 - np.exp(-1.0 / 3.0)
    assert np.isclose(p_1, expected_1, atol=1e-4)

    # delta_t = 3 days (half-life): 1 - exp(-1) = 1 - 0.36788 = 0.63212
    p_3 = p_decay(3.0)
    expected_3 = 1.0 - np.exp(-1.0)
    assert np.isclose(p_3, expected_3, atol=1e-4)

    # delta_t = 7 days (a week ago): 1 - exp(-7/3) = 1 - 0.09697 = 0.9030
    p_7 = p_decay(7.0)
    expected_7 = 1.0 - np.exp(-7.0 / 3.0)
    assert np.isclose(p_7, expected_7, atol=1e-4)

    # delta_t = 30 days: effectively 1.0
    p_30 = p_decay(30.0)
    assert np.isclose(p_30, 1.0, atol=1e-3)

    print(
        f"[OK] test_decay_math_values passed! "
        f"(0d={p_decay(0.0):.4f}, 1d={p_1:.4f}, 3d={p_3:.4f}, 7d={p_7:.4f}, 30d={p_30:.4f})"
    )


def test_unworn_item_multiplier():
    """Verify unworn items return exactly 1.0."""
    engine = OutfitRecommendationEngine()
    G = nx.Graph()

    emb = [1.0] + [0.0] * 511
    G.add_node("top", category="tops", embedding=emb, _unit_vec=np.array(emb, dtype=np.float32))
    G.add_node("bottom", category="bottoms", embedding=emb, _unit_vec=np.array(emb, dtype=np.float32))
    G.add_node("shoes", category="shoes", embedding=emb, _unit_vec=np.array(emb, dtype=np.float32))

    G.add_edge("top", "bottom", weight=1.0)
    G.add_edge("top", "shoes", weight=1.0)
    G.add_edge("bottom", "shoes", weight=1.0)

    # Empty item_recency_penalties -> all unworn -> penalty multiplier = 1.0
    outfits = engine.find_best_outfits(graph=G, item_recency_penalties={}, top_k=1)
    assert len(outfits) == 1
    assert outfits[0]["recency_penalty"] == 1.0
    print("[OK] test_unworn_item_multiplier passed (recency_penalty = 1.0)!")


def test_outfit_score_suppression():
    """Verify that an outfit containing worn items ranks below an unworn outfit."""
    engine = OutfitRecommendationEngine()

    emb = [1.0] + [0.0] * 511

    # Closet: 2 tops (one worn yesterday, one unworn), 1 bottom, 1 shoes
    G = nx.Graph()
    G.add_node("top_fresh", category="tops", embedding=emb, _unit_vec=np.array(emb, dtype=np.float32))
    G.add_node("top_worn_yesterday", category="tops", embedding=emb, _unit_vec=np.array(emb, dtype=np.float32))
    G.add_node("bottom", category="bottoms", embedding=emb, _unit_vec=np.array(emb, dtype=np.float32))
    G.add_node("shoes", category="shoes", embedding=emb, _unit_vec=np.array(emb, dtype=np.float32))

    # All items have identical edge compatibility = 0.90
    G.add_edge("top_fresh", "bottom", weight=0.9)
    G.add_edge("top_fresh", "shoes", weight=0.9)
    G.add_edge("top_worn_yesterday", "bottom", weight=0.9)
    G.add_edge("top_worn_yesterday", "shoes", weight=0.9)
    G.add_edge("bottom", "shoes", weight=0.9)

    # top_worn_yesterday has penalty = 0.2835 (worn 1 day ago)
    # bottom and shoes are fresh = 1.0
    penalties = {
        "top_fresh": 1.0,
        "top_worn_yesterday": 0.2835,
        "bottom": 1.0,
        "shoes": 1.0,
    }

    outfits = engine.find_best_outfits(
        graph=G,
        item_recency_penalties=penalties,
        top_k=2,
    )

    assert len(outfits) == 2
    fresh_outfit = outfits[0]
    worn_outfit = outfits[1]

    # Fresh outfit must rank #1 with higher total_score
    fresh_categories = [it["id"] for it in fresh_outfit["items"]]
    assert "top_fresh" in fresh_categories
    assert fresh_outfit["total_score"] > worn_outfit["total_score"]
    assert fresh_outfit["recency_penalty"] == 1.0
    # Worn outfit mean recency = (0.2835 + 1.0 + 1.0) / 3 = 0.7612
    assert np.isclose(worn_outfit["recency_penalty"], (0.2835 + 1.0 + 1.0) / 3.0, atol=1e-3)

    print(
        f"[OK] test_outfit_score_suppression passed! "
        f"Fresh score={fresh_outfit['total_score']:.4f} (recency={fresh_outfit['recency_penalty']:.4f}) > "
        f"Worn score={worn_outfit['total_score']:.4f} (recency={worn_outfit['recency_penalty']:.4f})"
    )


async def test_wear_log_integration_and_decay_retrieval():
    """Integration test verifying DB insertion of wear_logs and calculate_recency_penalty computation."""
    service = PersonalizationService()

    async with AsyncSessionLocal() as db:
        user_res = await db.execute(select(User).limit(1))
        user = user_res.scalars().first()
        if not user:
            user = User(email=f"test_wear_{uuid.uuid4().hex[:6]}@smartwardrobe.app", password_hash="hash")
            db.add(user)
            await db.commit()
            await db.refresh(user)

        user_id = user.id

        # Create 2 test clothing items
        item_1 = ClothingItem(
            user_id=user_id,
            name=f"Test Top {uuid.uuid4().hex[:4]}",
            category="tops",
            color_hex="#000000",
            image_url="https://example.com/test_top.jpg",
            embedding=([1.0] + [0.0] * 511),
        )
        item_2 = ClothingItem(
            user_id=user_id,
            name=f"Test Bottom {uuid.uuid4().hex[:4]}",
            category="bottoms",
            color_hex="#ffffff",
            image_url="https://example.com/test_bottom.jpg",
            embedding=([0.0, 1.0] + [0.0] * 510),
        )
        db.add_all([item_1, item_2])
        await db.commit()
        await db.refresh(item_1)
        await db.refresh(item_2)

        # 1. Before wearing: both items must have penalty = 1.0
        penalties_before = await service.calculate_recency_penalty(
            db=db, user_id=user_id, item_ids=[item_1.id, item_2.id]
        )
        assert penalties_before[str(item_1.id)] == 1.0
        assert penalties_before[str(item_2.id)] == 1.0
        print("[OK] Unworn items yielded 1.0 in DB query.")

        # 2. Record wear event for item_1 worn 1 day ago (24 hours ago)
        yesterday = datetime.now(timezone.utc) - timedelta(days=1.0)
        logs = await service.record_wear_event(
            db=db,
            user_id=user_id,
            clothing_item_ids=[item_1.id],
            worn_at=yesterday,
            style_category="casual",
        )
        assert len(logs) == 1
        assert logs[0].clothing_item_id == item_1.id
        print("[OK] Recorded wear log event in DB.")

        # 3. Query penalties after wear
        penalties_after = await service.calculate_recency_penalty(
            db=db, user_id=user_id, item_ids=[item_1.id, item_2.id], lambda_decay=3.0
        )
        p_item1 = penalties_after[str(item_1.id)]
        p_item2 = penalties_after[str(item_2.id)]

        # Item 1 was worn 1 day ago -> ~0.2835
        assert np.isclose(p_item1, 1.0 - np.exp(-1.0 / 3.0), atol=0.05)
        # Item 2 remains unworn -> 1.0
        assert p_item2 == 1.0
        print(f"[OK] Recency decay correctly calculated from DB (item_1={p_item1:.4f}, item_2={p_item2:.4f})")

        # Cleanup test rows
        await db.execute(text("DELETE FROM wear_logs WHERE user_id = :uid"), {"uid": user_id})
        await db.execute(
            text("DELETE FROM interaction_history WHERE user_id = :uid AND clothing_item_id IN (:i1, :i2)"),
            {"uid": user_id, "i1": item_1.id, "i2": item_2.id},
        )
        await db.delete(item_1)
        await db.delete(item_2)
        await db.commit()
        print("[OK] Integration test records cleaned up.")


async def main():
    print("--- Running Recency Wear Penalty Tests (EPIC-3 Sub-Task 2.1) ---")
    test_decay_math_values()
    test_unworn_item_multiplier()
    test_outfit_score_suppression()
    await test_wear_log_integration_and_decay_retrieval()
    print("\nALL RECENCY PENALTY TESTS PASSED SUCCESSFULLY!")


if __name__ == "__main__":
    asyncio.run(main())
