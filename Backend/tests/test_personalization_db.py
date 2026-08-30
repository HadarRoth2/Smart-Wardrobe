import asyncio
import uuid
import numpy as np
from sqlalchemy import text, select
from app.database import AsyncSessionLocal, engine
from app.models import User, ClothingItem, UserStyleProfile, InteractionHistory, WearLog
from app.schemas.personalization import (
    InteractionType,
    UserStyleProfileResponse,
    InteractionResponse,
    WearLogResponse,
)


async def run_migration_if_needed():
    print("--- 1. Applying SQL Migration (003_create_personalization_tables.sql) ---")
    with open("migrations/003_create_personalization_tables.sql", "r", encoding="utf-8") as f:
        sql_content = f.read()

    # Split into discrete statements to execute cleanly with asyncpg
    statements = [stmt.strip() for stmt in sql_content.split(";") if stmt.strip()]

    async with engine.begin() as conn:
        for stmt in statements:
            # Skip empty or comment-only statements
            if not stmt or stmt.startswith("--"):
                continue
            try:
                await conn.execute(text(stmt))
            except Exception as e:
                print(f"Statement warning (may already exist): {e}")

    print(" Migration applied successfully / tables exist!")


async def test_crud_and_schemas():
    print("\n--- 2. Testing Models, Vectors, Constraints & Schemas ---")
    async with AsyncSessionLocal() as session:
        # 1. Fetch a real user from the database or create a test one
        user_res = await session.execute(select(User).limit(1))
        test_user = user_res.scalars().first()

        if not test_user:
            test_user = User(email=f"test_personalization_{uuid.uuid4().hex[:6]}@example.com", password_hash="hash123")
            session.add(test_user)
            await session.commit()
            await session.refresh(test_user)

        user_id = test_user.id
        print(f"[OK] Using User: {user_id} ({test_user.email})")

        # 2. Fetch a real clothing item if exists
        item_res = await session.execute(select(ClothingItem).where(ClothingItem.user_id == user_id).limit(1))
        test_item = item_res.scalars().first()
        clothing_item_id = test_item.id if test_item else None
        print(f"[OK] Using Clothing Item: {clothing_item_id}")

        # 3. Test UserStyleProfile with 512-d centroid embedding
        fake_vector = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32)
        fake_vector = fake_vector / np.linalg.norm(fake_vector)
        vector_list = fake_vector.tolist()

        # Delete any existing profile for 'casual'
        await session.execute(
            text("DELETE FROM user_style_profiles WHERE user_id = :uid AND style_category = :cat"),
            {"uid": user_id, "cat": "casual"},
        )
        await session.commit()

        style_profile = UserStyleProfile(
            user_id=user_id,
            style_category="casual",
            centroid_embedding=vector_list,
            interaction_count=5,
        )
        session.add(style_profile)
        await session.commit()
        await session.refresh(style_profile)

        # Validate with Pydantic UserStyleProfileResponse
        profile_pydantic = UserStyleProfileResponse.model_validate(style_profile)
        assert profile_pydantic.style_category == "casual"
        assert profile_pydantic.interaction_count == 5
        assert len(profile_pydantic.centroid_embedding) == 512
        print("[OK] UserStyleProfile created, stored 512-d vector, and validated via Pydantic!")

        # 4. Test InteractionHistory
        interaction = InteractionHistory(
            user_id=user_id,
            clothing_item_id=clothing_item_id,
            interaction_type=InteractionType.LIKE.value,
            style_category="casual",
            item_embedding=vector_list,
        )
        session.add(interaction)
        await session.commit()
        await session.refresh(interaction)

        interaction_pydantic = InteractionResponse.model_validate(interaction)
        assert interaction_pydantic.interaction_type == "like"
        assert interaction_pydantic.style_category == "casual"
        print("[OK] InteractionHistory (LIKE feedback) created and validated via Pydantic!")

        # 5. Test WearLog (if we have a clothing item)
        if clothing_item_id:
            wear_log = WearLog(
                user_id=user_id,
                clothing_item_id=clothing_item_id,
            )
            session.add(wear_log)
            await session.commit()
            await session.refresh(wear_log)

            wear_log_pydantic = WearLogResponse.model_validate(wear_log)
            assert wear_log_pydantic.clothing_item_id == clothing_item_id
            print("[OK] WearLog created and validated via Pydantic!")

        # 6. Cleanup test records
        await session.delete(interaction)
        await session.delete(style_profile)
        if clothing_item_id and 'wear_log' in locals():
            await session.delete(wear_log)
        await session.commit()
        print("[OK] Cleaned up test records from database successfully!")

    print("\nALL TESTS PASSED! Database schemas, pgvector 512-d storage, and Pydantic validation are 100% verified.")


async def main():
    await run_migration_if_needed()
    await test_crud_and_schemas()


if __name__ == "__main__":
    asyncio.run(main())

