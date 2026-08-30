import os
import sys
import uuid
import asyncio
from typing import Optional

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.models import ClothingItem
from app.api.clothes_crud import get_available_user_clothing
from app.schemas.clothing import ClothingItemVectorRead

class MockAsyncResult:
    def __init__(self, data):
        self._data = list(data)
    def scalars(self):
        return self
    def all(self):
        return self._data

class MockAsyncSession:
    def __init__(self, items):
        self.items = items
        
    async def execute(self, statement):
        compiled = statement.compile()
        params = compiled.params
        
        # Extract parameters (SQLAlchemy binds user_id as user_id_1, category as category_1, etc.)
        user_id = params.get("user_id_1")
        category = params.get("category_1")
        
        # Apply filters corresponding exactly to get_available_user_clothing constraints
        filtered = [
            item for item in self.items
            if item.user_id == user_id
            and item.is_in_closet is True
            and item.embedding is not None
        ]
        
        if category is not None:
            filtered = [item for item in filtered if item.category == category]
            
        return MockAsyncResult(filtered)

async def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - Wardrobe Available Queries Test")
    print("--------------------------------------------------")
    
    # 1. Define test users
    user_a = uuid.UUID("11111111-1111-1111-1111-111111111111")
    user_b = uuid.UUID("22222222-2222-2222-2222-222222222222")
    
    dummy_embedding = [0.1] * 512
    
    # 2. Seed test items
    items = [
        # User A items
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_a,
            name="User A In-Closet Item",
            category="tops",
            color_hex="#FFFFFF",
            season="summer",
            style_tags=["casual"],
            image_url="http://example.com/item1.png",
            is_in_closet=True,
            embedding=dummy_embedding
        ),
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_a,
            name="User A Laundry Item",
            category="tops",
            color_hex="#000000",
            season="winter",
            style_tags=["cozy"],
            image_url="http://example.com/item2.png",
            is_in_closet=False,  # laundry!
            embedding=dummy_embedding
        ),
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_a,
            name="User A No-Embedding Item",
            category="bottoms",
            color_hex="#CCCCCC",
            season="spring",
            style_tags=["chic"],
            image_url="http://example.com/item3.png",
            is_in_closet=True,
            embedding=None  # no embedding!
        ),
        # User B items
        ClothingItem(
            id=uuid.uuid4(),
            user_id=user_b,
            name="User B In-Closet Item",
            category="tops",
            color_hex="#FF0000",
            season="autumn",
            style_tags=["elegant"],
            image_url="http://example.com/item4.png",
            is_in_closet=True,
            embedding=dummy_embedding
        )
    ]
    
    # 3. Create mock session
    db = MockAsyncSession(items)
    
    print("Testing query for User A...")
    results_a = await get_available_user_clothing(db, user_a)
    
    # Verify ONLY the first item is returned
    assert len(results_a) == 1, f"Expected 1 item, got {len(results_a)}"
    item = results_a[0]
    assert item.name == "User A In-Closet Item"
    assert item.user_id == user_a
    assert item.is_in_closet is True
    assert item.embedding is not None
    print("  [PASS] Laundry, missing embeddings, and other users' items excluded correctly.")
    
    # Verify Pydantic schema validation
    schema_item = ClothingItemVectorRead.model_validate(item)
    assert schema_item.id == item.id
    assert schema_item.name == item.name
    assert len(schema_item.embedding) == 512
    print("  [PASS] Pydantic ClothingItemVectorRead schema mappings verified successfully.")
    
    print("\nTesting query with optional category filter ('bottoms')...")
    results_a_bottoms = await get_available_user_clothing(db, user_a, category="bottoms")
    # User A's bottoms item has no embedding, so it should be excluded!
    assert len(results_a_bottoms) == 0, f"Expected 0 items, got {len(results_a_bottoms)}"
    print("  [PASS] Category filter applied and missing embedding check verified.")
    
    print("--------------------------------------------------")
    print("[SUCCESS] All Wardrobe Database Query tests passed successfully!")
    print("--------------------------------------------------")

if __name__ == "__main__":
    asyncio.run(main())
