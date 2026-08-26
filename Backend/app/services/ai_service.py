import json
import os
import io
import logging
from typing import Literal, List
from pydantic import BaseModel, Field
from PIL import Image
from google import genai
from google.genai import types
from dotenv import load_dotenv
from sentence_transformers import SentenceTransformer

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

# Global variable for CLIP model singleton
_clip_model = None

def get_clip_model() -> SentenceTransformer:
    """
    Lazy loads the CLIP model using the singleton pattern.
    """
    global _clip_model
    if _clip_model is None:
        logger.info("Initializing CLIP model 'clip-ViT-B-32' (lazy loading)...")
        _clip_model = SentenceTransformer('clip-ViT-B-32')
        logger.info("CLIP model loaded successfully.")
    return _clip_model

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

def generate_image_embedding(image_bytes: bytes) -> list[float]:
    """
    Generates a normalized 512-dimensional vector embedding of an image using CLIP.
    Converts RGBA images onto a white background to optimize visual classification.
    
    Args:
        image_bytes (bytes): The raw image file bytes (PNG or JPEG).
        
    Returns:
        list[float]: A normalized list of 512 floating-point values representing the image embedding.
    """
    try:
        logger.info("Generating image embedding using CLIP...")
        
        # Read bytes into PIL Image
        img = Image.open(io.BytesIO(image_bytes))
        
        # If the image is in RGBA mode (transparent from rembg background removal),
        # paste it onto a solid white background to avoid black padding artifacts during CLIP encoding.
        if img.mode == "RGBA":
            logger.info("Converting RGBA image to RGB on a white background...")
            white_bg = Image.new("RGB", img.size, (255, 255, 255))
            # Paste using the alpha channel as a mask
            white_bg.paste(img, mask=img.split()[3])
            img = white_bg
        elif img.mode != "RGB":
            logger.info(f"Converting image mode {img.mode} to RGB...")
            img = img.convert("RGB")
            
        # Retrieve CLIP model (loads lazily on first call)
        model = get_clip_model()
        
        # Generate embedding (with normalize_embeddings=True to get unit-length vector)
        embedding_numpy = model.encode(img, normalize_embeddings=True)
        
        # Convert numpy array to standard Python list of floats
        embedding_list = [float(val) for val in embedding_numpy]
        
        logger.info(f"Successfully generated normalized CLIP embedding of length {len(embedding_list)}")
        return embedding_list
        
    except Exception as e:
        logger.error(f"Failed to generate CLIP embedding: {str(e)}", exc_info=True)
        raise ValueError(f"CLIP embedding generation failed: {str(e)}") from e


def generate_text_embedding(text: str) -> list[float]:
    """
    Generates a normalized 512-dimensional vector embedding of a text string using CLIP.
    
    Args:
        text (str): The input text query to encode.
        
    Returns:
        list[float]: A normalized list of 512 floating-point values representing the text embedding.
    """
    try:
        logger.info(f"Generating text embedding for prompt: '{text}'")
        model = get_clip_model()
        
        # sentence-transformers encode handles strings directly for dual-encoder models.
        # Setting normalize_embeddings=True automatically normalizes the outputs under L2 norm.
        embedding_numpy = model.encode(text, normalize_embeddings=True)
        
        embedding_list = [float(val) for val in embedding_numpy]
        logger.info(f"Successfully generated normalized text CLIP embedding of length {len(embedding_list)}")
        return embedding_list
        
    except Exception as e:
        logger.error(f"Failed to generate text CLIP embedding: {str(e)}", exc_info=True)
        raise ValueError(f"CLIP text embedding generation failed: {str(e)}") from e


def build_clip_query_string(user_prompt: str, styling_context: dict) -> str:
    """
    Synthesizes the raw user prompt with the extracted vibes, occasion, and preferred colors
    into a structured descriptive query string for optimized CLIP dual-encoder similarity matching.
    
    Args:
        user_prompt (str): The user's original natural language prompt text.
        styling_context (dict): The extracted styling attributes dictionary.
        
    Returns:
        str: A synthesized English descriptive query string.
    """
    # Coerce styling context if it is a Pydantic model
    ctx = styling_context if isinstance(styling_context, dict) else styling_context.model_dump()
    
    occasion = ctx.get("occasion", "casual").replace("_", " ").strip()
    style_vibes = ctx.get("style_vibe", [])
    preferred_colors = ctx.get("preferred_colors", [])
    
    # Format components
    vibes_str = ", ".join(style_vibes) if style_vibes else "stylish"
    colors_str = f" in {', '.join(preferred_colors)}" if preferred_colors else ""
    
    # Synthesize fashion description
    query = f"a photo of a {vibes_str} outfit for a {occasion}{colors_str}"
    logger.info(f"AI Service: Synthesized CLIP query string: '{query}'")
    return query


async def generate_outfit_rationale(items: list[dict], user_prompt: str | None = None) -> str:
    """
    Generates a personalized, chic Hebrew fashion rationale for a recommended outfit using Gemini LLM.
    Includes a dynamic rule-based Hebrew fallback if the API call fails or times out.
    """
    try:
        item_descs = []
        for it in items:
            name = it.get("name", "פריט לבוש")
            cat = it.get("category", "")
            color = it.get("color_hex", "")
            tags = ", ".join(it.get("style_tags") or [])
            item_descs.append(f"- {name} (קטגוריה: {cat}, צבע: {color}, תגיות: {tags})")

        items_text = "\n".join(item_descs)
        prompt_info = f"\nאירוע/בקשת המשתמש: '{user_prompt}'" if user_prompt else ""

        user_content = (
            f"הנה פריטי התלבושת הנבחרת:\n{items_text}{prompt_info}\n\n"
            "יש לספק הסבר אופנתי קצר ורהוט (1-2 משפטים) בעברית מדוע השילוב הזה עובד מצוין."
        )

        sys_instruction = (
            "אתה סטייליסט אישי מקצועי, צעיר ושיקי. "
            "תפקידך לספק הסבר אופנתי קצר, מעצים ורהוט (1-2 משפטים בלבד) בעברית מודרנית וטבעית, "
            "המסביר מדוע שילוב הפריטים המוצע יוצר לוק מושלם, הרמוני ומותאם לאירוע או לבקשה. "
            "שמור על סגנון קליל, אלגנטי ומחמיא המתאים לתצוגה בכרטיסייה באפליקציית מובייל."
        )

        logger.info("Generating Hebrew outfit rationale using Gemini API...")
        response = await client.aio.models.generate_content(
            model='gemini-2.5-flash',
            contents=[user_content],
            config=types.GenerateContentConfig(
                system_instruction=sys_instruction,
                temperature=0.7,
            )
        )

        text = response.text.strip() if response and response.text else ""
        if text:
            return text

    except Exception as e:
        logger.warning(f"Gemini outfit rationale generation failed/fallback used: {str(e)}")

    # Dynamic Hebrew rule-based fallback
    names = [it.get("name", "פריט") for it in items[:3]]
    if len(names) >= 2:
        return f"שילוב הרמוני ומאוזן בין {names[0]} ל-{names[1]} שיוצר מראה שלם, אלגנטי ונקי."
    return "שילוב הרמוני ומאוזן בין פריטי הלבוש שיוצר מראה שלם, אלגנטי ונקי."



