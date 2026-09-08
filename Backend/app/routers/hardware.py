from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.models import ClothingItem, WearLog, InteractionHistory
from app.schemas.hardware import HardwareScanRequest, HardwareScanResponse, LatestUnpairedTagResponse
from app.core.auth import verify_hardware_api_key

router = APIRouter(prefix="/hardware", tags=["Hardware Ingestion"])

# In-memory store for the most recently scanned unregistered tag
_latest_unpaired_scan = {
    "nfc_uid": None,
    "timestamp": None,
}

def set_latest_unpaired_tag(uid: str):
    """
    Registers the latest scanned unpaired NFC UID with a UTC timestamp.
    """
    global _latest_unpaired_scan
    _latest_unpaired_scan = {
        "nfc_uid": uid.strip().upper(),
        "timestamp": datetime.now(timezone.utc),
    }

def get_latest_unpaired_tag(ttl_seconds: float = 60.0) -> tuple[Optional[str], Optional[float], Optional[datetime]]:
    """
    Retrieves the latest unpaired tag if scanned within the TTL window.
    """
    global _latest_unpaired_scan
    uid = _latest_unpaired_scan.get("nfc_uid")
    ts = _latest_unpaired_scan.get("timestamp")
    if not uid or not ts:
        return None, None, None
    elapsed = (datetime.now(timezone.utc) - ts).total_seconds()
    if elapsed > ttl_seconds:
        _latest_unpaired_scan = {"nfc_uid": None, "timestamp": None}
        return None, None, None
    return uid, elapsed, ts

def clear_unpaired_tag(uid: Optional[str] = None):
    """
    Clears the latest unpaired scan state (e.g. once successfully paired).
    """
    global _latest_unpaired_scan
    if uid is None or (_latest_unpaired_scan.get("nfc_uid") and _latest_unpaired_scan["nfc_uid"] == uid.strip().upper()):
        _latest_unpaired_scan = {"nfc_uid": None, "timestamp": None}


@router.get(
    "/latest-unpaired",
    response_model=LatestUnpairedTagResponse,
    status_code=status.HTTP_200_OK,
    summary="Get latest scanned unregistered NFC tag",
    description="Returns the most recent unregistered tag scanned at the wardrobe station within the last 60 seconds.",
)
async def get_latest_unpaired_endpoint():
    uid, seconds_ago, ts = get_latest_unpaired_tag(ttl_seconds=60.0)
    return LatestUnpairedTagResponse(
        nfc_uid=uid,
        seconds_ago=round(seconds_ago, 1) if seconds_ago is not None else None,
        scanned_at=ts.isoformat() if ts is not None else None,
    )


@router.post(
    "/clear-unpaired",
    status_code=status.HTTP_200_OK,
    summary="Clear or consume the latest unpaired tag scan",
)
async def clear_unpaired_endpoint(nfc_uid: Optional[str] = None):
    clear_unpaired_tag(nfc_uid)
    return {"status": "cleared"}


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
        set_latest_unpaired_tag(normalized_uid)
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
