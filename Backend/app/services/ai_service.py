import json
import os
import logging
from typing import Literal, List
from pydantic import BaseModel, Field
from google import genai
from google.genai import types
from dotenv import load_dotenv

logger = logging.getLogger(__name__)

# Load environment variables from .env file
load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

class ClothingMetadata(BaseModel):
    name: str = Field(description="Concise, descriptive title, e.g. 'Oversized Beige Hoodie'")
    category: Literal["tops", "bottoms", "dresses", "outerwear", "shoes", "accessories"]
    color_hex: str = Field(description="A valid hex code for the dominant color of the clothing item, e.g. '#D2B48C'")
    season: Literal["summer", "winter", "fall", "spring", "all_season"]
    style_tags: List[str] = Field(description="List of style tags representing the item style, e.g. ['casual', 'streetwear', 'minimalist']")

# Initialize the Gemini GenAI Client
# If GEMINI_API_KEY is not set, we fall back to automatic env lookup by the SDK
if GEMINI_API_KEY:
    client = genai.Client(api_key=GEMINI_API_KEY)
else:
    logger.warning("GEMINI_API_KEY is not explicitly set in Backend/.env. The SDK will attempt to read from system environment variables.")
    client = genai.Client()

async def analyze_clothing_attributes(image_bytes: bytes) -> dict:
    """
    Analyzes raw clothing image bytes using the Gemini Vision API
    and returns structured clothing metadata matching the ClothingMetadata schema.
    
    Args:
        image_bytes (bytes): The raw image file bytes (PNG or JPEG).
        
    Returns:
        dict: A dictionary matching the structured schema (name, category, color_hex, season, style_tags).
    """
    try:
        logger.info("Sending clothing image to Gemini Vision API for attribute extraction...")
        
        # Prepare the image part using types.Part
        image_part = types.Part.from_bytes(
            data=image_bytes,
            mime_type="image/png"
        )
        
        prompt = (
            "Analyze the clothing item in this image. Focus strictly on the primary clothing item. "
            "Identify the name/description of the item, classify it into the correct category, "
            "determine its dominant color as a valid hex code, identify which season it is suitable for, "
            "and suggest relevant style tags."
        )
        
        # Call the Gemini model asynchronously using client.aio
        response = await client.aio.models.generate_content(
            model='gemini-2.5-flash',
            contents=[image_part, prompt],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ClothingMetadata,
                system_instruction=(
                    "You are a professional fashion consultant and computer vision classifier. "
                    "Extract structured attributes from clothing images with high accuracy. "
                    "Always return clean JSON matching the requested schema. "
                    "Provide a valid hex color code that is the most dominant color of the garment."
                )
            )
        )
        
        # Retrieve the text output
        response_text = response.text
        if not response_text:
            raise ValueError("Empty response received from Gemini API.")
            
        logger.info(f"Successfully received response from Gemini: {response_text}")
        
        # Parse the JSON string into a Python dictionary
        metadata_dict = json.loads(response_text)
        return metadata_dict
        
    except Exception as e:
        logger.error(f"Failed to analyze clothing image using Gemini: {str(e)}", exc_info=True)
        raise ValueError(f"Gemini Vision AI analysis failed: {str(e)}") from e
