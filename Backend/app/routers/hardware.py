from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.models import ClothingItem, WearLog, InteractionHistory
from app.schemas.hardware import HardwareScanRequest, HardwareScanResponse
from app.core.auth import verify_hardware_api_key

router = APIRouter(prefix="/hardware", tags=["Hardware Ingestion"])


@router.post(
    "/scan",
    response_model=HardwareScanResponse,
    status_code=status.HTTP_200_OK,
    summary="Process NFC hardware tag scan",
    description="Authenticates ESP32 hardware via API key and toggles garment location status (wardrobe <-> laundry) with automatic wear logging.",
)
async def handle_hardware_scan(
    scan_in: HardwareScanRequest,
    api_key: str = Depends(verify_hardware_api_key),
    db: AsyncSession = Depends(get_db),
):
    normalized_uid = scan_in.nfc_uid.strip().upper()

    # Query for the item with matching NFC UID (case-insensitive)
    stmt = select(ClothingItem).where(func.upper(ClothingItem.nfc_uid) == normalized_uid)
    result = await db.execute(stmt)
    item: Optional[ClothingItem] = result.scalars().first()

    # Graceful fallback for unregistered hardware tags
    if not item:
        return HardwareScanResponse(
            status="unregistered_tag",
            message=f"No clothing item associated with NFC UID '{scan_in.nfc_uid}'",
            nfc_uid=scan_in.nfc_uid,
            wear_logged=False,
        )

    previous_status = item.status or ("in_wardrobe" if item.is_in_closet else "in_laundry")
    now_utc = datetime.now(timezone.utc)

    # State machine transition
    if previous_status != "in_laundry" and item.is_in_closet:
        # Case A: Item is in wardrobe -> Transition to laundry & log wear
        new_status = "in_laundry"
        item.status = new_status
        item.is_in_closet = False

        # Record wear log for frequency and recency penalty tracking
        wear_log = WearLog(
            user_id=item.user_id,
            clothing_item_id=item.id,
            worn_at=now_utc,
        )
        db.add(wear_log)

        # Record interaction history for adaptive taste profiles
        interaction = InteractionHistory(
            user_id=item.user_id,
            clothing_item_id=item.id,
            interaction_type="wear",
            item_embedding=item.embedding,
        )
        db.add(interaction)

        wear_logged = True
        message = f"'{item.name}' moved to laundry and wear event logged."
    else:
        # Case B: Item is in laundry -> Returned clean to wardrobe (no wear event logged)
        new_status = "in_wardrobe"
        item.status = new_status
        item.is_in_closet = True
        wear_logged = False
        message = f"'{item.name}' returned to wardrobe."

    await db.commit()
    await db.refresh(item)

    return HardwareScanResponse(
        status="success",
        message=message,
        item_id=item.id,
        item_name=item.name,
        nfc_uid=scan_in.nfc_uid,
        previous_status=previous_status,
        new_status=new_status,
        wear_logged=wear_logged,
    )
