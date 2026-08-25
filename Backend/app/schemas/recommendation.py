"""
Pydantic Schemas for Outfit Recommendations Endpoint.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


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
