import uuid
from datetime import datetime, timezone
import pytest
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.database import get_db
from app.models import ClothingItem, User
from app.core.auth import get_current_user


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
    """In-memory simulated SQLAlchemy AsyncSession for isolated CRUD testing."""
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
                if key.startswith("id_"):
                    # Check for != condition in sql (e.g. ClothingItem.id != item_id)
                    if "clothing_items.id !=" in raw_sql:
                        results = [i for i in results if i.id != val]
                    else:
                        results = [i for i in results if i.id == val]
                elif key.startswith("rfid_tag_id"):
                    results = [i for i in results if i.rfid_tag_id == val]
                elif key.startswith("category"):
                    results = [i for i in results if i.category == val]
                elif key.startswith("season"):
                    results = [i for i in results if i.season == val]
                elif key.startswith("is_in_closet"):
                    results = [i for i in results if i.is_in_closet == val]
                elif key.startswith("status"):
                    results = [i for i in results if i.status == val]
                elif key.startswith("nfc_uid"):
                    results = [i for i in results if i.nfc_uid == val]
                elif key.startswith("user_id"):
                    results = [i for i in results if i.user_id == val or str(i.user_id) == str(val)]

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
        elif isinstance(entity, User) and entity.id in self.users:
            del self.users[entity.id]

    async def close(self):
        pass


@pytest.fixture
def mock_db():
    db = MockDatabaseSession()
    # Seed default user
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
    default_user_id = str(uuid.UUID("11111111-1111-1111-1111-111111111111"))

    async def override_get_db():
        yield mock_db

    async def override_get_current_user():
        return default_user_id

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()



# ============================================================================
# CRUD Integration Tests
# ============================================================================

@pytest.mark.asyncio
async def test_create_clothing_item_success(client, mock_db):
    """POST /api/clothes/ creates item with default user and returns 201."""
    payload = {
        "name": "Classic Leather Jacket",
        "category": "Outerwear",
        "color_hex": "#111827",
        "season": "Winter",
        "style_tags": ["Streetwear", "Biker"],
        "image_url": "https://example.com/leather_jacket.jpg",
        "is_in_closet": True,
        "rfid_tag_id": "RFID_JACKET_001",
    }
    response = await client.post("/api/clothes/", json=payload)
    assert response.status_code == 201

    data = response.json()
    assert data["name"] == "Classic Leather Jacket"
    assert data["category"] == "Outerwear"
    assert data["color_hex"] == "#111827"
    assert data["is_in_closet"] is True
    assert data["rfid_tag_id"] == "RFID_JACKET_001"
    assert "id" in data
    assert "created_at" in data
    assert data["user_id"] == "11111111-1111-1111-1111-111111111111"


@pytest.mark.asyncio
async def test_create_clothing_item_duplicate_rfid(client, mock_db):
    """POST /api/clothes/ with duplicate RFID tag returns 400 Bad Request."""
    item = ClothingItem(
        id=uuid.uuid4(),
        user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        name="Existing Item",
        category="Tops",
        color_hex="#FFFFFF",
        season="Summer",
        image_url="https://example.com/existing.jpg",
        is_in_closet=True,
        rfid_tag_id="RFID_DUPLICATE",
        created_at=datetime.now(timezone.utc),
    )
    mock_db.add(item)

    payload = {
        "name": "Another Item",
        "category": "Tops",
        "color_hex": "#000000",
        "season": "Summer",
        "image_url": "https://example.com/another.jpg",
        "is_in_closet": True,
        "rfid_tag_id": "RFID_DUPLICATE",
    }
    response = await client.post("/api/clothes/", json=payload)
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_clothing_items_list(client, mock_db):
    """GET /api/clothes/ returns list of clothing items."""
    item1 = ClothingItem(
        id=uuid.uuid4(),
        user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        name="Silk Blouse",
        category="Tops",
        color_hex="#FFFFFF",
        season="Spring",
        image_url="https://example.com/blouse.jpg",
        is_in_closet=True,
        created_at=datetime.now(timezone.utc),
    )
    item2 = ClothingItem(
        id=uuid.uuid4(),
        user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        name="Wool Trousers",
        category="Bottoms",
        color_hex="#6B7280",
        season="Winter",
        image_url="https://example.com/trousers.jpg",
        is_in_closet=False,
        created_at=datetime.now(timezone.utc),
    )
    mock_db.add(item1)
    mock_db.add(item2)

    response = await client.get("/api/clothes/")
    assert response.status_code == 200
    items = response.json()
    assert len(items) == 2


@pytest.mark.asyncio
async def test_get_clothing_items_filter_category(client, mock_db):
    """GET /api/clothes/?category=Tops filters items by category."""
    item1 = ClothingItem(
        id=uuid.uuid4(),
        user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        name="Silk Blouse",
        category="Tops",
        color_hex="#FFFFFF",
        season="Spring",
        image_url="https://example.com/blouse.jpg",
        is_in_closet=True,
        created_at=datetime.now(timezone.utc),
    )
    item2 = ClothingItem(
        id=uuid.uuid4(),
        user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        name="Wool Trousers",
        category="Bottoms",
        color_hex="#6B7280",
        season="Winter",
        image_url="https://example.com/trousers.jpg",
        is_in_closet=False,
        created_at=datetime.now(timezone.utc),
    )
    mock_db.add(item1)
    mock_db.add(item2)

    response = await client.get("/api/clothes/?category=Tops")
    assert response.status_code == 200
    items = response.json()
    assert len(items) == 1
    assert items[0]["name"] == "Silk Blouse"


@pytest.mark.asyncio
async def test_get_clothing_item_by_id_success(client, mock_db):
    """GET /api/clothes/{item_id} returns item details for existing ID."""
    item_id = uuid.uuid4()
    item = ClothingItem(
        id=item_id,
        user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        name="Summer Dress",
        category="Dresses",
        color_hex="#EF4444",
        season="Summer",
        image_url="https://example.com/dress.jpg",
        is_in_closet=True,
        created_at=datetime.now(timezone.utc),
    )
    mock_db.add(item)

    response = await client.get(f"/api/clothes/{item_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == str(item_id)
    assert data["name"] == "Summer Dress"


@pytest.mark.asyncio
async def test_get_clothing_item_by_id_not_found(client, mock_db):
    """GET /api/clothes/{non_existent_id} returns 404."""
    non_existent = uuid.uuid4()
    response = await client.get(f"/api/clothes/{non_existent}")
    assert response.status_code == 404
    assert "Item not found" in response.json()["detail"]


@pytest.mark.asyncio
async def test_update_clothing_item_success(client, mock_db):
    """PUT /api/clothes/{item_id} partially updates fields and returns updated item."""
    item_id = uuid.uuid4()
    item = ClothingItem(
        id=item_id,
        user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        name="Casual Hoodie",
        category="Outerwear",
        color_hex="#6B7280",
        season="Fall",
        image_url="https://example.com/hoodie.jpg",
        is_in_closet=True,
        created_at=datetime.now(timezone.utc),
    )
    mock_db.add(item)

    # Toggle closet status to False (Laundry) and rename
    payload = {
        "name": "Cozy Casual Hoodie",
        "is_in_closet": False,
    }
    response = await client.put(f"/api/clothes/{item_id}", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Cozy Casual Hoodie"
    assert data["is_in_closet"] is False
    assert data["category"] == "Outerwear"  # Unchanged


@pytest.mark.asyncio
async def test_update_clothing_item_not_found(client, mock_db):
    """PUT /api/clothes/{non_existent_id} returns 404."""
    non_existent = uuid.uuid4()
    payload = {"name": "Does not exist"}
    response = await client.put(f"/api/clothes/{non_existent}", json=payload)
    assert response.status_code == 404
    assert "Item not found" in response.json()["detail"]


@pytest.mark.asyncio
async def test_delete_clothing_item_success(client, mock_db):
    """DELETE /api/clothes/{item_id} removes item and returns success confirmation."""
    item_id = uuid.uuid4()
    item = ClothingItem(
        id=item_id,
        user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        name="Old Shoes",
        category="Shoes",
        color_hex="#000000",
        season="All-Season",
        image_url="https://example.com/shoes.jpg",
        is_in_closet=True,
        created_at=datetime.now(timezone.utc),
    )
    mock_db.add(item)
    assert item_id in mock_db.clothing_items

    response = await client.delete(f"/api/clothes/{item_id}")
    assert response.status_code == 200
    assert response.json()["detail"] == "Item deleted successfully"
    assert item_id not in mock_db.clothing_items


@pytest.mark.asyncio
async def test_delete_clothing_item_not_found(client, mock_db):
    """DELETE /api/clothes/{non_existent_id} returns 404."""
    non_existent = uuid.uuid4()
    response = await client.delete(f"/api/clothes/{non_existent}")
    assert response.status_code == 404
    assert "Item not found" in response.json()["detail"]
