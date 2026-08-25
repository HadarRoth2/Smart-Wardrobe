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
            # If explicit override is applied, we fetch weather to display but do NOT override layer constraints!
            if styling_context.weather_source_applied == "user_explicit_override":
                logger.info("Recommendations API: User explicit weather override. Fetching coordinates weather but keeping LLM layering.")
                weather_info = await get_live_weather(request_data.latitude, request_data.longitude)
            else:
                # Fetch target weather forecast slice
                logger.info(f"Recommendations API: Querying weather at lat: {request_data.latitude}, lon: {request_data.longitude}, target_time: {styling_context.target_time_of_day}")
                weather_info = await get_live_weather(
                    request_data.latitude, 
                    request_data.longitude, 
                    target_time_str=styling_context.target_time_of_day
                )
                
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
    else:
        # Fallback weather source if no GPS is provided
        if styling_context.weather_source_applied != "user_explicit_override":
            styling_context.weather_source_applied = "default"

    # 3. Generate dynamic Hebrew weather display note
    note = "הותאם לפי הגדרות ברירת מחדל"
    source = styling_context.weather_source_applied
    target_time = styling_context.target_time_of_day

    if source == "user_explicit_override":
        feel_translation = {
            "freezing": "קפוא במיוחד ❄️",
            "cold": "קר ❄️",
            "mild": "נוח / מתון 🌤️",
            "warm": "חמים ☀️",
            "hot": "שרב / חם ☀️"
        }
        feel_desc = feel_translation.get(styling_context.inferred_temperature_feeling, "ספציפי")
        note = f"הותאם לפי בקשתך למזג אוויר {feel_desc}"
    elif source == "gps_forecast_weather":
        time_translation = {
            "morning": "הבוקר",
            "afternoon": "הצהריים",
            "evening": "הערב",
            "night": "הלילה"
        }
        time_desc = time_translation.get(target_time, "היום")
        note = f"הותאם לתחזית המקומית לשעות {time_desc}"
    elif source == "gps_live_weather":
        note = "הותאם לפי מזג האוויר הנוכחי במיקומך"

    return ParseContextResponse(
        weather=weather_info,
        styling_context=styling_context,
        weather_display_note_he=note,
        timestamp=datetime.utcnow().isoformat() + "Z"
    )
