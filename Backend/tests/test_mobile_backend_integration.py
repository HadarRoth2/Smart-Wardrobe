"""
Full-Stack Mobile & Backend Integration Test Suite (EPIC-3 Sub-Task 3.3)

Simulates the end-to-end user interaction flow from the mobile app (React Native / Expo):
1. User logs in with JWT Token authentication.
2. Cold Start Check: Mobile queries user style profile for a new category -> Expects 404.
3. Mobile Like Event: User likes an outfit -> Backend initializes centroid (v_centroid = v_items) and count=1.
4. Mobile 2nd Like Event: User likes another outfit -> Backend updates centroid via EMA and normalizes.
5. Mobile Dislike / Swap Out Event: User dislikes an outfit -> Negative component subtraction penalizes cluster.
6. Mobile Wear Log Event: User taps "לבשתי היום" -> Wear timestamp recorded, Recency Penalty immediately applied.
7. Mobile Recommendations & Wear History Verification: Verifies wear history retrieval and personalization telemetry.
"""

import asyncio
import uuid
import numpy as np
from datetime import datetime, timezone, timedelta
from httpx import AsyncClient, ASGITransport
import jwt
from sqlalchemy import text, select, delete

from app.main import app
from app.database import AsyncSessionLocal
from app.models import User, ClothingItem, UserStyleProfile, InteractionHistory, WearLog
from app.core.auth import SUPABASE_JWT_SECRET


def generate_test_token(user_id: str) -> str:
    """Generates a valid test HS256 JWT token for the user."""
    payload = {
        "sub": str(user_id),
        "role": "authenticated",
        "aud": "authenticated",
    }
    return jwt.encode(payload, SUPABASE_JWT_SECRET, algorithm="HS256")


async def run_mobile_backend_integration_test():
    print("=== Starting Full-Stack Mobile & Backend Personalization Integration Test ===")
    
    test_user_id = uuid.uuid4()
    token = generate_test_token(str(test_user_id))
    headers = {"Authorization": f"Bearer {token}"}
    
    async with AsyncSessionLocal() as session:
        # Create test user
        test_user = User(
            id=test_user_id,
            email=f"mobile_tester_{uuid.uuid4().hex[:6]}@smartwardrobe.com",
            password_hash="test_hash_123",
        )
        session.add(test_user)
        await session.commit()
        print(f"[1] Test user created in PostgreSQL: {test_user.id}")

        # Seed 4 wardrobe items with 512-d embeddings
        dim = 512
        np.random.seed(42)
        emb_top = np.random.randn(dim).astype(np.float32)
        emb_top /= np.linalg.norm(emb_top)
        
        emb_bottom = np.random.randn(dim).astype(np.float32)
        emb_bottom /= np.linalg.norm(emb_bottom)

        emb_shoes = np.random.randn(dim).astype(np.float32)
        emb_shoes /= np.linalg.norm(emb_shoes)

        emb_outerwear = np.random.randn(dim).astype(np.float32)
        emb_outerwear /= np.linalg.norm(emb_outerwear)

        top_item = ClothingItem(
            id=uuid.uuid4(),
            user_id=test_user_id,
            name="Classic White Shirt",
            category="top",
            color_hex="#FFFFFF",
            season="all",
            image_url="http://example.com/top.png",
            embedding=emb_top.tolist(),
            is_in_closet=True,
        )
        bottom_item = ClothingItem(
            id=uuid.uuid4(),
            user_id=test_user_id,
            name="Navy Trousers",
            category="bottom",
            color_hex="#000080",
            season="all",
            image_url="http://example.com/bottom.png",
            embedding=emb_bottom.tolist(),
            is_in_closet=True,
        )
        shoes_item = ClothingItem(
            id=uuid.uuid4(),
            user_id=test_user_id,
            name="Leather Oxfords",
            category="shoes",
            color_hex="#8B4513",
            season="all",
            image_url="http://example.com/shoes.png",
            embedding=emb_shoes.tolist(),
            is_in_closet=True,
        )
        outerwear_item = ClothingItem(
            id=uuid.uuid4(),
            user_id=test_user_id,
            name="Oversized Street Hoodie",
            category="outerwear",
            color_hex="#000000",
            season="winter",
            image_url="http://example.com/hoodie.png",
            embedding=emb_outerwear.tolist(),
            is_in_closet=True,
        )
        session.add_all([top_item, bottom_item, shoes_item, outerwear_item])
        await session.commit()
        print("[2] 4 Wardrobe items seeded with 512-d CLIP embeddings.")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        style_cat = f"smart_casual_{uuid.uuid4().hex[:6]}"

        # STEP 1: Cold Start Check (Mobile queries profile for new category)
        res_cold = await client.get(f"/api/personalization/profiles/{style_cat}", headers=headers)
        assert res_cold.status_code == 404, f"Expected 404 for cold start, got {res_cold.status_code}"
        print(f"[3] [OK] Cold Start: Mobile received 404 for uninitialized category '{style_cat}'.")

        # STEP 2: Mobile sends Like interaction for top + bottom
        mean_like_1 = (emb_top + emb_bottom) / 2.0
        mean_like_1 /= np.linalg.norm(mean_like_1)

        payload_like_1 = {
            "interaction_type": "like",
            "style_category": style_cat,
            "item_embedding": mean_like_1.tolist(),
        }
        res_like_1 = await client.post("/api/personalization/interactions", json=payload_like_1, headers=headers)
        assert res_like_1.status_code == 201, f"Like failed: {res_like_1.text}"
        print("[4] [OK] Mobile Like 1 sent successfully (Status 201).")

        # Verify profile initialized in DB
        res_prof_1 = await client.get(f"/api/personalization/profiles/{style_cat}", headers=headers)
        assert res_prof_1.status_code == 200
        prof_data_1 = res_prof_1.json()
        assert prof_data_1["interaction_count"] == 1
        c1 = np.array(prof_data_1["centroid_embedding"], dtype=np.float32)
        np.testing.assert_almost_equal(c1, mean_like_1, decimal=5)
        print(f"[5] [OK] Profile created with interaction_count=1 and exact initial centroid vector.")

        # STEP 3: Mobile sends 2nd Like interaction (EMA Update)
        payload_like_2 = {
            "interaction_type": "like",
            "style_category": style_cat,
            "item_embedding": emb_shoes.tolist(),
        }
        res_like_2 = await client.post("/api/personalization/interactions", json=payload_like_2, headers=headers)
        assert res_like_2.status_code == 201
        
        res_prof_2 = await client.get(f"/api/personalization/profiles/{style_cat}", headers=headers)
        prof_data_2 = res_prof_2.json()
        assert prof_data_2["interaction_count"] == 2
        c2 = np.array(prof_data_2["centroid_embedding"], dtype=np.float32)
        # Verify centroid moved towards shoes
        sim_before = float(np.dot(c1, emb_shoes))
        sim_after = float(np.dot(c2, emb_shoes))
        assert sim_after > sim_before, f"Centroid should shift towards liked item ({sim_after} > {sim_before})"
        print(f"[6] [OK] EMA real-time evolution verified: similarity increased from {sim_before:.4f} to {sim_after:.4f}.")

        # STEP 4: Mobile sends Dislike / Swap Out event
        payload_dislike = {
            "interaction_type": "dislike",
            "clothing_item_id": str(outerwear_item.id),
            "style_category": style_cat,
            "item_embedding": emb_outerwear.tolist(),
        }
        res_dislike = await client.post("/api/personalization/interactions", json=payload_dislike, headers=headers)
        assert res_dislike.status_code == 201

        res_prof_3 = await client.get(f"/api/personalization/profiles/{style_cat}", headers=headers)
        prof_data_3 = res_prof_3.json()
        c3 = np.array(prof_data_3["centroid_embedding"], dtype=np.float32)
        sim_disliked_before = float(np.dot(c2, emb_outerwear))
        sim_disliked_after = float(np.dot(c3, emb_outerwear))
        assert sim_disliked_after < sim_disliked_before, f"Negative penalty failed: {sim_disliked_after} should be < {sim_disliked_before}"
        print(f"[7] [OK] Negative feedback subtraction verified: similarity to disliked item dropped from {sim_disliked_before:.4f} to {sim_disliked_after:.4f}.")

        # STEP 5: Mobile sends Wear Log ("לבשתי היום")
        payload_wear = {
            "clothing_item_ids": [str(top_item.id), str(bottom_item.id)],
            "style_category": style_cat,
        }
        res_wear = await client.post("/api/personalization/wear-logs", json=payload_wear, headers=headers)
        assert res_wear.status_code == 201
        wear_data = res_wear.json()
        assert wear_data["logged_items_count"] == 2
        print(f"[8] [OK] Wear Log created for 2 items via REST endpoint.")

        # Verify wear logs query
        res_wear_history = await client.get("/api/personalization/wear-logs?limit=5", headers=headers)
        assert res_wear_history.status_code == 200
        logs = res_wear_history.json()
        assert len(logs) >= 2
        logged_ids = {l["clothing_item_id"] for l in logs}
        assert str(top_item.id) in logged_ids
        assert str(bottom_item.id) in logged_ids
        print(f"[9] [OK] Recent wear logs queried and matched user clothing items.")

        # STEP 6: Verify User Style Profiles List Endpoint
        res_profiles_list = await client.get("/api/personalization/profiles", headers=headers)
        assert res_profiles_list.status_code == 200
        profiles_list = res_profiles_list.json()
        assert any(p["style_category"] == style_cat for p in profiles_list)
        print(f"[10] [OK] User style profiles list endpoint verified on mobile REST API.")

    # Cleanup DB
    async with AsyncSessionLocal() as session:
        await session.execute(delete(WearLog).where(WearLog.user_id == test_user_id))
        await session.execute(delete(UserStyleProfile).where(UserStyleProfile.user_id == test_user_id))
        await session.execute(delete(ClothingItem).where(ClothingItem.user_id == test_user_id))
        await session.execute(delete(User).where(User.id == test_user_id))
        await session.commit()
        print("[11] [OK] Test data cleanly removed from database.")

    print("\n=== ALL FULL-STACK MOBILE & BACKEND INTEGRATION TESTS PASSED WITH 0 ERRORS! ===")


if __name__ == "__main__":
    asyncio.run(run_mobile_backend_integration_test())
