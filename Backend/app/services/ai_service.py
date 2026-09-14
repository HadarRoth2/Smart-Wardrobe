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

def extract_dominant_color_hex(image_bytes: bytes) -> str:
    """
    Extracts the dominant color hex from non-transparent pixels in an image using PIL.
    """
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
        img.thumbnail((100, 100))
        pixels = [p[:3] for p in img.getdata() if p[3] > 128]
        if not pixels:
            return "#4A5568"
        r = sum(p[0] for p in pixels) // len(pixels)
        g = sum(p[1] for p in pixels) // len(pixels)
        b = sum(p[2] for p in pixels) // len(pixels)
        return f"#{r:02x}{g:02x}{b:02x}".upper()
    except Exception as e:
        logger.warning(f"Could not extract dominant color from image: {e}")
        return "#4A5568"

def classify_clothing_with_clip(image_bytes: bytes) -> dict:
    """
    Uses local CLIP zero-shot image classification to detect category, season,
    and style tags with high precision without relying on external cloud APIs.
    """
    try:
        from sentence_transformers import util
        import torch

        model = get_clip_model()
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img_emb = model.encode(img, convert_to_tensor=True)

        # 1. Category zero-shot classification
        categories = {
            "bottoms": ["a photo of pants, jeans, trousers, sweatpants, shorts, or a skirt", "a photo of pants", "a pair of jeans"],
            "tops": ["a photo of a t-shirt, shirt, polo, blouse, crop top, or sweater", "a photo of a top shirt", "a photo of a t-shirt"],
            "outerwear": ["a photo of a jacket, coat, hoodie, blazer, windbreaker, or parka", "outerwear jacket"],
            "dresses": ["a photo of a dress, evening gown, or sundress", "a one-piece dress"],
            "shoes": ["a photo of shoes, sneakers, boots, sandals, or heels", "footwear shoes"],
            "accessories": ["a photo of a bag, hat, cap, sunglasses, scarf, belt, or watch", "a fashion accessory"]
        }

        category_labels = list(categories.keys())
        category_prompts = [prompt for label in category_labels for prompt in categories[label]]
        cat_text_embs = model.encode(category_prompts, convert_to_tensor=True)
        cat_sims = util.cos_sim(img_emb, cat_text_embs)[0]

        # Aggregate max similarity per category
        cat_scores = {}
        idx = 0
        for label in category_labels:
            num_p = len(categories[label])
            cat_scores[label] = torch.max(cat_sims[idx : idx + num_p]).item()
            idx += num_p

        best_category = max(cat_scores, key=cat_scores.get)

        # Hebrew names mapping
        category_hebrew_names = {
            "bottoms": "מכנסיים",
            "tops": "חולצה",
            "outerwear": "עליונית / ז'קט",
            "dresses": "שמלה",
            "shoes": "נעליים",
            "accessories": "אביזר",
        }

        # 2. Season classification
        seasons = {
            "summer": "lightweight summer clothing for hot weather",
            "winter": "heavy warm winter clothing for cold weather",
            "fall": "autumn fall transitional clothing",
            "spring": "spring light clothing",
            "all_season": "versatile everyday all season clothing"
        }
        season_labels = list(seasons.keys())
        season_embs = model.encode(list(seasons.values()), convert_to_tensor=True)
        season_sims = util.cos_sim(img_emb, season_embs)[0]
        best_season_idx = torch.argmax(season_sims).item()
        best_season = season_labels[best_season_idx]

        # 3. Dominant Color
        color_hex = extract_dominant_color_hex(image_bytes)

        # 4. Style tags
        style_candidates = ["casual", "streetwear", "formal", "sporty", "elegant", "minimalist"]
        style_embs = model.encode([f"a {s} style clothing piece" for s in style_candidates], convert_to_tensor=True)
        style_sims = util.cos_sim(img_emb, style_embs)[0]
        top_style_indices = torch.topk(style_sims, k=2).indices.tolist()
        detected_tags = [style_candidates[i] for i in top_style_indices]

        logger.info(f"CLIP Zero-Shot detected: category={best_category}, name={category_hebrew_names[best_category]}, season={best_season}, tags={detected_tags}")

        return {
            "name": category_hebrew_names.get(best_category, "פריט חדש"),
            "category": best_category,
            "color_hex": color_hex,
            "season": best_season,
            "style_tags": detected_tags
        }

    except Exception as e:
        logger.error(f"CLIP zero-shot fallback failed: {e}", exc_info=True)
        fallback_color = extract_dominant_color_hex(image_bytes)
        return {
            "name": "פריט חדש",
            "category": "bottoms",
            "color_hex": fallback_color,
            "season": "all_season",
            "style_tags": ["casual"]
        }

async def analyze_clothing_attributes(image_bytes: bytes) -> dict:
    """
    Analyzes raw clothing image bytes using the Gemini Vision API
    and returns structured clothing metadata matching the ClothingMetadata schema.
    Includes a resilient CLIP zero-shot fallback to ensure high accuracy classification
    even if the Gemini API quota is exceeded or unavailable.
    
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
            "Identify the name/description of the item, classify it into the correct category (tops, bottoms, dresses, outerwear, shoes, accessories), "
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
        logger.warning(f"Gemini Vision AI unavailable ({e}). Utilizing CLIP zero-shot vision classifier.")
        return classify_clothing_with_clip(image_bytes)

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


async def generate_outfit_rationale(items: list[dict], user_prompt: str | None = None, language: str = "he") -> str:
    """
    Generates a natural, human, everyday fashion rationale focusing on how the cuts and colors
    complement each other effortlessly. Avoids artificial/robotic jargon like 'צללית' (silhouette).
    Supports both Hebrew ('he') and English ('en') output, stripping all quotation marks.
    """
    is_english = (language or "").lower().startswith("en")
    try:
        item_descs = []
        for it in items:
            name = it.get("name", "Clothing Item" if is_english else "פריט לבוש")
            cat = it.get("category", "")
            color = it.get("color_hex", "")
            tags = ", ".join(it.get("style_tags") or [])
            if is_english:
                item_descs.append(f"- {name} (Category: {cat}, Color: {color}, Style: {tags})")
            else:
                item_descs.append(f"- {name} (קטגוריה: {cat}, צבע: {color}, סגנון: {tags})")

        items_text = "\n".join(item_descs)
        
        if is_english:
            prompt_info = f"\nContext/Occasion: '{user_prompt}'" if user_prompt else ""
            user_content = (
                f"Selected outfit items:\n{items_text}{prompt_info}\n\n"
                "Write a short, natural, human explanation (1-2 concise sentences) in English explaining why these clothes work so well together.\n"
                "Focus on how the cuts and colors complement each other in real life (e.g. relaxed top with structured pants, matching earthy tones).\n"
                "Important: Sound like a real person, not an AI robot. Avoid formal fashion jargon like 'silhouette'. No quotes."
            )
            sys_instruction = (
                "You are a friendly, experienced fashion stylist. "
                "Write a warm, natural, and human 1-2 sentence note in English about why this outfit looks great together. "
                "Talk naturally about the cuts, fit, and color combination like a real stylist talking to a client. "
                "Do NOT use robotic words like 'silhouette'. Do NOT wrap text in quotation marks."
            )
        else:
            prompt_info = f"\nקונטקסט/אירוע: '{user_prompt}'" if user_prompt else ""
            user_content = (
                f"פריטי הלוק הנבחר:\n{items_text}{prompt_info}\n\n"
                "כתוב הסבר קצר (1-2 משפטים קצרים בלבד) בעברית יומיומית, טבעית ואנושית שמסביר למה הפריטים האלה עובדים מעולה יחד.\n"
                "התמקד בהתאמה בין הגזרות (למשל חולצה רפויה עם מכנס ישר/מחמיא) ובשילוב הצבעים.\n"
                "חשוב מאוד:\n"
                "1. אל תשתמש במילה 'צללית' או 'סילואט' (זו שפה רובוטית/מאולצת!).\n"
                "2. דבר בשפה טבעית, זורמת ואנושית כמו חבר/ה שמבין/ה בסטיילינג (למשל: 'החיבור בין הגזרה המשוחררת של החולצה למכנסיים יוצר מראה מאוזן וקליל, והצבעים משתלבים יחד מעולה').\n"
                "3. ללא מרכאות."
            )
            sys_instruction = (
                "אתה סטייליסט אישי שמדבר בגובה העיניים בשפה עברית טבעית, חמה ואנושית. "
                "עליך להסביר ב-1-2 משפטים קצרים בלבד מדוע הפריטים משתלבים יפה מבחינת גזרות וצבעים. "
                "איסור מוחלט: אין להשתמש במילה 'צללית'! השתמש במילים טבעיות כמו 'גזרה', 'שילוב', 'מראה', 'צבעים'. "
                "שמור על ניסוח נקי ללא מרכאות."
            )

        logger.info(f"Generating human fashion rationale in {'English' if is_english else 'Hebrew'} using Gemini API...")
        response = await client.aio.models.generate_content(
            model='gemini-2.5-flash',
            contents=[user_content],
            config=types.GenerateContentConfig(
                system_instruction=sys_instruction,
                temperature=0.6,
            )
        )

        text = response.text.strip() if response and response.text else ""
        if text:
            # Clean any quotation marks wrapped around or within the response
            cleaned_text = text.replace('"', '').replace("'", '').replace("”", '').replace("“", '').replace("״", "").strip()
            
            # Guarantee zero robotic jargon like 'צללית' / 'silhouette' in generated text
            replacements = {
                "הצללית": "המראה",
                "צללית": "גזרה",
                "בצללית": "בגזרה",
                "לצללית": "למראה",
                "צלליות": "גזרות",
                "סילואט": "מראה",
                "silhouettes": "fits",
                "silhouette": "fit",
            }
            for target_word, replacement_word in replacements.items():
                cleaned_text = cleaned_text.replace(target_word, replacement_word)

            return cleaned_text

    except Exception as e:
        logger.warning(f"Gemini outfit rationale generation fallback ({language}): {str(e)}")

    # High-quality natural human fallbacks
    if is_english:
        names = [it.get("name", "garment") for it in items[:2]]
        if len(names) >= 2:
            return f"The fit between the {names[0]} and {names[1]} creates a balanced, comfortable look, with colors that complement each other effortlessly."
        return "The balanced cuts create a comfortable, flattering look, and the colors blend together cleanly and effortlessly."

    names = [it.get("name", "פריט") for it in items[:2]]
    if len(names) >= 2:
        return f"השילוב בין {names[0]} ל-{names[1]} יוצר מראה מאוזן ונוח, והצבעים משתלבים יחד מעולה."
    return "השילוב בין הגזרות יוצר מראה מאוזן ומחמיא, והצבעים משתלבים יחד בצורה נקייה וקלילה."



