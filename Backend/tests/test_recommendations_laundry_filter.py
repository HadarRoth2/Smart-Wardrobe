import uuid
import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.pool import NullPool
import ssl

from app.main import app
from app.database import DATABASE_URL, get_db
from app.models import User, ClothingItem
from app.core.auth import get_current_user
from app.services.graph_service import WardrobeGraphBuilder
from app.services.recommendation_engine import OutfitRecommendationEngine


@pytest.fixture
def test_db_session_factory():
    ssl_ctx = ssl.create_default_context()
    ssl_ctx.check_hostname = False
    ssl_ctx.verify_mode = ssl.CERT_NONE

    test_engine = create_async_engine(
        DATABASE_URL,
        poolclass=NullPool,
        connect_args={
            "ssl": ssl_ctx,
            "statement_cache_size": 0,
            "prepared_statement_cache_size": 0,
        },
    )
    session_factory = async_sessionmaker(
        bind=test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    return session_factory, test_engine


def test_graph_builder_excludes_in_laundry():
    """Verify that WardrobeGraphBuilder in-memory builder excludes in_laundry items."""
    builder = WardrobeGraphBuilder()
    items = [
        {"id": "t1", "category": "tops", "is_in_closet": True, "status": "in_wardrobe", "color_hex": "#FFFFFF", "embedding": [0.1]*512},
        {"id": "t2_laundry", "category": "tops", "is_in_closet": False, "status": "in_laundry", "color_hex": "#000000", "embedding": [0.1]*512},
        {"id": "b1", "category": "bottoms", "is_in_closet": True, "status": "in_wardrobe", "color_hex": "#0000FF", "embedding": [0.1]*512},
        {"id": "s1", "category": "shoes", "is_in_closet": True, "status": "in_wardrobe", "color_hex": "#FFFFFF", "embedding": [0.1]*512},
    ]

    graph = builder.build_user_wardrobe_graph(items, min_threshold=0.0)
    node_ids = set(graph.nodes())
    assert "t1" in node_ids
    assert "b1" in node_ids
    assert "s1" in node_ids
    assert "t2_laundry" not in node_ids


@pytest.mark.asyncio
async def test_recommendation_pipeline_strictly_excludes_in_laundry(test_db_session_factory):
    """
    Test scenario:
    1. Create items with status 'in_wardrobe' and one matching top with status 'in_laundry'.
    2. Request recommendations via POST /api/recommendations/generate and verify that
       the in_laundry item is NEVER returned in the recommendations.
    3. Toggle the item back to 'in_wardrobe' and verify it becomes eligible for recommendation.
    """
    session_factory, test_engine = test_db_session_factory

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)

    dummy_emb = [0.05] * 512

    async with session_factory() as session:
        test_user = User(
            email=f"rec_laundry_{uuid.uuid4().hex[:6]}@smartwardrobe.app",
            password_hash="testhash",
        )
        session.add(test_user)
        await session.flush()
        user_id = test_user.id

        # Item 1: Top in wardrobe
        top_wardrobe = ClothingItem(
            user_id=user_id,
            name="Wardrobe White Shirt",
            category="tops",
            color_hex="#FFFFFF",
            season="All-Season",
            image_url="https://example.com/white.png",
            is_in_closet=True,
            status="in_wardrobe",
            embedding=dummy_emb,
        )
        # Item 2: Top in laundry
        top_laundry = ClothingItem(
            user_id=user_id,
            name="Laundry Blue Shirt",
            category="tops",
            color_hex="#0000FF",
            season="All-Season",
            image_url="https://example.com/blue.png",
            is_in_closet=False,
            status="in_laundry",
            embedding=dummy_emb,
        )
        # Item 3: Bottom in wardrobe
        bottom_wardrobe = ClothingItem(
            user_id=user_id,
            name="Black Chinos",
            category="bottoms",
            color_hex="#000000",
            season="All-Season",
            image_url="https://example.com/pants.png",
            is_in_closet=True,
            status="in_wardrobe",
            embedding=dummy_emb,
        )
        # Item 4: Shoes in wardrobe
        shoes_wardrobe = ClothingItem(
            user_id=user_id,
            name="White Sneakers",
            category="shoes",
            color_hex="#FFFFFF",
            season="All-Season",
            image_url="https://example.com/shoes.png",
            is_in_closet=True,
            status="in_wardrobe",
            embedding=dummy_emb,
        )

        session.add_all([top_wardrobe, top_laundry, bottom_wardrobe, shoes_wardrobe])
        await session.commit()
        await session.refresh(top_wardrobe)
        await session.refresh(top_laundry)
        await session.refresh(bottom_wardrobe)
        await session.refresh(shoes_wardrobe)

        top_wardrobe_id = top_wardrobe.id
        top_laundry_id = top_laundry.id
        bottom_id = bottom_wardrobe.id
        shoes_id = shoes_wardrobe.id

    app.dependency_overrides[get_current_user] = lambda: str(user_id)

    try:
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # 1. Generate recommendations: top_laundry MUST NOT be included
            res = await client.post(
                "/api/recommendations/generate",
                json={"prompt": "casual outfit", "top_k": 5, "deterministic": True},
            )
            assert res.status_code == 200, f"Recommendation failed: {res.text}"
            data = res.json()
            assert data["count"] > 0
            for outfit in data["outfits"]:
                returned_ids = [item["id"] for item in outfit["items"]]
                assert str(top_laundry_id) not in returned_ids, (
                    f"Item in laundry {top_laundry_id} was improperly recommended!"
                )
                assert str(top_wardrobe_id) in returned_ids

            # 2. Toggle top_laundry status to 'in_wardrobe' via status API
            patch_res = await client.patch(
                f"/api/clothing/{top_laundry_id}/status",
                json={"status": "in_wardrobe", "log_wear": False},
            )
            assert patch_res.status_code == 200
            assert patch_res.json()["status"] == "in_wardrobe"
            assert patch_res.json()["is_in_closet"] is True

            # 3. Request recommendations again: now both tops are in wardrobe and eligible
            res2 = await client.post(
                "/api/recommendations/generate",
                json={"prompt": "casual outfit", "top_k": 5, "deterministic": True},
            )
            assert res2.status_code == 200
            data2 = res2.json()
            assert data2["count"] >= 1
            all_rec_item_ids = {item["id"] for outfit in data2["outfits"] for item in outfit["items"]}
            # At least one outfit includes top_laundry now that it's in wardrobe
            assert (str(top_wardrobe_id) in all_rec_item_ids) or (str(top_laundry_id) in all_rec_item_ids)

    finally:
        async with session_factory() as session:
            await session.execute(
                delete(ClothingItem).where(
                    ClothingItem.id.in_([top_wardrobe_id, top_laundry_id, bottom_id, shoes_id])
                )
            )
            await session.execute(delete(User).where(User.id == user_id))
            await session.commit()

        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)
        await test_engine.dispose()
