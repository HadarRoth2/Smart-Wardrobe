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
        logger.error(f"StylingContextService: Failed to extract context: {e}. Falling back to default values.", exc_info=True)
        # Safe default fallback values
        return StylingContext(
            occasion="casual",
            style_vibe=["casual"],
            formality_level=1,
            layer_constraints="single_layer",
            preferred_colors=[],
            avoid_colors=[],
            extracted_summary_he="בקשת סטיילינג כללית ליום יום.",
            target_time_of_day="current",
            weather_source_applied="default",
            inferred_temperature_feeling="mild"
        )
