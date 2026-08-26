from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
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


class RecommendationRequest(BaseModel):
    """Request payload for outfit generation."""
    prompt: Optional[str] = Field(default=None, description="Optional text context/prompt (e.g. 'casual summer outfit')")
    require_outerwear: bool = Field(default=False, description="If True, forces generated outfits to include outerwear")
    top_k: int = Field(default=3, ge=1, le=10, description="Number of top outfit recommendations to return")


class OutfitItemResponse(BaseModel):
    """Schema representing an individual item within a recommended outfit."""
    id: str
    name: str
    category: str
    color_hex: str
    image_url: str
    style_tags: List[str] = Field(default_factory=list)


class OutfitResponse(BaseModel):
    """Schema representing a complete recommended outfit combination."""
    items: List[OutfitItemResponse]
    template_type: str
    total_score: float
    edge_score: float
    relevance_score: float
    rationale: Optional[str] = Field(default=None, description="Personalized Hebrew stylist fashion explanation")


class RecommendationResponse(BaseModel):
    """Response payload returned by POST /api/recommendations/generate."""
    outfits: List[OutfitResponse]
    count: int
