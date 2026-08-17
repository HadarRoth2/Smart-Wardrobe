from datetime import datetime
from typing import List, Optional, Any
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator


# ============================================================================
# User Schemas
# ============================================================================

class UserBase(BaseModel):
    """Base schema containing shared user properties."""
    email: EmailStr = Field(..., description="User's unique email address")


class UserCreate(UserBase):
    """Schema for user registration / creation requests."""
    password: str = Field(
        ...,
        min_length=6,
        description="Plaintext password to be hashed prior to storage",
    )


class UserResponse(UserBase):
    """Schema for public user representation in API responses."""
    id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ============================================================================
# Clothing Item Schemas
# ============================================================================

class ClothingItemBase(BaseModel):
    """Base schema containing core properties of a clothing item."""
    name: str = Field(
        ...,
        min_length=1,
        max_length=255,
        description="Descriptive name or title of the clothing item",
    )
    category: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Clothing category (e.g., Tops, Bottoms, Outerwear, Shoes, Accessories)",
    )
    color_hex: str = Field(
        ...,
        description="Hexadecimal color code (e.g., #FFFFFF, #1A1A1A)",
    )
    season: str = Field(
        ...,
        description="Applicable season (e.g., Summer, Winter, Spring, Fall, All-Season)",
    )
    style_tags: Optional[List[str]] = Field(
        default_factory=list,
        description="List of style descriptors (e.g., ['Casual', 'Streetwear', 'Formal'])",
    )
    image_url: str = Field(
        ...,
        description="Public URL or Supabase storage path of the processed item image",
    )
    is_in_closet: bool = Field(
        default=True,
        description="Whether the clothing item is currently detected/placed in the closet",
    )


class ClothingItemCreate(ClothingItemBase):
    """
    Schema for creating a new clothing item.
    Accepts optional RFID hardware tag ID and 512-dim visual/text embedding.
    """
    rfid_tag_id: Optional[str] = Field(
        default=None,
        description="Unique RFID tag identifier associated with the physical item",
    )
    embedding: Optional[List[float]] = Field(
        default=None,
        description="512-dimensional feature embedding vector generated for similarity search",
    )

    @field_validator("embedding")
    @classmethod
    def validate_embedding_dimensions(cls, v: Optional[List[float]]) -> Optional[List[float]]:
        if v is not None and len(v) != 512:
            raise ValueError(f"Embedding vector must have exactly 512 dimensions, got {len(v)}")
        return v


class ClothingItemUpdate(BaseModel):
    """
    Schema for partial updates (PATCH / PUT) on an existing clothing item.
    All fields are optional.
    """
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    category: Optional[str] = Field(default=None, min_length=1, max_length=100)
    color_hex: Optional[str] = None
    season: Optional[str] = None
    style_tags: Optional[List[str]] = None
    image_url: Optional[str] = None
    is_in_closet: Optional[bool] = None
    rfid_tag_id: Optional[str] = None
    embedding: Optional[List[float]] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("embedding")
    @classmethod
    def validate_embedding_dimensions(cls, v: Optional[List[float]]) -> Optional[List[float]]:
        if v is not None and len(v) != 512:
            raise ValueError(f"Embedding vector must have exactly 512 dimensions, got {len(v)}")
        return v


class ClothingItemResponse(ClothingItemBase):
    """
    Schema for returning clothing item details in API responses.
    Includes database identifiers, timestamps, vector embeddings, and relations.
    """
    id: UUID
    user_id: UUID
    rfid_tag_id: Optional[str] = None
    embedding: Optional[List[float]] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator("embedding", mode="before")
    @classmethod
    def parse_vector_embedding(cls, v: Any) -> Optional[List[float]]:
        """
        Converts pgvector Vector or numpy array types from SQLAlchemy into a standard Python list of floats.
        """
        if v is None:
            return None
        if hasattr(v, "tolist"):
            return v.tolist()
        if isinstance(v, (list, tuple)):
            return [float(x) for x in v]
        return v


class ClothingItemListResponse(ClothingItemBase):
    """
    Optimized schema for listing clothing items in grid views.
    Omits the large 512-dimensional vector embedding to reduce payload size and speed up transmission.
    """
    id: UUID
    user_id: UUID
    rfid_tag_id: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
