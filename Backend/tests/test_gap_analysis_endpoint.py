import os
import sys
import uuid
import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import AsyncSession

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.main import app
from app.database import AsyncSessionLocal
from app.models import User, ClothingItem
from app.core.auth import get_current_user


@pytest.mark.asyncio
async def test_gap_analysis_endpoint_unauthorized():
    """
    Test that calling GET /api/wardrobe/gap-analysis without an Authorization header returns 401.
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/wardrobe/gap-analysis")
        assert response.status_code == 401


@pytest.mark.asyncio
async def test_gap_analysis_endpoint_empty_closet():
    """
    Test GET /api/wardrobe/gap-analysis for a user with no clothing items.
    """
    test_user_id = str(uuid.uuid4())

    async def mock_get_current_user():
        return test_user_id

    app.dependency_overrides[get_current_user] = mock_get_current_user

    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/api/wardrobe/gap-analysis")
            assert response.status_code == 200
            data = response.json()

            assert data["wardrobe_health"]["total_owned_items"] == 0
            assert data["wardrobe_health"]["total_existing_outfits"] == 0
            assert data["wardrobe_health"]["total_orphans"] == 0
            assert data["total_candidates"] == 0
            assert len(data["recommendations"]) == 0
    finally:
        app.dependency_overrides.pop(get_current_user, None)


@pytest.mark.asyncio
async def test_gap_analysis_endpoint_with_populated_closet():
    """
    Full end-to-end integration test for GET /api/wardrobe/gap-analysis:
    1. Creates test user with 1 top, 1 bottom, and 1 isolated statement shoe.
    2. Calls GET /api/wardrobe/gap-analysis.
    3. Verifies wardrobe health metrics and smart shopping recommendations.
    4. Tests filtering by target_category, sorting, and pagination.
    """
    test_user_id = uuid.uuid4()
    dummy_vec = [0.1] * 512

    async with AsyncSessionLocal() as session:
        try:
            # 1. Create temporary user
            user = User(
                id=test_user_id,
                email=f"gap_api_{uuid.uuid4().hex[:8]}@example.com",
                password_hash="mock_hash",
            )
            session.add(user)
            await session.flush()

            # 2. Add closet items: Top + Bottom (Missing Shoes gap!)
            top = ClothingItem(
                id=uuid.uuid4(),
                user_id=test_user_id,
                name="White Linen Shirt",
                category="tops",
                color_hex="#FFFFFF",
                season="all_season",
                image_url="http://example.com/top.jpg",
                is_in_closet=True,
                embedding=dummy_vec,
            )
            bottom = ClothingItem(
                id=uuid.uuid4(),
                user_id=test_user_id,
                name="Indigo Straight Jeans",
                category="bottoms",
                color_hex="#000080",
                season="all_season",
                image_url="http://example.com/bottom.jpg",
                is_in_closet=True,
                embedding=dummy_vec,
            )

            session.add_all([top, bottom])
            await session.commit()

            # Mock authentication dependency
            async def mock_auth():
                return str(test_user_id)

            app.dependency_overrides[get_current_user] = mock_auth

            transport = ASGITransport(app=app)
            async with AsyncClient(transport=transport, base_url="http://test") as client:
                # Test default query
                resp = await client.get("/api/wardrobe/gap-analysis?page=1&page_size=5")
                assert resp.status_code == 200, f"Error: {resp.text}"
                data = resp.json()

                # Verify wardrobe health summary
                health = data["wardrobe_health"]
                assert health["total_owned_items"] == 2
                assert health["total_orphans"] == 2, "Both top and bottom are orphans due to missing shoes"
                assert health["total_existing_outfits"] == 0
                assert "diversity_score" in health


                # Verify recommendations
                assert data["total_candidates"] > 0
                assert len(data["recommendations"]) <= 5
                top_rec = data["recommendations"][0]
                assert "candidate_id" in top_rec
                assert "gap_score" in top_rec
                assert "delta_cliques" in top_rec
                assert "completed_existing_items" in top_rec

                # Test target_category filter
                cat_resp = await client.get("/api/wardrobe/gap-analysis?target_category=shoes")
                assert cat_resp.status_code == 200
                cat_data = cat_resp.json()
                for rec in cat_data["recommendations"]:
                    assert rec["master_category"] in ("shoes", "footwear")

                # Test sorting by delta_cliques
                sort_resp = await client.get("/api/wardrobe/gap-analysis?sort_by=delta_cliques&order=desc")
                assert sort_resp.status_code == 200
                sort_data = sort_resp.json()
                cliques = [r["delta_cliques"] for r in sort_data["recommendations"]]
                assert cliques == sorted(cliques, reverse=True)

        finally:
            app.dependency_overrides.pop(get_current_user, None)
            del_user = await session.get(User, test_user_id)
            if del_user:
                await session.delete(del_user)
                await session.commit()
