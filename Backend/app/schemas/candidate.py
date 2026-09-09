from datetime import datetime
from typing import List, Optional, Literal
from pydantic import BaseModel, Field, ConfigDict


class CandidateCatalogItemBase(BaseModel):
    name: str = Field(..., description="Display title of the wardrobe staple, e.g. 'Classic White Linen Shirt'")
    target_audience: Literal["women", "men", "unisex", "kids"] = Field(..., description="Target demographic audience")
    master_category: Literal["tops", "bottoms", "shoes", "outerwear", "one_piece"] = Field(..., description="Top-level clothing category")
    sub_category: str = Field(..., description="Archetype sub-category, e.g. 'crewneck_tee', 'straight_jeans'")
    color_family: str = Field(..., description="Standardized core/neutral color, e.g. 'white', 'black', 'beige'")
    is_neutral_anchor: bool = Field(default=False, description="Flag indicating if the item is a foundational wardrobe staple")
    seasonality: List[str] = Field(default_factory=list, description="Supported seasons, e.g. ['spring', 'summer', 'all_season']")
    image_url: Optional[str] = Field(default=None, description="CDN or placeholder image URL")


class CandidateCatalogItemCreate(CandidateCatalogItemBase):
    id: str = Field(..., description="Deterministic unique identifier, e.g. 'cand_w_top_001'")
    clip_embedding: List[float] = Field(..., description="512-dimensional normalized CLIP vector embedding")


class CandidateCatalogItemRead(CandidateCatalogItemBase):
    id: str
    clip_embedding: Optional[List[float]] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CandidateFilterParams(BaseModel):
    target_gender: Literal["women", "men", "unisex"] = Field(default="women", description="Target gender for recommendations")
    current_season: Literal["spring", "summer", "fall", "winter", "all_season"] = Field(default="all_season", description="Current season to filter appropriate staples")
    master_categories: Optional[List[str]] = Field(default=None, description="Optional filter for specific master categories")
    is_neutral_anchor_only: Optional[bool] = Field(default=None, description="Filter for neutral anchor staples only")
    dedup_threshold: float = Field(default=0.85, description="Cosine similarity threshold above which candidates are filtered out (default: 0.85)")
    limit: int = Field(default=50, ge=1, le=200, description="Max candidate items to return")
