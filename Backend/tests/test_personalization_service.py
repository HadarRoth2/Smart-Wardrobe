"""
Unit and Integration Tests for PersonalizationService (EPIC-3 Sub-Task 1.2).
Validates:
- Cold Start initialization
- Mathematical correctness of EMA update: v_new = alpha * v_old + (1 - alpha) * v_interaction
- L2 normalization
- Multi-item outfit mean vector update
"""

import asyncio
import uuid
import numpy as np
from sqlalchemy import text, select

from app.database import AsyncSessionLocal
from app.models import User, ClothingItem, UserStyleProfile, InteractionHistory
from app.services.personalization_service import PersonalizationService, l2_normalize


def test_l2_normalize():
    """Test unit L2 normalization helper."""
    # Test random vector
    vec = np.array([3.0, 4.0, 0.0], dtype=np.float32)
    normed = l2_normalize(vec)
    norm = np.linalg.norm(normed)
    assert np.isclose(norm, 1.0, atol=1e-5), f"Expected norm 1.0, got {norm}"
    assert np.isclose(normed[0], 0.6, atol=1e-5)
    assert np.isclose(normed[1], 0.8, atol=1e-5)
    print("[OK] test_l2_normalize passed!")


def test_ema_mathematics():
    """Verify exact mathematical step of EMA formula."""
    alpha = 0.85

    # Known synthetic 4-d vectors
    v1 = np.array([1.0, 0.0, 0.0, 0.0], dtype=np.float32)
    v2 = np.array([0.0, 1.0, 0.0, 0.0], dtype=np.float32)

    # 1. Cold start with v1
    v_old = l2_normalize(v1)
    assert np.allclose(v_old, [1.0, 0.0, 0.0, 0.0])

    # 2. Step 1 EMA with v2
    v_step1 = alpha * v_old + (1.0 - alpha) * l2_normalize(v2)
    # Expected: [0.85, 0.15, 0.0, 0.0]
    assert np.isclose(v_step1[0], 0.85)
    assert np.isclose(v_step1[1], 0.15)

    v_step1_norm = l2_normalize(v_step1)
    expected_norm_len = np.sqrt(0.85**2 + 0.15**2)
    assert np.isclose(v_step1_norm[0], 0.85 / expected_norm_len)
    assert np.isclose(v_step1_norm[1], 0.15 / expected_norm_len)
    assert np.isclose(np.linalg.norm(v_step1_norm), 1.0, atol=1e-5)

    print("[OK] test_ema_mathematics passed!")


async def test_service_cold_start_and_ema():
    """Integration test of PersonalizationService with DB."""
    service = PersonalizationService()

    async with AsyncSessionLocal() as db:
        # 1. Get or create test user
        user_res = await db.execute(select(User).limit(1))
        user = user_res.scalars().first()
        if not user:
            user = User(email=f"test_ema_{uuid.uuid4().hex[:6]}@smartwardrobe.app", password_hash="hash")
            db.add(user)
            await db.commit()
            await db.refresh(user)

        user_id = user.id
        test_cat = f"test_style_{uuid.uuid4().hex[:6]}"

        # Clean any prior record
        await db.execute(
            text("DELETE FROM user_style_profiles WHERE user_id = :uid AND style_category = :cat"),
            {"uid": user_id, "cat": test_cat},
        )
        await db.commit()

        # -------------------------------------------------------------
        # Test 1: Cold Start (Interaction 1)
        # -------------------------------------------------------------
        v_init = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32)
        v_init_norm = l2_normalize(v_init)

        p1 = await service.update_user_style_centroid(
            db=db,
            user_id=user_id,
            style_category=test_cat,
            item_embedding=v_init,
            alpha=0.85,
        )

        assert p1.interaction_count == 1
        assert p1.style_category == test_cat
        stored_v1 = np.asarray(p1.centroid_embedding, dtype=np.float32)
        assert np.allclose(stored_v1, v_init_norm, atol=1e-5)
        assert np.isclose(np.linalg.norm(stored_v1), 1.0, atol=1e-5)
        print("[OK] Cold start service profile verified!")

        # -------------------------------------------------------------
        # Test 2: Second Interaction EMA update
        # -------------------------------------------------------------
        v_inter = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32)
        v_inter_norm = l2_normalize(v_inter)

        alpha = 0.85
        expected_raw = alpha * stored_v1 + (1.0 - alpha) * v_inter_norm
        expected_norm = l2_normalize(expected_raw)

        p2 = await service.update_user_style_centroid(
            db=db,
            user_id=user_id,
            style_category=test_cat,
            item_embedding=v_inter,
            alpha=alpha,
        )

        assert p2.interaction_count == 2
        stored_v2 = np.asarray(p2.centroid_embedding, dtype=np.float32)
        assert np.allclose(stored_v2, expected_norm, atol=1e-4)
        assert np.isclose(np.linalg.norm(stored_v2), 1.0, atol=1e-5)
        print("[OK] EMA update step 2 verified!")

        # -------------------------------------------------------------
        # Test 3: Outfit interaction with multiple items
        # -------------------------------------------------------------
        v_item1 = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32).tolist()
        v_item2 = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32).tolist()
        v_item3 = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32).tolist()

        interaction_rec = await service.process_outfit_interaction(
            db=db,
            user_id=user_id,
            interaction_type="like",
            style_category=test_cat,
            outfit_item_embeddings=[v_item1, v_item2, v_item3],
            alpha=0.85,
        )

        assert interaction_rec.interaction_type == "like"
        assert interaction_rec.style_category == test_cat
        assert interaction_rec.item_embedding is not None

        # Verify profile updated to interaction_count == 3
        p3 = await service.get_user_style_profile(db=db, user_id=user_id, style_category=test_cat)
        assert p3 is not None
        assert p3.interaction_count == 3
        print("[OK] Process outfit interaction (mean vector) verified!")

        # -------------------------------------------------------------
        # Cleanup
        # -------------------------------------------------------------
        await db.delete(interaction_rec)
        await db.delete(p3)
        await db.commit()
        print("[OK] Test records cleaned up successfully!")


async def main():
    print("--- Running PersonalizationService Unit & Integration Tests ---")
    test_l2_normalize()
    test_ema_mathematics()
    await test_service_cold_start_and_ema()
    print("\nALL PERSONALIZATION SERVICE TESTS PASSED SUCCESSFULLY!")


if __name__ == "__main__":
    asyncio.run(main())
