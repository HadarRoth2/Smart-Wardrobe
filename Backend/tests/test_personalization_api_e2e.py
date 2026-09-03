"""
End-to-End API Integration Tests for Personalization Endpoints.
Tests:
- POST /api/personalization/interactions (Status 201)
- GET /api/personalization/profiles/{style_category} (Status 200)
- GET /api/personalization/profiles (Status 200)
- EMA centroid vector evolution across multiple API requests
- Validation of Error Responses (404, 422)
"""

import asyncio
import uuid
import numpy as np
from httpx import AsyncClient, ASGITransport
import jwt
from sqlalchemy import text, select

from app.main import app
from app.database import AsyncSessionLocal
from app.models import User, UserStyleProfile, InteractionHistory, ClothingItem
from app.core.auth import SUPABASE_JWT_SECRET


def generate_test_token(user_id: str) -> str:
    """Generates a valid test HS256 JWT token for the user."""
    payload = {
        "sub": str(user_id),
        "role": "authenticated",
        "aud": "authenticated",
    }
    return jwt.encode(payload, SUPABASE_JWT_SECRET, algorithm="HS256")


async def run_e2e_api_tests():
    print("--- Starting Personalization API End-to-End Tests ---")

    # 1. Fetch or create a test user in DB
    async with AsyncSessionLocal() as session:
        user_res = await session.execute(select(User).limit(1))
        test_user = user_res.scalars().first()
        if not test_user:
            test_user = User(email=f"api_test_{uuid.uuid4().hex[:6]}@smartwardrobe.app", password_hash="hash")
            session.add(test_user)
            await session.commit()
            await session.refresh(test_user)

        user_id = str(test_user.id)
        test_category = f"streetwear_{uuid.uuid4().hex[:6]}"

        # Clean prior test style profile if exists
        await session.execute(
            text("DELETE FROM user_style_profiles WHERE user_id = :uid AND style_category = :cat"),
            {"uid": uuid.UUID(user_id), "cat": test_category},
        )
        await session.commit()

    token = generate_test_token(user_id)
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:

        # -------------------------------------------------------------
        # Test 1: GET Profile before interaction (Should return 404)
        # -------------------------------------------------------------
        print("\n1. Testing GET /api/personalization/profiles/{category} for uninitialized profile...")
        resp = await client.get(f"/api/personalization/profiles/{test_category}", headers=headers)
        assert resp.status_code == 404, f"Expected 404, got {resp.status_code}: {resp.text}"
        print(f"[OK] Returned 404 correctly when profile does not exist: {resp.json().get('detail')}")

        # -------------------------------------------------------------
        # Test 2: POST Interaction (Cold Start - 1st Like)
        # -------------------------------------------------------------
        print("\n2. Testing POST /api/personalization/interactions (Cold Start Like)...")
        v1 = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32)
        v1 = (v1 / np.linalg.norm(v1)).tolist()

        post_payload_1 = {
            "interaction_type": "like",
            "style_category": test_category,
            "item_embedding": v1,
        }

        resp = await client.post("/api/personalization/interactions", json=post_payload_1, headers=headers)
        assert resp.status_code == 201, f"Expected 201, got {resp.status_code}: {resp.text}"
        data = resp.json()
        assert data["interaction_type"] == "like"
        assert data["style_category"] == test_category
        assert data["user_id"] == user_id
        print(f"[OK] Interaction recorded successfully! ID: {data['id']}")

        # -------------------------------------------------------------
        # Test 3: GET Profile after 1st interaction
        # -------------------------------------------------------------
        print("\n3. Testing GET /api/personalization/profiles/{category} after Cold Start...")
        resp = await client.get(f"/api/personalization/profiles/{test_category}", headers=headers)
        assert resp.status_code == 200, f"Expected 200, got {resp.status_code}: {resp.text}"
        profile_1 = resp.json()
        assert profile_1["style_category"] == test_category
        assert profile_1["interaction_count"] == 1
        centroid_1 = np.asarray(profile_1["centroid_embedding"], dtype=np.float32)
        assert len(centroid_1) == 512
        assert np.allclose(centroid_1, np.asarray(v1, dtype=np.float32), atol=1e-4)
        assert np.isclose(np.linalg.norm(centroid_1), 1.0, atol=1e-5)
        print("[OK] Profile created with interaction_count=1 and accurate 512-d unit centroid!")

        # -------------------------------------------------------------
        # Test 4: POST 2nd Interaction (EMA Update)
        # -------------------------------------------------------------
        print("\n4. Testing POST /api/personalization/interactions (2nd Like - EMA Update)...")
        v2 = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32)
        v2 = (v2 / np.linalg.norm(v2)).tolist()

        post_payload_2 = {
            "interaction_type": "like",
            "style_category": test_category,
            "item_embedding": v2,
        }

        resp = await client.post("/api/personalization/interactions", json=post_payload_2, headers=headers)
        assert resp.status_code == 201, f"Expected 201, got {resp.status_code}: {resp.text}"
        print("[OK] 2nd interaction successfully submitted to API!")

        # -------------------------------------------------------------
        # Test 5: Verify EMA mathematical update on GET Profile
        # -------------------------------------------------------------
        print("\n5. Verifying EMA calculation on GET /api/personalization/profiles/{category}...")
        resp = await client.get(f"/api/personalization/profiles/{test_category}", headers=headers)
        assert resp.status_code == 200
        profile_2 = resp.json()
        assert profile_2["interaction_count"] == 2

        # Expected EMA: 0.85 * v1 + 0.15 * v2 -> normalized
        expected_raw = 0.85 * np.asarray(v1, dtype=np.float32) + 0.15 * np.asarray(v2, dtype=np.float32)
        expected_centroid = expected_raw / np.linalg.norm(expected_raw)

        actual_centroid = np.asarray(profile_2["centroid_embedding"], dtype=np.float32)
        assert np.allclose(actual_centroid, expected_centroid, atol=1e-4)
        assert np.isclose(np.linalg.norm(actual_centroid), 1.0, atol=1e-5)
        print("[OK] EMA update formula and L2 normalization 100% verified on live API!")

        # -------------------------------------------------------------
        # Test 6: GET All Profiles list
        # -------------------------------------------------------------
        print("\n6. Testing GET /api/personalization/profiles (List all profiles)...")
        resp = await client.get("/api/personalization/profiles", headers=headers)
        assert resp.status_code == 200
        all_profiles = resp.json()
        assert isinstance(all_profiles, list)
        assert any(p["style_category"] == test_category for p in all_profiles)
        print(f"[OK] Listed {len(all_profiles)} style profiles for user!")

        # -------------------------------------------------------------
        # Test 7: Validation error on invalid interaction_type
        # -------------------------------------------------------------
        print("\n7. Testing POST /api/personalization/interactions with invalid type (Expect 422)...")
        bad_payload = {
            "interaction_type": "invalid_action",
            "style_category": test_category,
        }
        resp = await client.post("/api/personalization/interactions", json=bad_payload, headers=headers)
        assert resp.status_code == 422, f"Expected 422, got {resp.status_code}"
        print("[OK] Rejected invalid payload with 422 Unprocessable Entity as expected!")

        # -------------------------------------------------------------
        # Test 8: POST /api/personalization/wear-logs
        # -------------------------------------------------------------
        print("\n8. Testing POST /api/personalization/wear-logs (Logging clothing wear event)...")
        # Fetch an existing clothing item for the user to satisfy foreign key
        async with AsyncSessionLocal() as session:
            item_res = await session.execute(
                select(ClothingItem).where(ClothingItem.user_id == uuid.UUID(user_id)).limit(1)
            )
            item = item_res.scalars().first()
            if not item:
                item = ClothingItem(
                    user_id=uuid.UUID(user_id),
                    name="E2E Test Wear Item",
                    category="tops",
                    color_hex="#123456",
                    image_url="https://example.com/item.jpg",
                    embedding=([1.0] + [0.0] * 511),
                )
                session.add(item)
                await session.commit()
                await session.refresh(item)
            test_item_id = str(item.id)

        wear_payload = {
            "clothing_item_id": test_item_id,
            "style_category": test_category,
        }
        resp = await client.post("/api/personalization/wear-logs", json=wear_payload, headers=headers)
        assert resp.status_code == 201, f"Expected 201, got {resp.status_code}: {resp.text}"
        wear_data = resp.json()
        assert wear_data["logged_items_count"] == 1
        assert len(wear_data["logs"]) == 1
        assert wear_data["logs"][0]["clothing_item_id"] == test_item_id
        print(f"[OK] Wear log created successfully via REST endpoint! ID: {wear_data['logs'][0]['id']}")

        # -------------------------------------------------------------
        # Test 9: GET /api/personalization/wear-logs
        # -------------------------------------------------------------
        print("\n9. Testing GET /api/personalization/wear-logs (List recent wear history)...")
        resp = await client.get("/api/personalization/wear-logs", headers=headers)
        assert resp.status_code == 200
        wear_history = resp.json()
        assert isinstance(wear_history, list)
        assert any(log["clothing_item_id"] == test_item_id for log in wear_history)
        print(f"[OK] Listed {len(wear_history)} wear history logs via REST endpoint!")

        # -------------------------------------------------------------
        # Cleanup
        # -------------------------------------------------------------
        async with AsyncSessionLocal() as session:
            await session.execute(
                text("DELETE FROM wear_logs WHERE user_id = :uid"),
                {"uid": uuid.UUID(user_id)},
            )
            await session.execute(
                text("DELETE FROM interaction_history WHERE user_id = :uid AND style_category = :cat"),
                {"uid": uuid.UUID(user_id), "cat": test_category},
            )
            await session.execute(
                text("DELETE FROM user_style_profiles WHERE user_id = :uid AND style_category = :cat"),
                {"uid": uuid.UUID(user_id), "cat": test_category},
            )
            await session.commit()
            print("[OK] Test records cleaned up from database.")

    print("\nALL END-TO-END API TESTS PASSED WITH 0 ERRORS!")


if __name__ == "__main__":
    asyncio.run(run_e2e_api_tests())
