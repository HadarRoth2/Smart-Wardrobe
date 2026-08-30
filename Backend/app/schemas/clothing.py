from pydantic import BaseModel, Field, ConfigDict
from typing import List
from uuid import UUID

class ClothingAnalyzeResponse(BaseModel):
    image_url: str = Field(description="The Supabase Storage public URL of the processed clothing image.")
    name: str = Field(description="Descriptive title of the clothing item.")
    category: str = Field(description="Category of the clothing (tops, bottoms, etc.).")
    color_hex: str = Field(description="Hex color code for the dominant color.")
    season: str = Field(description="Suitable season.")
    style_tags: List[str] = Field(description="Relevant style tags.")
    embedding: List[float] = Field(description="512-dimensional CLIP embedding vector.")

class ClothingItemVectorRead(BaseModel):
    """
    Detailed read representation of a clothing item including its full 512-d CLIP vector.
    """
    id: UUID = Field(..., description="Unique UUID database identifier of the clothing item")
    name: str = Field(..., description="Descriptive title of the item")
    category: str = Field(..., description="Clothing category (e.g. tops, bottoms)")
    color_hex: str = Field(..., description="Hex color representation of dominant color")
    season: str = Field(..., description="Season suitability tag")
    style_tags: List[str] = Field(default=[], description="List of style aesthetic tags")
    image_url: str = Field(..., description="Supabase storage image URL")
    embedding: List[float] = Field(..., description="512-dimensional CLIP visual features vector")

    model_config = ConfigDict(from_attributes=True)
