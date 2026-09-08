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
from app.schemas.hardware import HardwareScanRequest, HardwareScanResponse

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
    "PairNfcRequest",
    "UpdateStatusRequest",
]
