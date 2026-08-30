"""
Unit and Integration Tests for PersonalizationService (EPIC-3 Sub-Task 1.2 & 1.3).
Validates:
- Cold Start initialization
- Mathematical correctness of EMA update: v_new = alpha * v_old + (1 - alpha) * v_interaction
- L2 normalization
- Negative feedback penalty: v_new = v_old - beta * v_disliked
- Cosine similarity reduction against disliked features
- Category isolation (penalizing casual leaves formal/sport intact)
- Cold start negative feedback handling
- Dynamic category resolution for unassigned negative feedback
"""

import asyncio
import uuid
import numpy as np
from sqlalchemy import text, select

from app.database import AsyncSessionLocal
from app.models import User, UserStyleProfile, InteractionHistory
from app.services.personalization_service import PersonalizationService, l2_normalize


def test_l2_normalize():
    """Test unit L2 normalization helper."""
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

    v1 = np.array([1.0, 0.0, 0.0, 0.0], dtype=np.float32)
    v2 = np.array([0.0, 1.0, 0.0, 0.0], dtype=np.float32)

    v_old = l2_normalize(v1)
    assert np.allclose(v_old, [1.0, 0.0, 0.0, 0.0])

    v_step1 = alpha * v_old + (1.0 - alpha) * l2_normalize(v2)
    assert np.isclose(v_step1[0], 0.85)
    assert np.isclose(v_step1[1], 0.15)

    v_step1_norm = l2_normalize(v_step1)
    expected_norm_len = np.sqrt(0.85**2 + 0.15**2)
    assert np.isclose(v_step1_norm[0], 0.85 / expected_norm_len)
    assert np.isclose(v_step1_norm[1], 0.15 / expected_norm_len)
    assert np.isclose(np.linalg.norm(v_step1_norm), 1.0, atol=1e-5)

    print("[OK] test_ema_mathematics passed!")


def test_negative_subtraction_math():
    """Verify vector subtraction math and cosine similarity reduction."""
    beta = 0.15

    # Centroid aligned towards [1.0, 1.0, 0.0]
    v_centroid = l2_normalize(np.array([1.0, 1.0, 0.0], dtype=np.float32))
    # Disliked vector aligned towards [0.0, 1.0, 0.0]
    v_disliked = l2_normalize(np.array([0.0, 1.0, 0.0], dtype=np.float32))

    sim_before = float(np.dot(v_centroid, v_disliked))

    # Apply subtraction: v_new = v_centroid - beta * v_disliked
    v_new_raw = v_centroid - (beta * v_disliked)
    v_new_norm = l2_normalize(v_new_raw)

    sim_after = float(np.dot(v_new_norm, v_disliked))

    assert sim_after < sim_before, f"Expected cosine similarity to drop: before={sim_before}, after={sim_after}"
    assert np.isclose(np.linalg.norm(v_new_norm), 1.0, atol=1e-5)
    print(f"[OK] test_negative_subtraction_math passed! (Sim dropped from {sim_before:.4f} to {sim_after:.4f})")


async def test_negative_feedback_penalty_integration():
    """Integration test of negative feedback penalty on DB."""
    service = PersonalizationService()

    async with AsyncSessionLocal() as db:
        user_res = await db.execute(select(User).limit(1))
        user = user_res.scalars().first()
        if not user:
            user = User(email=f"test_neg_{uuid.uuid4().hex[:6]}@smartwardrobe.app", password_hash="hash")
            db.add(user)
            await db.commit()
            await db.refresh(user)

        user_id = user.id
        cat_casual = f"casual_{uuid.uuid4().hex[:6]}"
        cat_formal = f"formal_{uuid.uuid4().hex[:6]}"

        # Clean prior test rows
        await db.execute(
            text("DELETE FROM user_style_profiles WHERE user_id = :uid AND style_category IN (:c1, :c2)"),
            {"uid": user_id, "c1": cat_casual, "c2": cat_formal},
        )
        await db.commit()

        # 1. Initialize 'casual' and 'formal' profiles
        v_casual = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32)
        v_formal = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32)

        p_casual = await service.update_user_style_centroid(
            db=db, user_id=user_id, style_category=cat_casual, item_embedding=v_casual
        )
        p_formal = await service.update_user_style_centroid(
            db=db, user_id=user_id, style_category=cat_formal, item_embedding=v_formal
        )

        formal_centroid_before = np.array(p_formal.centroid_embedding, dtype=np.float32)
        casual_centroid_before = np.array(p_casual.centroid_embedding, dtype=np.float32)

        # 2. Apply Dislike in 'casual' context
        v_disliked = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32)
        v_disliked_norm = l2_normalize(v_disliked)

        sim_before = float(np.dot(casual_centroid_before, v_disliked_norm))

        p_casual_updated = await service.apply_negative_feedback(
            db=db,
            user_id=user_id,
            disliked_embedding=v_disliked,
            style_category=cat_casual,
            beta=0.15,
        )

        assert p_casual_updated is not None
        casual_centroid_after = np.array(p_casual_updated.centroid_embedding, dtype=np.float32)
        sim_after = float(np.dot(casual_centroid_after, v_disliked_norm))

        assert sim_after < sim_before, f"Expected similarity to decrease: before={sim_before}, after={sim_after}"
        print(f"[OK] Negative feedback penalty reduced disliked feature similarity ({sim_before:.4f} -> {sim_after:.4f})")

        # 3. Verify Category Isolation: 'formal' must remain 100% untouched
        p_formal_after = await service.get_user_style_profile(db=db, user_id=user_id, style_category=cat_formal)
        assert p_formal_after is not None
        formal_centroid_after = np.array(p_formal_after.centroid_embedding, dtype=np.float32)
        assert np.allclose(formal_centroid_before, formal_centroid_after), "Category isolation violated!"
        print("[OK] Category isolation verified (formal centroid unchanged when casual was penalized)!")

        # 4. Test Cold Start Negative Feedback (uninitialized category returns None)
        uninit_cat = f"uninit_{uuid.uuid4().hex[:6]}"
        p_uninit = await service.apply_negative_feedback(
            db=db, user_id=user_id, disliked_embedding=v_disliked, style_category=uninit_cat
        )
        assert p_uninit is None, "Cold start negative feedback must return None without initializing profile!"
        print("[OK] Cold start negative feedback protection verified (returned None)!")

        # 5. Test Dynamic Category Resolution (style_category=None selects nearest cluster)
        # Create a disliked vector very close to casual
        v_near_casual = casual_centroid_after + np.random.normal(0, 0.05, size=512).astype(np.float32)
        v_near_casual = l2_normalize(v_near_casual)

        resolved_profile = await service.apply_negative_feedback(
            db=db, user_id=user_id, disliked_embedding=v_near_casual, style_category=None, beta=0.10
        )
        assert resolved_profile is not None
        assert resolved_profile.style_category == cat_casual, (
            f"Expected dynamic resolution to pick {cat_casual}, got {resolved_profile.style_category}"
        )
        print("[OK] Dynamic category resolution (nearest cluster selection) verified!")

        # Cleanup
        await db.delete(p_casual_updated)
        await db.delete(p_formal)
        await db.commit()
        print("[OK] Integration test records cleaned up.")


async def main():
    print("--- Running PersonalizationService Unit & Integration Tests (Sub-Task 1.3) ---")
    test_l2_normalize()
    test_ema_mathematics()
    test_negative_subtraction_math()
    await test_negative_feedback_penalty_integration()
    print("\nALL SUB-TASK 1.3 TESTS PASSED SUCCESSFULLY!")


if __name__ == "__main__":
    asyncio.run(main())
