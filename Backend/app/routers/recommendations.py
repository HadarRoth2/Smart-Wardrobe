import logging
from datetime import datetime
from fastapi import APIRouter, Depends
from app.schemas.context import ParseContextRequest, ParseContextResponse
from app.services.styling_context_service import extract_styling_context
from app.services.weather_service import get_live_weather
from app.core.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])

@router.post("/parse-context", response_model=ParseContextResponse)
async def parse_styling_context(
    request_data: ParseContextRequest,
    user_id: str = Depends(get_current_user)
):
    """
    Endpoint that parses user free-text styling queries to extract occasion, vibes, colors.
    If GPS coordinates (latitude/longitude) are provided, retrieves live local weather 
    conditions and automatically merges/adjusts the layering requirements.
    """
    logger.info(f"Recommendations API: Received request to parse context from user: {user_id}")
    
    # 1. Parse prompt text with Gemini model
    styling_context = await extract_styling_context(request_data.prompt)
    weather_info = None

    # 2. If coordinates are available, fetch weather and adjust outerwear layer constraints
    if request_data.latitude is not None and request_data.longitude is not None:
        try:
            logger.info(f"Recommendations API: Querying weather at lat: {request_data.latitude}, lon: {request_data.longitude}")
            weather_info = await get_live_weather(request_data.latitude, request_data.longitude)
            
            # Auto-override layering based on local temperature/rain observations
            if weather_info.outerwear_tier == "heavy":
                logger.info("Recommendations API: Weather outerwear_tier is heavy -> Overriding layering to heavy_layer")
                styling_context.layer_constraints = "heavy_layer"
            elif weather_info.outerwear_tier in ("medium", "light"):
                logger.info(f"Recommendations API: Weather outerwear_tier is {weather_info.outerwear_tier} -> Overriding layering to light_layer")
                styling_context.layer_constraints = "light_layer"
            elif weather_info.outerwear_tier == "none":
                logger.info("Recommendations API: Weather outerwear_tier is none -> Overriding layering to single_layer")
                styling_context.layer_constraints = "single_layer"
        except Exception as e:
            logger.error(f"Recommendations API: Failed to process weather overlay: {e}", exc_info=True)

    return ParseContextResponse(
        weather=weather_info,
        styling_context=styling_context,
        timestamp=datetime.utcnow().isoformat() + "Z"
    )
