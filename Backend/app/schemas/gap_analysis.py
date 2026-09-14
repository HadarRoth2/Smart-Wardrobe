from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from app.schemas.orphan import OrphanItem


class GapScoringWeights(BaseModel):
    """
    Configurable weights for the multi-objective GapScore formula:
    GapScore(c) = (w1 * DeltaCliques) + (w2 * RescuedOrphans) - (w3 * Redundancy)
    """
    w1_cliques: float = Field(default=1.0, description="Weight for marginal outfit yield (Delta Cliques)")
    w2_orphans: float = Field(default=2.0, description="Weight for unlocking dormant/orphan closet pieces")
    w3_redundancy: float = Field(default=1.5, description="Penalty weight for stylistic/aesthetic redundancy")
    top_k_recommendations: int = Field(default=5, ge=1, le=20, description="Number of top recommendations to return")


class OwnedItemPreview(BaseModel):
    """
    Preview of an existing or candidate item in an unlocked outfit.
    """
    id: str = Field(..., description="Item UUID string")
    name: str = Field(..., description="Display name of the item")
    master_category: str = Field(..., description="Category (tops, bottoms, shoes, etc.)")
    color_family: str = Field(default="neutral", description="Color family or hex code")
    image_url: Optional[str] = Field(default=None, description="Image URL of the item")
    is_rescued_orphan: bool = Field(default=False, description="True if this item was an orphan rescued by the candidate")
    is_candidate: bool = Field(default=False, description="True if this item is the new candidate shopping item")


class UnlockedOutfit(BaseModel):
    """
    Complete cohesive outfit unlocked by combining the candidate piece with existing closet items.
    """
    id: str = Field(..., description="Unique outfit identifier")
    items: List[OwnedItemPreview] = Field(..., description="List of items forming this complete look")
    rescued_orphan_count: int = Field(default=0, description="Count of rescued orphan pieces in this look")
    has_rescued_orphan: bool = Field(default=False, description="Whether this look rescues at least one dormant orphan piece")
    score: float = Field(default=0.85, description="Average compatibility score of the outfit")
    style_vibe: str = Field(default="לוק משלים מדויק", description="Hebrew style vibe tag for the look")


class RecommendationExplanation(BaseModel):
    """
    AI-generated structured Hebrew styling explanation for a recommended item.
    """
    headline: str = Field(..., description="A punchy, engaging single-sentence title in Hebrew")
    explanation: str = Field(..., description="A 2-3 sentence persuasive explanation in Hebrew specifying which dormant pieces are rescued and the new outfits unlocked")
    styling_tip: str = Field(..., description="A concrete styling suggestion in Hebrew on how to wear/combine these items")


class RecommendedAdditionOut(BaseModel):
    """
    Detailed smart shopping recommendation output for a candidate item.
    """
    candidate_id: str = Field(..., description="Unique catalog item ID")
    name: str = Field(..., description="Display title of the recommended item")
    master_category: str = Field(..., description="Master category of the piece")
    sub_category: str = Field(default="standard", description="Archetype sub-category")
    color_family: str = Field(..., description="Color family / palette name")
    is_neutral_anchor: bool = Field(default=False, description="Whether this piece is a versatile neutral anchor")
    image_url: Optional[str] = Field(default=None, description="Image URL of the catalog item")
    gap_score: float = Field(..., description="Calculated multi-objective composite GapScore")
    delta_cliques: int = Field(..., description="Number of newly unlocked complete outfits (Delta Cliques)")
    rescued_orphans_count: int = Field(..., description="Total count of distinct orphan items unlocked")
    completed_existing_items: List[OwnedItemPreview] = Field(default_factory=list, description="Existing closet items paired in new outfits")
    unlocked_outfits: List[UnlockedOutfit] = Field(default_factory=list, description="Full complete outfits unlocked by this candidate")
    projected_outfit_combinations_count: int = Field(..., description="Total projected new outfit combinations")
    explanation: Optional[RecommendationExplanation] = Field(default=None, description="Persuasive AI-generated Hebrew styling explanation")



class WardrobeHealthSummary(BaseModel):
    """
    High-level metrics summarizing the user's current closet connectivity and diversity.
    """
    total_owned_items: int = Field(..., description="Total active items in user's closet")
    total_existing_outfits: int = Field(..., description="Total complete foundational 3-cliques in wardrobe")
    total_orphans: int = Field(..., description="Total bottleneck/orphan items in closet")
    diversity_score: float = Field(..., description="Normalized closet balance and connectivity score (0.0 - 1.0)")


class GapAnalysisResponse(BaseModel):
    """
    Production-ready response schema for GET /api/wardrobe/gap-analysis.
    """
    wardrobe_health: WardrobeHealthSummary = Field(..., description="Current closet health and balance metrics")
    orphan_items: List[OrphanItem] = Field(default_factory=list, description="List of detected orphan/bottleneck closet items")
    page: int = Field(default=1, ge=1, description="Current page number")
    page_size: int = Field(default=5, ge=1, le=20, description="Number of recommendations per page")
    total_candidates: int = Field(..., description="Total qualified recommendations evaluated")
    total_pages: int = Field(..., description="Total available pages")
    recommendations: List[RecommendedAdditionOut] = Field(default_factory=list, description="Paginated list of smart shopping recommendations")


class GapRecommendationItem(BaseModel):
    """
    Backward-compatible lightweight scored item representation.
    """
    candidate_id: str
    name: str
    master_category: str
    sub_category: str = "standard"
    color_family: str
    image_url: Optional[str] = None
    is_neutral_anchor: bool = False
    delta_clique_count: int
    rescued_orphan_ids: List[str] = Field(default_factory=list)
    rescued_orphan_count: int
    redundancy_score: float
    gap_score: float
    new_outfits_preview: List[List[str]] = Field(default_factory=list)
