"""
Unit test suite for POST /api/recommendations/generate endpoint and Hebrew outfit rationale generator.
"""

import uuid
from datetime import datetime, timezone
import pytest
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.database import get_db
from app.models import ClothingItem, User
from app.core.auth import get_current_user
from app.services.ai_service import generate_outfit_rationale


class MockAsyncResult:
    """Mock result object imitating SQLAlchemy Result / ScalarResult."""
    def __init__(self, data):
        self._data = list(data)

    def scalars(self):
        return self

    def first(self):
        return self._data[0] if self._data else None

    def all(self):
        return list(self._data)


class MockDatabaseSession:
    """In-memory simulated SQLAlchemy AsyncSession for endpoint testing."""
    def __init__(self):
        self.users = {}
        self.clothing_items = {}

    async def execute(self, statement):
        compiled = statement.compile()
        raw_sql = str(compiled)
        params = compiled.params

        # 1. Querying Users
        if "FROM users" in raw_sql:
            matching_users = list(self.users.values())
            for key, val in params.items():
                if "id" in key:
                    matching_users = [u for u in matching_users if u.id == val]
            return MockAsyncResult(matching_users)

        # 2. Querying ClothingItem
        if "FROM clothing_items" in raw_sql:
            results = list(self.clothing_items.values())

            for key, val in params.items():
                if key.startswith("user_id"):
                    results = [i for i in results if i.user_id == val]
                elif key.startswith("is_in_closet"):
                    results = [i for i in results if i.is_in_closet == val]

            return MockAsyncResult(results)

        return MockAsyncResult([])

    def add(self, entity):
        if isinstance(entity, User):
            if not entity.id:
                entity.id = uuid.uuid4()
            if not entity.created_at:
                entity.created_at = datetime.now(timezone.utc)
            self.users[entity.id] = entity
        elif isinstance(entity, ClothingItem):
            if not entity.id:
                entity.id = uuid.uuid4()
            if not entity.created_at:
                entity.created_at = datetime.now(timezone.utc)
            self.clothing_items[entity.id] = entity

    async def flush(self):
        pass

    async def commit(self):
        pass

    async def refresh(self, entity):
        pass

    async def delete(self, entity):
        if isinstance(entity, ClothingItem) and entity.id in self.clothing_items:
            del self.clothing_items[entity.id]

    async def close(self):
        pass


@pytest.fixture
def mock_db():
    db = MockDatabaseSession()
    default_user = User(
        id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        email="test_user@smartwardrobe.app",
        password_hash="mock_hashed_pw",
        created_at=datetime.now(timezone.utc),
    )
    db.add(default_user)
    return db


@pytest.fixture
async def client(mock_db):
    async def override_get_db():
        yield mock_db

    async def override_get_current_user():
        return "11111111-1111-1111-1111-111111111111"

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_generate_recommendations_success(client, mock_db):
    """POST /api/recommendations/generate returns outfit recommendations with Hebrew stylist rationale."""
    user_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    items = [
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_id,
            name="White T-Shirt",
            category="tops",
            color_hex="#FFFFFF",
            season="summer",
            style_tags=["casual"],
            image_url="https://example.com/shirt.jpg",
            is_in_closet=True,
            embedding=[0.1] * 512,
        ),
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_id,
            name="Blue Denim Jeans",
            category="bottoms",
            color_hex="#1560BD",
            season="all_season",
            style_tags=["casual"],
            image_url="https://example.com/jeans.jpg",
            is_in_closet=True,
            embedding=[0.1] * 512,
        ),
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_id,
            name="White Sneakers",
            category="shoes",
            color_hex="#FFFFFF",
            season="all_season",
            style_tags=["casual"],
            image_url="https://example.com/sneakers.jpg",
            is_in_closet=True,
            embedding=[0.1] * 512,
        ),
    ]
    for item in items:
        mock_db.add(item)

    payload = {
        "prompt": "casual summer outfit",
        "top_k": 3,
        "require_outerwear": False,
    }
    response = await client.post("/api/recommendations/generate", json=payload)
    assert response.status_code == 200

    data = response.json()
    assert "outfits" in data
    assert "count" in data
    assert data["count"] >= 1
    assert len(data["outfits"]) >= 1

    first_outfit = data["outfits"][0]
    assert "items" in first_outfit
    assert "total_score" in first_outfit
    assert "edge_score" in first_outfit
    assert "relevance_score" in first_outfit
    assert "rationale" in first_outfit
    assert isinstance(first_outfit["rationale"], str)
    assert len(first_outfit["rationale"]) > 0
    assert first_outfit["template_type"] == "standard"
    assert len(first_outfit["items"]) == 3


@pytest.mark.asyncio
async def test_generate_recommendations_unauthorized(mock_db):
    """POST /api/recommendations/generate returns 401 when token is missing/invalid."""
    async def override_get_db():
        yield mock_db

    # Clear dependency overrides to test real auth failure
    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        response = await ac.post("/api/recommendations/generate", json={"top_k": 3})
        assert response.status_code == 401
    app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_generate_recommendations_insufficient_items(client, mock_db):
    """POST /api/recommendations/generate returns 400 Bad Request when available closet items < 2."""
    user_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    item = ClothingItem(
        id=uuid.uuid4(),
        user_id=user_id,
        name="Single Shirt",
        category="tops",
        color_hex="#FFFFFF",
        season="summer",
        style_tags=["casual"],
        image_url="https://example.com/shirt.jpg",
        is_in_closet=True,
        embedding=[0.1] * 512,
    )
    mock_db.add(item)

    response = await client.post("/api/recommendations/generate", json={"top_k": 3})
    assert response.status_code == 400

    data = response.json()
    assert "detail" in data
    assert "Not enough available items" in data["detail"]


@pytest.mark.asyncio
async def test_generate_recommendations_require_outerwear(client, mock_db):
    """POST /api/recommendations/generate with require_outerwear=True returns outfits containing outerwear."""
    user_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    items = [
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_id,
            name="T-Shirt",
            category="tops",
            color_hex="#FFFFFF",
            season="summer",
            style_tags=["casual"],
            image_url="https://example.com/shirt.jpg",
            is_in_closet=True,
            embedding=[0.1] * 512,
        ),
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_id,
            name="Jeans",
            category="bottoms",
            color_hex="#000000",
            season="all_season",
            style_tags=["casual"],
            image_url="https://example.com/jeans.jpg",
            is_in_closet=True,
            embedding=[0.1] * 512,
        ),
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_id,
            name="Sneakers",
            category="shoes",
            color_hex="#FFFFFF",
            season="all_season",
            style_tags=["casual"],
            image_url="https://example.com/sneakers.jpg",
            is_in_closet=True,
            embedding=[0.1] * 512,
        ),
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_id,
            name="Denim Jacket",
            category="outerwear",
            color_hex="#1560BD",
            season="fall",
            style_tags=["casual"],
            image_url="https://example.com/jacket.jpg",
            is_in_closet=True,
            embedding=[0.1] * 512,
        ),
    ]
    for item in items:
        mock_db.add(item)

    payload = {
        "require_outerwear": True,
        "top_k": 3,
    }
    response = await client.post("/api/recommendations/generate", json=payload)
    assert response.status_code == 200

    data = response.json()
    assert data["count"] == 1
    outfit = data["outfits"][0]
    categories = [it["category"] for it in outfit["items"]]
    assert "outerwear" in categories
    assert len(outfit["items"]) == 4
    assert "rationale" in outfit
    assert isinstance(outfit["rationale"], str)


@pytest.mark.asyncio
async def test_generate_outfit_rationale_fallback():
    """Unit test generate_outfit_rationale fallback logic."""
    items = [
        {"name": "חולצה לבנה", "category": "tops", "color_hex": "#FFFFFF"},
        {"name": "מכנסי ג'ינס", "category": "bottoms", "color_hex": "#1560BD"},
    ]
    # Call directly; if API fails or passes, return value must be a non-empty Hebrew string
    rationale = await generate_outfit_rationale(items, user_prompt="אירוע יומיומי")
    assert isinstance(rationale, str)
    assert len(rationale) > 0
