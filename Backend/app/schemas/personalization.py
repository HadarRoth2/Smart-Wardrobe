from datetime import datetime
from enum import Enum
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict


class InteractionType(str, Enum):
    LIKE = "like"
    DISLIKE = "dislike"
    SAVE = "save"
    WEAR = "wear"
    SWAP_IN = "swap_in"
    SWAP_OUT = "swap_out"


class UserStyleProfileBase(BaseModel):
    style_category: str = Field(..., description="Style aesthetic category name (e.g. casual, formal, sport, chic)")
    centroid_embedding: Optional[List[float]] = Field(None, description="512-dimensional CLIP centroid embedding vector")
    interaction_count: int = Field(0, description="Total interactions contributing to this centroid")


class UserStyleProfileResponse(UserStyleProfileBase):
    id: UUID = Field(..., description="Unique UUID identifier of the style profile")
    user_id: UUID = Field(..., description="Owner user UUID")
    last_updated_at: datetime = Field(..., description="Timestamp of the most recent centroid update")

    model_config = ConfigDict(from_attributes=True)


class InteractionCreateRequest(BaseModel):
    outfit_id: Optional[UUID] = Field(None, description="Optional referenced outfit UUID")
    clothing_item_id: Optional[UUID] = Field(None, description="Optional referenced clothing item UUID")
    interaction_type: InteractionType = Field(..., description="Type of interaction: like, dislike, save, wear, swap_in, swap_out")
    style_category: Optional[str] = Field(None, description="Associated style category context")
    item_embedding: Optional[List[float]] = Field(None, description="Optional 512-d item embedding snapshot at interaction time")


class InteractionResponse(BaseModel):
    id: UUID = Field(..., description="Unique UUID identifier of the interaction record")
    user_id: UUID = Field(..., description="Owner user UUID")
    outfit_id: Optional[UUID] = Field(None, description="Referenced outfit UUID if applicable")
    clothing_item_id: Optional[UUID] = Field(None, description="Referenced clothing item UUID if applicable")
    interaction_type: str = Field(..., description="Type of interaction")
    style_category: Optional[str] = Field(None, description="Associated style category context")
    item_embedding: Optional[List[float]] = Field(None, description="Item embedding vector if recorded")
    created_at: datetime = Field(..., description="Timestamp of the interaction")

    model_config = ConfigDict(from_attributes=True)


class WearLogCreateRequest(BaseModel):
    clothing_item_id: Optional[UUID] = Field(None, description="UUID of a single clothing item worn")
    clothing_item_ids: Optional[List[UUID]] = Field(None, description="List of clothing item UUIDs worn together in an outfit")
    outfit_id: Optional[UUID] = Field(None, description="Optional UUID of the outfit worn")
    style_category: Optional[str] = Field(None, description="Optional style category context for personalizing style centroid on wear")
    worn_at: Optional[datetime] = Field(None, description="Timestamp of wear, defaults to current time if omitted")


class WearLogResponse(BaseModel):
    id: UUID = Field(..., description="Unique UUID identifier of the wear log")
    user_id: UUID = Field(..., description="Owner user UUID")
    clothing_item_id: UUID = Field(..., description="UUID of the clothing item worn")
    outfit_id: Optional[UUID] = Field(None, description="UUID of the outfit worn if applicable")
    worn_at: datetime = Field(..., description="Timestamp when the item was worn")

    model_config = ConfigDict(from_attributes=True)


class BatchWearLogResponse(BaseModel):
    logged_items_count: int = Field(..., description="Number of items logged as worn")
    logs: List[WearLogResponse] = Field(..., description="List of created wear log records")

