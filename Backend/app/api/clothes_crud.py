from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.models import ClothingItem, User, WearLog, InteractionHistory
from app.schemas import (
    ClothingItemCreate,
    ClothingItemUpdate,
    ClothingItemResponse,
    ClothingItemListResponse,
    PairNfcRequest,
    UpdateStatusRequest,
)
from sqlalchemy.orm import defer
from app.services.storage_service import delete_clothing_image
from app.core.auth import get_current_user

router = APIRouter(prefix="/clothes", tags=["Clothing CRUD"])



# =====================================================================
# DATABASE CRUD LAYER HELPER METHODS
# =====================================================================

async def get_user_clothes(
    db: AsyncSession,
    user_id: UUID,
    category: Optional[str] = None,
    season: Optional[str] = None,
    is_in_closet: Optional[bool] = None,
    status_filter: Optional[str] = None,
    nfc_uid: Optional[str] = None,
) -> List[ClothingItem]:
    """
    Query clothing_items filtered strictly by owner user_id.
    """
    stmt = select(ClothingItem).options(defer(ClothingItem.embedding)).where(ClothingItem.user_id == user_id).order_by(ClothingItem.created_at.desc())

    if category is not None:
        stmt = stmt.where(ClothingItem.category == category)
    if season is not None:
        stmt = stmt.where(ClothingItem.season == season)
    if is_in_closet is not None:
        stmt = stmt.where(ClothingItem.is_in_closet == is_in_closet)
    if status_filter is not None:
        stmt = stmt.where(ClothingItem.status == status_filter)
    if nfc_uid is not None:
        stmt = stmt.where(ClothingItem.nfc_uid == nfc_uid)

    result = await db.execute(stmt)
    return list(result.scalars().all())


async def get_available_user_clothing(
    db: AsyncSession,
    user_id: UUID,
    category: Optional[str] = None,
) -> List[ClothingItem]:
    """
    Fetch clothing items belonging to the user that are currently in the closet
    and have a valid visual embedding vector. Optionally filters by category.
    """
    stmt = select(ClothingItem).where(
        ClothingItem.user_id == user_id,
        ClothingItem.is_in_closet == True,
        ClothingItem.embedding.isnot(None),
    )

    if category is not None:
        stmt = stmt.where(ClothingItem.category == category)

    result = await db.execute(stmt)
    return list(result.scalars().all())


async def create_clothing_item(
    db: AsyncSession,
    item_in: ClothingItemCreate,
    user_id: UUID,
) -> ClothingItem:
    """
    Insert a new clothing item, automatically syncing the user row if absent.
    """
    # Automatically sync/insert user from Supabase Auth to public database if they don't exist
    user_res = await db.execute(select(User).where(User.id == user_id))
    user = user_res.scalars().first()
    if not user:
        user = User(
            id=user_id,
            email=f"user_{user_id}@smartwardrobe.app",
            password_hash="supabase_authenticated",
        )
        db.add(user)
        await db.flush()

    # Check for unique RFID conflict if rfid_tag_id is provided
    if item_in.rfid_tag_id:
        existing_rfid_res = await db.execute(
            select(ClothingItem).where(ClothingItem.rfid_tag_id == item_in.rfid_tag_id)
        )
        if existing_rfid_res.scalars().first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"A clothing item with RFID tag '{item_in.rfid_tag_id}' already exists.",
            )

    # Check for unique NFC UID conflict if nfc_uid is provided
    if item_in.nfc_uid:
        existing_nfc_res = await db.execute(
            select(ClothingItem).where(ClothingItem.nfc_uid == item_in.nfc_uid)
        )
        if existing_nfc_res.scalars().first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"A clothing item with NFC UID '{item_in.nfc_uid}' already exists.",
            )

    # Synchronize status and is_in_closet
    item_data = item_in.model_dump()
    if "status" in item_data and item_data["status"] is not None:
        item_data["is_in_closet"] = (item_data["status"] == "in_wardrobe")
    elif "is_in_closet" in item_data:
        item_data["status"] = "in_wardrobe" if item_data["is_in_closet"] else "in_laundry"

    # Create clothing item record
    new_item = ClothingItem(
        user_id=user_id,
        **item_data,
    )
    db.add(new_item)
    await db.commit()
    return new_item


async def get_clothing_item_by_id(
    db: AsyncSession,
    item_id: UUID,
    user_id: UUID,
) -> Optional[ClothingItem]:
    """
    Fetch a specific clothing item ensuring it belongs to the authenticated user.
    """
    stmt = select(ClothingItem).where(ClothingItem.id == item_id, ClothingItem.user_id == user_id)
    result = await db.execute(stmt)
    return result.scalars().first()


async def update_clothing_item(
    db: AsyncSession,
    item_id: UUID,
    user_id: UUID,
    item_update: ClothingItemUpdate,
) -> Optional[ClothingItem]:
    """
    Update clothing item fields only if the user owns it.
    """
    item = await get_clothing_item_by_id(db, item_id, user_id)
    if not item:
        return None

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

    # Check NFC UID uniqueness if nfc_uid is being updated
    if "nfc_uid" in update_data and update_data["nfc_uid"] is not None:
        existing_nfc_res = await db.execute(
            select(ClothingItem).where(
                ClothingItem.nfc_uid == update_data["nfc_uid"],
                ClothingItem.id != item_id,
            )
        )
        if existing_nfc_res.scalars().first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"A clothing item with NFC UID '{update_data['nfc_uid']}' already exists.",
            )

    # Synchronize status and is_in_closet on update
    if "status" in update_data and update_data["status"] is not None:
        update_data["is_in_closet"] = (update_data["status"] == "in_wardrobe")
    elif "is_in_closet" in update_data and "status" not in update_data:
        update_data["status"] = "in_wardrobe" if update_data["is_in_closet"] else "in_laundry"

    for field, value in update_data.items():
        setattr(item, field, value)

    await db.commit()
    await db.refresh(item)
    return item


async def delete_clothing_item(
    db: AsyncSession,
    item_id: UUID,
    user_id: UUID,
) -> bool:
    """
    Delete the clothing item only if owned by the user.
    """
    item = await get_clothing_item_by_id(db, item_id, user_id)
    if not item:
        return False

    # Delete the cloud storage image first
    delete_clothing_image(item.image_url)

    # Delete the database record
    await db.delete(item)
    await db.commit()
    return True


# =====================================================================
# API ENDPOINTS LAYER
# =====================================================================

@router.post(
    "/",
    response_model=ClothingItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new clothing item",
    description="Creates a new clothing item in the wardrobe. Locked to the authenticated user.",
)
async def create_item_endpoint(
    item_in: ClothingItemCreate,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    owner_id = UUID(user_id)
    return await create_clothing_item(db=db, item_in=item_in, user_id=owner_id)


@router.get(
    "/",
    response_model=List[ClothingItemListResponse],
    summary="List clothing items",
    description="Retrieve all clothing items belonging to the authenticated user.",
)
async def get_items_endpoint(
    category: Optional[str] = Query(default=None, description="Filter by clothing category"),
    season: Optional[str] = Query(default=None, description="Filter by season"),
    is_in_closet: Optional[bool] = Query(default=None, description="Filter by closet presence"),
    status: Optional[str] = Query(default=None, description="Filter by clothing status (in_wardrobe, in_laundry, etc.)"),
    nfc_uid: Optional[str] = Query(default=None, description="Filter by NFC tag UID"),
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    owner_id = UUID(user_id)
    return await get_user_clothes(
        db=db,
        user_id=owner_id,
        category=category,
        season=season,
        is_in_closet=is_in_closet,
        status_filter=status,
        nfc_uid=nfc_uid,
    )


@router.get(
    "/{item_id}",
    response_model=ClothingItemResponse,
    summary="Get clothing item by ID",
    description="Retrieve full details of a specific clothing item by UUID if owned by the user.",
)
async def get_item_endpoint(
    item_id: UUID,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    owner_id = UUID(user_id)
    item = await get_clothing_item_by_id(db=db, item_id=item_id, user_id=owner_id)
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or unauthorized access",
        )
    return item


@router.put(
    "/{item_id}",
    response_model=ClothingItemResponse,
    summary="Update clothing item",
    description="Update fields of an existing clothing item owned by the user.",
)
async def update_item_endpoint(
    item_id: UUID,
    item_update: ClothingItemUpdate,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    owner_id = UUID(user_id)
    item = await update_clothing_item(
        db=db,
        item_id=item_id,
        user_id=owner_id,
        item_update=item_update,
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or unauthorized access",
        )
    return item


@router.delete(
    "/{item_id}",
    summary="Delete clothing item",
    description="Delete an existing clothing item owned by the user.",
)
async def delete_item_endpoint(
    item_id: UUID,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    owner_id = UUID(user_id)
    success = await delete_clothing_item(db=db, item_id=item_id, user_id=owner_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or unauthorized access",
        )
    return {"detail": "Item deleted successfully"}


# =====================================================================
# NFC PAIRING & STATUS OVERRIDE
# =====================================================================

async def pair_nfc_to_clothing_item(
    db: AsyncSession,
    item_id: UUID,
    user_id: UUID,
    nfc_uid: str,
) -> ClothingItem:
    """
    Pairs an NFC tag UID with a specific clothing item.
    """
    normalized_uid = nfc_uid.strip().upper()

    # 1. Fetch item by item_id and user_id
    item = await get_clothing_item_by_id(db, item_id, user_id)
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or unauthorized access",
        )

    # 2. Check if normalized_uid is already paired with another item
    existing_item_res = await db.execute(
        select(ClothingItem).where(
            func.upper(ClothingItem.nfc_uid) == normalized_uid,
            ClothingItem.id != item_id,
        )
    )
    if existing_item_res.scalars().first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="NFC UID is already paired with another item.",
        )

    item.nfc_uid = normalized_uid
    await db.commit()
    await db.refresh(item)
    return item


async def override_clothing_status(
    db: AsyncSession,
    item_id: UUID,
    user_id: UUID,
    new_status: str,
    log_wear: bool = False,
) -> ClothingItem:
    """
    Manually overrides the status of a clothing item, synchronizing is_in_closet
    and optionally recording a wear event if moved to laundry.
    """
    item = await get_clothing_item_by_id(db, item_id, user_id)
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or unauthorized access",
        )

    # Update status and backward compatible is_in_closet
    item.status = new_status
    item.is_in_closet = (new_status == "in_wardrobe")

    # If transitioning to in_laundry and log_wear is requested, log wear event
    if new_status == "in_laundry" and log_wear:
        now_utc = datetime.now(timezone.utc)
        wear_log = WearLog(
            user_id=user_id,
            clothing_item_id=item.id,
            worn_at=now_utc,
        )
        db.add(wear_log)

        interaction = InteractionHistory(
            user_id=user_id,
            clothing_item_id=item.id,
            interaction_type="wear",
            item_embedding=item.embedding,
        )
        db.add(interaction)

    await db.commit()
    await db.refresh(item)
    return item


@router.post(
    "/{item_id}/pair-nfc",
    response_model=ClothingItemResponse,
    status_code=status.HTTP_200_OK,
    summary="Pair NFC tag UID with clothing item",
    description="Pairs an NTAG215 UID with a clothing item. Rejects if UID is already in use by another item.",
)
async def pair_nfc_endpoint(
    item_id: UUID,
    pair_in: PairNfcRequest,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    owner_id = UUID(user_id)
    updated_item = await pair_nfc_to_clothing_item(
        db=db,
        item_id=item_id,
        user_id=owner_id,
        nfc_uid=pair_in.nfc_uid,
    )
    # Clear the consumed tag from the unpaired scan cache
    try:
        from app.routers.hardware import clear_unpaired_tag
        clear_unpaired_tag(pair_in.nfc_uid)
    except Exception:
        pass
    return updated_item


@router.patch(
    "/{item_id}/status",
    response_model=ClothingItemResponse,
    status_code=status.HTTP_200_OK,
    summary="Manually update clothing status",
    description="Overrides garment status ('in_wardrobe', 'in_laundry', etc.) with optional wear event logging.",
)
async def update_status_endpoint(
    item_id: UUID,
    status_in: UpdateStatusRequest,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    owner_id = UUID(user_id)
    return await override_clothing_status(
        db=db,
        item_id=item_id,
        user_id=owner_id,
        new_status=status_in.status,
        log_wear=status_in.log_wear,
    )


# =====================================================================
# /clothing ROUTE ALIAS
# =====================================================================
clothing_router = APIRouter(prefix="/clothing", tags=["Clothing CRUD"])
clothing_router.add_api_route("/", create_item_endpoint, methods=["POST"], response_model=ClothingItemResponse, status_code=status.HTTP_201_CREATED)
clothing_router.add_api_route("/", get_items_endpoint, methods=["GET"], response_model=List[ClothingItemListResponse])
clothing_router.add_api_route("/{item_id}", get_item_endpoint, methods=["GET"], response_model=ClothingItemResponse)
clothing_router.add_api_route("/{item_id}", update_item_endpoint, methods=["PUT"], response_model=ClothingItemResponse)
clothing_router.add_api_route("/{item_id}", delete_item_endpoint, methods=["DELETE"])
clothing_router.add_api_route("/{item_id}/pair-nfc", pair_nfc_endpoint, methods=["POST"], response_model=ClothingItemResponse)
clothing_router.add_api_route("/{item_id}/status", update_status_endpoint, methods=["PATCH"], response_model=ClothingItemResponse)


