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
    styling_context: Optional[dict] = Field(default=None, description="Optional parsed styling context dictionary from parse-context endpoint")
    shuffle: bool = Field(default=False, description="If True, adds random perturbation to the rankings for shuffling")
    temperature: Optional[float] = Field(default=0.5, ge=0.0, le=5.0, description="Softmax sampling temperature (0=deterministic, higher=more diverse)")
    k_candidates: Optional[int] = Field(default=8, ge=1, le=50, description="Top-K candidate pool size for sampling")
    deterministic: Optional[bool] = Field(default=False, description="If True, bypasses sampling and returns strictly top scored outfits")
    language: Optional[str] = Field(default="he", description="Language for rationale: 'he' (Hebrew) or 'en' (English)")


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
    style_score: Optional[float] = Field(default=0.0, description="Personalized style centroid alignment score (S_style)")
    recency_penalty: Optional[float] = Field(default=1.0, description="Exponential decay wear recency multiplier")
    selection_probability: Optional[float] = Field(default=None, description="Softmax sampling probability of this outfit")
    temperature: Optional[float] = Field(default=None, description="Sampling temperature used")
    rationale: Optional[str] = Field(default=None, description="Personalized stylist fashion explanation")


class RecommendationResponse(BaseModel):
    """Response payload returned by POST /api/recommendations/generate."""
    outfits: List[OutfitResponse]
    count: int


class ShuffleSlotRequest(BaseModel):
    """Request payload to shuffle a single slot/item in the outfit collage."""
    current_item_ids: List[str] = Field(..., description="IDs of the items currently in the recommended outfit")
    shuffle_category: str = Field(..., description="The category category to replace/shuffle (e.g. 'tops', 'bottoms', 'shoes')")
    prompt: Optional[str] = Field(default=None, description="Optional original prompt text context")
    styling_context: Optional[dict] = Field(default=None, description="Optional parsed styling context dictionary")
    language: Optional[str] = Field(default="he", description="Language for rationale: 'he' or 'en'")


class ShuffleSlotResponse(BaseModel):
    """Response payload returned by POST /api/recommendations/shuffle-slot."""
    replacement_item: OutfitItemResponse
    total_score: float
    edge_score: float
    relevance_score: float
    style_score: Optional[float] = Field(default=0.0, description="Personalized style centroid alignment score (S_style)")
    recency_penalty: Optional[float] = Field(default=1.0, description="Exponential decay wear recency multiplier")
    rationale: str = Field(..., description="Updated personalized Hebrew stylist fashion explanation for the new combination")


from datetime import datetime

class FavoriteOutfitToggleRequest(BaseModel):
    """Payload to save or unsave a favorite outfit in the database."""
    item_ids: List[str] = Field(..., description="UUID strings of the items composing the outfit")
    total_score: float = Field(..., description="The overall match score percentage of this outfit")
    rationale: Optional[str] = Field(default=None, description="The AI stylist explanation associated with this outfit")


class FavoriteToggleResponse(BaseModel):
    """Indicates if the outfit was added or removed from favorites."""
    status: str = Field(..., description="Can be 'added' or 'removed'")
    id: Optional[str] = Field(default=None, description="The UUID of the saved outfit in DB if added")


class FavoriteOutfitResponse(BaseModel):
    """Details of a persistent user favorite outfit from the database."""
    id: str = Field(..., description="UUID string of the favorite outfit record")
    items: List[OutfitItemResponse] = Field(..., description="Garments making up the saved outfit combination")
    total_score: float = Field(..., description="The overall compatibility/relevance match score")
    rationale: Optional[str] = Field(default=None, description="AI fashion stylist advice")
    created_at: datetime = Field(..., description="Timestamp of when the outfit was saved")
