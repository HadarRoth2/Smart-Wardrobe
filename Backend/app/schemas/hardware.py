from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field


class HardwareScanRequest(BaseModel):
    """
    Payload dispatched by ESP32 hardware client upon NFC tag detection.
    """
    nfc_uid: str = Field(
        ...,
        min_length=1,
        description="NTAG215 hex UID (e.g. '04:72:7D:75:D5:2A:81')",
    )


class HardwareScanResponse(BaseModel):
    """
    Standard response payload following hardware scan processing and state transition.
    """
    status: str = Field(
        ...,
        description="Result status code ('success' or 'unregistered_tag')",
    )
    message: str = Field(
        ...,
        description="Human-readable explanation of the state transition or lookup result",
    )
    item_id: Optional[UUID] = Field(
        default=None,
        description="UUID of the identified clothing item",
    )
    item_name: Optional[str] = Field(
        default=None,
        description="Name of the identified clothing item",
    )
    nfc_uid: Optional[str] = Field(
        default=None,
        description="The scanned NFC UID",
    )
    previous_status: Optional[str] = Field(
        default=None,
        description="Status prior to state transition ('in_wardrobe', 'in_laundry', etc.)",
    )
    new_status: Optional[str] = Field(
        default=None,
        description="Status after state transition ('in_wardrobe', 'in_laundry', etc.)",
    )
    wear_logged: bool = Field(
        default=False,
        description="Whether a wear event was logged in the database during this scan",
    )


class LatestUnpairedTagResponse(BaseModel):
    """
    Response containing the latest unregistered tag scanned at the physical wardrobe.
    """
    nfc_uid: Optional[str] = Field(
        default=None,
        description="The most recently scanned unregistered tag UID, or None if none recently",
    )
    seconds_ago: Optional[float] = Field(
        default=None,
        description="Seconds elapsed since the hardware scan occurred",
    )
    scanned_at: Optional[str] = Field(
        default=None,
        description="ISO string timestamp of the scan",
    )

