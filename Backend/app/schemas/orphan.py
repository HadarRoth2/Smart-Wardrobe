from typing import List, Dict, Any, Optional, Literal
from pydantic import BaseModel, Field


class OrphanItem(BaseModel):
    """
    Representation of an underutilized or bottleneck clothing item in the user's wardrobe.
    """
    item_id: str = Field(..., description="Unique clothing item UUID string")
    name: str = Field(..., description="Display name of the clothing item")
    category: str = Field(..., description="Normalized master category (e.g. tops, bottoms, shoes, outerwear)")
    color_hex: str = Field(..., description="Dominant hex color code of the item")
    season: str = Field(..., description="Seasonal context tag (e.g. summer, winter, all_season)")
    image_url: str = Field(..., description="Public image URL of the item")
    degree: int = Field(..., description="Degree / number of compatible neighbors in the wardrobe graph")
    valid_3clique_count: int = Field(..., description="Number of valid {tops, bottoms, shoes} 3-cliques this item belongs to")
    orphan_reason: Literal["low_degree", "no_valid_outfit", "isolated_and_no_outfit", "low_utilization"] = Field(
        ..., description="Specific classification reason why this item is considered an orphan"
    )
    style_tags: List[str] = Field(default_factory=list, description="Style and aesthetic tags")


class OrphanAnalysisResult(BaseModel):
    """
    Aggregated result of graph-based wardrobe orphan analysis.
    """
    user_id: str = Field(..., description="User UUID string")
    total_items: int = Field(..., description="Total active items analyzed in user's closet")
    orphan_items: List[OrphanItem] = Field(..., description="List of identified orphan clothing items")
    orphan_count: int = Field(..., description="Total number of orphan items detected")
    graph_summary: Dict[str, Any] = Field(default_factory=dict, description="Summary metrics of the wardrobe graph")
