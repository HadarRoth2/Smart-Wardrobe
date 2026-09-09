import os
import json
import logging
from google import genai
from google.genai import types
from app.schemas.context import StylingContext

logger = logging.getLogger(__name__)

async def extract_styling_context(prompt_text: str) -> StylingContext:
    """
    Leverages Gemini API structured output generation to parse natural language
    styling inputs into a typed StylingContext schema object.
    
    Args:
        prompt_text (str): The natural language query from the user (e.g. "elegant wedding outfit in blue")
        
    Returns:
        StylingContext: The structured validation output context.
    """
    logger.info(f"StylingContextService: Extracting context for user prompt: '{prompt_text}'")
    
    system_instruction = (
        "You are an expert AI fashion stylist. Your task is to analyze the user's styling prompt "
        "and extract specific attributes: the target occasion, vibes, formality rating, "
        "layering requirements, and preferred/avoided colors. "
        "Additionally, summarize the styling intent in exactly one Hebrew sentence.\n\n"
        "Analyze the time of day and weather mentions to populate these fields:\n"
        "- target_time_of_day: 'morning' (if they specify morning/בוקר), 'afternoon' (afternoon/צהריים), "
        "'evening' (evening/ערב), 'night' (night/לילה), or 'current' (default if no specific time is mentioned).\n"
        "- inferred_temperature_feeling: 'freezing' (e.g. קפוא, מושלג), 'cold' (e.g. קר, קריר), 'mild' (default/neutral), "
        "'warm' (e.g. חמים, חם), 'hot' (e.g. שרב, חם מאוד).\n"
        "- weather_source_applied: Analyze the prompt to decide which logic to apply:\n"
        "  1. Set to 'user_explicit_override' if the user explicitly mentions a temperature feel (e.g. 'קר לי', 'חם'), "
        "     weather condition (e.g. 'גשום', 'שרב'), or destination weather (e.g. 'פריז הקפואה') in the prompt text.\n"
        "  2. Set to 'gps_forecast_weather' if they do not explicitly mention weather but specify a specific future time of day "
        "     (e.g. 'בערב', 'לבוקר').\n"
        "  3. Set to 'gps_live_weather' if neither explicit weather nor a future time window is mentioned.\n\n"
        "Guidelines for layer_constraints:\n"
        "- Must be one of: 'single_layer', 'light_layer', or 'heavy_layer'.\n"
        "- If weather_source_applied is 'user_explicit_override', base layer_constraints solely on their text: "
        "  'heavy_layer' for cold/freezing/rainy/snowy, 'light_layer' for mild/cool, and 'single_layer' for warm/hot."
    )

    try:
        # Create a fresh client instance bound to the currently running event loop
        # to prevent "Event loop is closed" errors when run across multiple TestClient requests.
        api_key = os.getenv("GEMINI_API_KEY")
        local_client = genai.Client(api_key=api_key) if api_key else genai.Client()

        # Call Gemini model asynchronously
        response = await local_client.aio.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt_text,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=StylingContext,
                system_instruction=system_instruction
            )
        )

        response_text = response.text
        if not response_text:
            raise ValueError("Empty response received from Gemini API.")
            
        logger.info(f"StylingContextService: Received Gemini structured response: {response_text}")
        
        # Validate and build Pydantic model
        return StylingContext.model_validate_json(response_text)
        
    except Exception as e:
        logger.warning(f"StylingContextService: Gemini API failed ({e}). Falling back to heuristic rule parser.")
        return _heuristic_fallback(prompt_text)


def _heuristic_fallback(prompt_text: str) -> StylingContext:
    prompt_lower = prompt_text.lower()

    # 1. Target time of day
    target_time = "current"
    if any(w in prompt_lower for w in ["ערב", "evening", "לילה", "night"]):
        target_time = "evening"
    elif any(w in prompt_lower for w in ["בוקר", "morning"]):
        target_time = "morning"
    elif any(w in prompt_lower for w in ["צהריים", "afternoon"]):
        target_time = "afternoon"

    # 2. Weather feel & explicit override
    weather_source = "gps_live_weather"
    temp_feeling = "mild"
    layer_constraints = "single_layer"

    if any(w in prompt_lower for w in ["מושלג", "קר", "קפוא", "snow", "freezing", "cold", "גשם", "rain"]):
        weather_source = "user_explicit_override"
        temp_feeling = "freezing" if any(w in prompt_lower for w in ["מושלג", "קפוא", "freezing", "snow"]) else "cold"
        layer_constraints = "heavy_layer"
    elif any(w in prompt_lower for w in ["חם", "שרב", "hot", "warm"]):
        weather_source = "user_explicit_override"
        temp_feeling = "hot" if any(w in prompt_lower for w in ["שרב", "חם מאוד", "very hot"]) else "warm"
        layer_constraints = "single_layer"
    elif target_time != "current":
        weather_source = "gps_forecast_weather"

    # 3. Occasion
    occasion = "casual"
    if any(w in prompt_lower for w in ["wedding", "חתונה"]):
        occasion = "wedding"
    elif any(w in prompt_lower for w in ["date", "דייט"]):
        occasion = "date"
    elif any(w in prompt_lower for w in ["work", "עבודה", "office", "משרד"]):
        occasion = "work"
    elif any(w in prompt_lower for w in ["sport", "ריצה", "gym", "אימון", "run", "sporty"]):
        occasion = "sport"

    # 4. Preferred / Avoid colors
    pref_colors = []
    avoid_colors = []
    if "dark blue" in prompt_lower or "כחול כהה" in prompt_lower:
        pref_colors.append("dark blue")
    elif "blue" in prompt_lower or "כחול" in prompt_lower:
        pref_colors.append("blue")
    if "white" in prompt_lower or "לבן" in prompt_lower:
        pref_colors.append("white")
    if "grey" in prompt_lower or "gray" in prompt_lower or "אפור" in prompt_lower:
        pref_colors.append("grey")

    if "no red" in prompt_lower or "ללא אדום" in prompt_lower or "בלי אדום" in prompt_lower:
        avoid_colors.append("red")

    return StylingContext(
        occasion=occasion,
        style_vibe=["casual" if occasion == "casual" else occasion],
        formality_level=4 if occasion == "wedding" else (2 if occasion in ["date", "work"] else 1),
        layer_constraints=layer_constraints,
        preferred_colors=pref_colors,
        avoid_colors=avoid_colors,
        extracted_summary_he=f"בקשת סטיילינג ל{occasion}.",
        target_time_of_day=target_time,
        weather_source_applied=weather_source,
        inferred_temperature_feeling=temp_feeling,
    )

