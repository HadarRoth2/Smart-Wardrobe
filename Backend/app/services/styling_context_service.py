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
        "and extract specific attributes: the target occasion, aesthetic vibes/tags, formality rating, "
        "layering requirements, and explicitly preferred or excluded colors. "
        "Additionally, summarize the styling intent in exactly one concise sentence in Hebrew.\n\n"
        "Guidelines:\n"
        "- occasion: Select or suggest a fitting context (e.g. casual, work, date_night, wedding, party, workout)\n"
        "- style_vibe: Extract keywords representing style/vibe (e.g. elegant, sporty, minimalist, boho, chic)\n"
        "- formality_level: Value between 1 (very casual) and 5 (highly formal/black tie)\n"
        "- layer_constraints: Choose strictly from 'single_layer', 'light_layer', or 'heavy_layer'. "
        "If the prompt indicates warm/summer conditions, use 'single_layer'. If mild/cool/spring/autumn, use 'light_layer'. "
        "If freezing/winter/snowing/rainy/outdoor sports in cold, use 'heavy_layer'.\n"
        "- preferred_colors: List colors mentioned that they WANT to wear.\n"
        "- avoid_colors: List colors mentioned that they WANT to avoid.\n"
        "- extracted_summary_he: Create a clean, natural Hebrew sentence summarizing their intent (e.g., 'לבוש אלגנטי לחתונה עם העדפה לצבע כחול והימנעות מאדום')."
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
            extracted_summary_he="בקשת סטיילינג כללית ליום יום."
        )
