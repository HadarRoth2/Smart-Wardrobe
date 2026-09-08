import pytest
from datetime import datetime, timezone
import uuid
from uuid import UUID
from pydantic import ValidationError

from app.schemas import (
    ClothingItemCreate,
    ClothingItemUpdate,
    ClothingItemResponse,
    UserCreate,
    UserResponse,
)


def test_clothing_item_create_valid():
    """Verify valid creation of ClothingItemCreate schema."""
    item = ClothingItemCreate(
        name="Linen Summer Shirt",
        category="Tops",
        color_hex="#FFFFFF",
        season="Summer",
        style_tags=["Casual", "Minimalist"],
        image_url="https://example.com/images/shirt.jpg",
        is_in_closet=True,
        rfid_tag_id="RFID_12345",
        embedding=[0.1] * 512,
    )
    assert item.name == "Linen Summer Shirt"
    assert item.category == "Tops"
    assert item.color_hex == "#FFFFFF"
    assert len(item.style_tags) == 2
    assert len(item.embedding) == 512


def test_clothing_item_create_invalid_embedding_dim():
    """Verify that an embedding with dimensions != 512 raises ValidationError."""
    with pytest.raises(ValidationError) as exc_info:
        ClothingItemCreate(
            name="Invalid Shirt",
            category="Tops",
            color_hex="#000000",
            season="Summer",
            image_url="https://example.com/images/shirt.jpg",
            embedding=[0.1] * 128,  # Only 128 dims instead of 512
        )
    assert "Embedding vector must have exactly 512 dimensions" in str(exc_info.value)


def test_clothing_item_update_partial():
    """Verify partial updates allow omitting fields."""
    update = ClothingItemUpdate(
        name="Updated Jacket",
        is_in_closet=False,
    )
    dumped = update.model_dump(exclude_unset=True)
    assert dumped == {"name": "Updated Jacket", "is_in_closet": False}
    assert "category" not in dumped


def test_clothing_item_response_vector_parsing():
    """Verify parse_vector_embedding handles lists, tuples, and None."""
    item_id = uuid.uuid4()
    user_id = uuid.uuid4()
    now = datetime.now(timezone.utc)

    # From standard list
    res = ClothingItemResponse(
        id=item_id,
        user_id=user_id,
        name="Denim Jeans",
        category="Bottoms",
        color_hex="#2563EB",
        season="All-Season",
        image_url="https://example.com/jeans.png",
        is_in_closet=True,
        created_at=now,
        embedding=[0.5] * 512,
    )
    assert res.embedding == [0.5] * 512

    # None embedding
    res_none = ClothingItemResponse(
        id=item_id,
        user_id=user_id,
        name="Denim Jeans",
        category="Bottoms",
        color_hex="#2563EB",
        season="All-Season",
        image_url="https://example.com/jeans.png",
        is_in_closet=True,
        created_at=now,
        embedding=None,
    )
    assert res_none.embedding is None


def test_clothing_item_with_nfc_and_status():
    """Verify nfc_uid and status fields in ClothingItemCreate, Update, and Response."""
    from app.schemas import ClothingStatus

    # Test ClothingItemCreate with NFC UID
    item = ClothingItemCreate(
        name="Smart Blazer",
        category="Outerwear",
        color_hex="#000000",
        season="Winter",
        image_url="https://example.com/blazer.png",
        nfc_uid="04:72:7D:75:D5:2A:81",
        status=ClothingStatus.IN_WARDROBE.value,
    )
    assert item.nfc_uid == "04:72:7D:75:D5:2A:81"
    assert item.status == "in_wardrobe"
    assert item.is_in_closet is True

    # Test ClothingItemUpdate with status and NFC UID
    update = ClothingItemUpdate(
        status=ClothingStatus.IN_LAUNDRY.value,
        nfc_uid="04:AA:BB:CC:DD:EE:FF",
    )
    dumped = update.model_dump(exclude_unset=True)
    assert dumped["status"] == "in_laundry"
    assert dumped["nfc_uid"] == "04:AA:BB:CC:DD:EE:FF"

    # Test ClothingItemResponse with NFC UID and status
    res = ClothingItemResponse(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        name="Smart Blazer",
        category="Outerwear",
        color_hex="#000000",
        season="Winter",
        image_url="https://example.com/blazer.png",
        is_in_closet=False,
        status="in_laundry",
        nfc_uid="04:72:7D:75:D5:2A:81",
        created_at=datetime.now(timezone.utc),
    )
    assert res.nfc_uid == "04:72:7D:75:D5:2A:81"
    assert res.status == "in_laundry"

