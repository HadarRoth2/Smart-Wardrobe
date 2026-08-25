from pydantic import BaseModel, Field, ConfigDict
from typing import List
from uuid import UUID

class ScoredClothingItem(BaseModel):
    """
    Representation of a clothing item along with its cosine similarity relevance score.
    """
    id: UUID = Field(..., description="Unique UUID database identifier of the clothing item")
    name: str = Field(..., description="Descriptive title of the item")
    category: str = Field(..., description="Clothing category (e.g. tops, bottoms)")
    color_hex: str = Field(..., description="Hex color representation of dominant color")
    season: str = Field(..., description="Season suitability tag")
    style_tags: List[str] = Field(default=[], description="List of style aesthetic tags")
    image_url: str = Field(..., description="Supabase storage image URL")
    s_node: float = Field(
        ..., 
        ge=0.0, 
        le=1.0, 
        description="Cosine similarity relevance score (S_node) clamped between 0.0 and 1.0"
    )

    model_config = ConfigDict(from_attributes=True)
