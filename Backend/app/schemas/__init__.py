from app.schemas.items import (
    UserBase,
    UserCreate,
    UserResponse,
    ClothingStatus,
    ClothingItemBase,
    ClothingItemCreate,
    ClothingItemUpdate,
    ClothingItemResponse,
    ClothingItemListResponse,
    PairNfcRequest,
    UpdateStatusRequest,
)
from app.schemas.clothing import ClothingAnalyzeResponse, ClothingItemVectorRead
from app.schemas.weather import WeatherData
from app.schemas.context import StylingContext, ParseContextRequest, ParseContextResponse
from app.schemas.recommendation import ScoredClothingItem
from app.schemas.personalization import (
    InteractionType,
    UserStyleProfileBase,
    UserStyleProfileResponse,
    InteractionCreateRequest,
    InteractionResponse,
    WearLogCreateRequest,
    WearLogResponse,
    BatchWearLogResponse,
)
from app.schemas.hardware import (
    HardwareScanRequest,
    HardwareScanResponse,
    LatestUnpairedTagResponse,
)
from app.schemas.candidate import (
    CandidateCatalogItemBase,
    CandidateCatalogItemCreate,
    CandidateCatalogItemRead,
    CandidateFilterParams,
)
from app.schemas.orphan import (
    OrphanItem,
    OrphanAnalysisResult,
)
from app.schemas.clique_simulation import (
    CandidateSimulationResult,
    SimulationBatchResult,
)
from app.schemas.gap_analysis import (
    GapScoringWeights,
    GapRecommendationItem,
    GapAnalysisResponse,
    OwnedItemPreview,
    RecommendedAdditionOut,
    WardrobeHealthSummary,
    RecommendationExplanation,
)

__all__ = [
    "UserBase",
    "UserCreate",
    "UserResponse",
    "ClothingStatus",
    "ClothingItemBase",
    "ClothingItemCreate",
    "ClothingItemUpdate",
    "ClothingItemResponse",
    "ClothingItemListResponse",
    "ClothingAnalyzeResponse",
    "ClothingItemVectorRead",
    "ScoredClothingItem",
    "WeatherData",
    "StylingContext",
    "ParseContextRequest",
    "ParseContextResponse",
    "InteractionType",
    "UserStyleProfileBase",
    "UserStyleProfileResponse",
    "InteractionCreateRequest",
    "InteractionResponse",
    "WearLogCreateRequest",
    "WearLogResponse",
    "BatchWearLogResponse",
    "HardwareScanRequest",
    "HardwareScanResponse",
    "LatestUnpairedTagResponse",
    "PairNfcRequest",
    "UpdateStatusRequest",
    "CandidateCatalogItemBase",
    "CandidateCatalogItemCreate",
    "CandidateCatalogItemRead",
    "CandidateFilterParams",
    "OrphanItem",
    "OrphanAnalysisResult",
    "CandidateSimulationResult",
    "SimulationBatchResult",
    "GapScoringWeights",
    "GapRecommendationItem",
    "GapAnalysisResponse",
    "OwnedItemPreview",
    "RecommendedAdditionOut",
    "WardrobeHealthSummary",
    "RecommendationExplanation",
]







