from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models import ClothingItem, User
from app.schemas import (
    ClothingItemCreate,
    ClothingItemUpdate,
    ClothingItemResponse,
    ClothingItemListResponse,
)
from sqlalchemy.orm import defer
from app.services.storage_service import delete_clothing_image

router = APIRouter(prefix="/clothes", tags=["Clothing CRUD"])


@router.post(
    "/",
    response_model=ClothingItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new clothing item",
    description="Creates a new clothing item in the wardrobe. If user_id is omitted, associates with the default user.",
)
async def create_clothing_item(
    item_in: ClothingItemCreate,
    user_id: Optional[UUID] = Query(
        default=None,
        description="Optional owner User UUID. If omitted, uses the first user or creates a default user.",
    ),
    db: AsyncSession = Depends(get_db),
):
    """
    Create a new clothing item in the database.
    """
    # 1. Resolve owner user
    if user_id is not None:
        user_res = await db.execute(select(User).where(User.id == user_id))
        user = user_res.scalars().first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User with id '{user_id}' not found.",
            )
        resolved_user_id = user.id
    else:
        user_res = await db.execute(select(User).limit(1))
        user = user_res.scalars().first()
        if not user:
            # Create a fallback default user if DB has no users yet
            user = User(
                email="default_user@smartwardrobe.app",
                password_hash="mock_hash_fallback",
            )
            db.add(user)
            await db.flush()
            await db.refresh(user)
        resolved_user_id = user.id

    # 2. Check for unique RFID conflict if rfid_tag_id is provided
    if item_in.rfid_tag_id:
        existing_rfid_res = await db.execute(
            select(ClothingItem).where(ClothingItem.rfid_tag_id == item_in.rfid_tag_id)
        )
        if existing_rfid_res.scalars().first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"A clothing item with RFID tag '{item_in.rfid_tag_id}' already exists.",
            )

    # 3. Create clothing item record
    item_data = item_in.model_dump()
    new_item = ClothingItem(
        user_id=resolved_user_id,
        **item_data,
    )
    db.add(new_item)
    await db.commit()
    return new_item


@router.get(
    "/",
    response_model=List[ClothingItemListResponse],
    summary="List clothing items",
    description="Retrieve all clothing items with optional filtering by category, season, closet status, or user ID.",
)
async def get_clothing_items(
    category: Optional[str] = Query(default=None, description="Filter by clothing category"),
    season: Optional[str] = Query(default=None, description="Filter by season"),
    is_in_closet: Optional[bool] = Query(default=None, description="Filter by closet presence"),
    user_id: Optional[UUID] = Query(default=None, description="Filter by owner User UUID"),
    db: AsyncSession = Depends(get_db),
):
    """
    Retrieve clothing items with optional filters.
    """
    stmt = select(ClothingItem).options(defer(ClothingItem.embedding)).order_by(ClothingItem.created_at.desc())

    if category is not None:
        stmt = stmt.where(ClothingItem.category == category)
    if season is not None:
        stmt = stmt.where(ClothingItem.season == season)
    if is_in_closet is not None:
        stmt = stmt.where(ClothingItem.is_in_closet == is_in_closet)
    if user_id is not None:
        stmt = stmt.where(ClothingItem.user_id == user_id)

    result = await db.execute(stmt)
    items = result.scalars().all()
    return items


@router.get(
    "/{item_id}",
    response_model=ClothingItemResponse,
    summary="Get clothing item by ID",
    description="Retrieve full details of a specific clothing item by UUID.",
)
async def get_clothing_item(
    item_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """
    Fetch a single clothing item by ID.
    """
    stmt = select(ClothingItem).where(ClothingItem.id == item_id)
    result = await db.execute(stmt)
    item = result.scalars().first()

    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found",
        )

    return item


@router.put(
    "/{item_id}",
    response_model=ClothingItemResponse,
    summary="Update clothing item",
    description="Update fields of an existing clothing item. Only provided fields are updated.",
)
async def update_clothing_item(
    item_id: UUID,
    item_update: ClothingItemUpdate,
    db: AsyncSession = Depends(get_db),
):
    """
    Partially or fully update an existing clothing item.
    """
    stmt = select(ClothingItem).where(ClothingItem.id == item_id)
    result = await db.execute(stmt)
    item = result.scalars().first()

    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found",
        )

    update_data = item_update.model_dump(exclude_unset=True)

    # Check RFID uniqueness if rfid_tag_id is being updated
    if "rfid_tag_id" in update_data and update_data["rfid_tag_id"] is not None:
        existing_rfid_res = await db.execute(
            select(ClothingItem).where(
                ClothingItem.rfid_tag_id == update_data["rfid_tag_id"],
                ClothingItem.id != item_id,
            )
        )
        if existing_rfid_res.scalars().first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"A clothing item with RFID tag '{update_data['rfid_tag_id']}' already exists.",
            )

    for field, value in update_data.items():
        setattr(item, field, value)

    await db.commit()
    await db.refresh(item)

    return item


@router.delete(
    "/{item_id}",
    summary="Delete clothing item",
    description="Delete an existing clothing item from the database.",
)
async def delete_clothing_item(
    item_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """
    Delete a clothing item by UUID.
    """
    stmt = select(ClothingItem).where(ClothingItem.id == item_id)
    result = await db.execute(stmt)
    item = result.scalars().first()

    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found",
        )

    # Delete the cloud storage image first
    delete_clothing_image(item.image_url)

    # Delete the database record
    await db.delete(item)
    await db.commit()

    return {"detail": "Item deleted successfully"}
