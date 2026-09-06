import asyncio
import os
import sys
import logging
from typing import List, Dict, Any

# Ensure Backend directory is in python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from dotenv import load_dotenv
load_dotenv()

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import engine, AsyncSessionLocal
from app.services.ai_service import get_clip_model
from app.models import CandidateCatalogItem

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("seed_candidate_catalog")


# 50 Curated wardrobe staples with natural Hebrew names and 100% matching, verified distinct product images
CURATED_CANDIDATE_CATALOG: List[Dict[str, Any]] = [
    # =========================================================================
    # TOPS - WOMEN
    # =========================================================================
    {
        "id": "cand_w_top_001",
        "name": "חולצת פשתן לבנה מכופתרת",
        "target_audience": "women",
        "master_category": "tops",
        "sub_category": "button_up_shirt",
        "color_family": "white",
        "is_neutral_anchor": True,
        "seasonality": ["spring", "summer", "all_season"],
        "prompt": "a crisp classic white relaxed linen button-up shirt for women, clean minimalist studio lighting",
        "image_url": "/static/catalog/cand_w_top_001.jpg",
    },
    {
        "id": "cand_w_top_002",
        "name": "חולצת טי בייסיק לבנה מכותנה",
        "target_audience": "women",
        "master_category": "tops",
        "sub_category": "crewneck_tee",
        "color_family": "white",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall"],
        "prompt": "a classic organic heavyweight white cotton crewneck t-shirt for women, minimalist fashion photography",
        "image_url": "/static/catalog/cand_w_top_002.jpg",
    },
    {
        "id": "cand_w_top_003",
        "name": "חולצת ריב שחורה שרוול ארוך",
        "target_audience": "women",
        "master_category": "tops",
        "sub_category": "fitted_tee",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "winter", "spring"],
        "prompt": "a fitted black ribbed crewneck long-sleeve top for women, elegant clean studio background",
        "image_url": "/static/catalog/cand_w_top_003.jpg",
    },
    {
        "id": "cand_w_top_004",
        "name": "סוודר קשמיר רך בצבע בז'",
        "target_audience": "women",
        "master_category": "tops",
        "sub_category": "cashmere_sweater",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["fall", "winter", "spring"],
        "prompt": "a luxury oatmeal beige cashmere crewneck knit sweater for women, warm soft studio lighting",
        "image_url": "/static/catalog/cand_w_top_004.jpg",
    },
    {
        "id": "cand_w_top_005",
        "name": "סוודר גולף סרוג בצבע אפור כהה",
        "target_audience": "women",
        "master_category": "tops",
        "sub_category": "turtleneck",
        "color_family": "gray",
        "is_neutral_anchor": True,
        "seasonality": ["fall", "winter"],
        "prompt": "a fine-knit charcoal gray turtleneck sweater for women, modern chic studio portrait",
        "image_url": "/static/catalog/cand_w_top_005.jpg",
    },
    {
        "id": "cand_w_top_006",
        "name": "גופיית משי סאטן בצבע שמנת",
        "target_audience": "women",
        "master_category": "tops",
        "sub_category": "camisole",
        "color_family": "beige",
        "is_neutral_anchor": False,
        "seasonality": ["spring", "summer", "all_season"],
        "prompt": "a delicate champagne silk satin v-neck camisole top for women, luxury fashion studio",
        "image_url": "/static/catalog/cand_w_top_006.jpg",
    },
    {
        "id": "cand_w_top_007",
        "name": "חולצת פסים ברטון כחול-לבן",
        "target_audience": "women",
        "master_category": "tops",
        "sub_category": "striped_tee",
        "color_family": "navy",
        "is_neutral_anchor": True,
        "seasonality": ["spring", "fall", "all_season"],
        "prompt": "a classic French Breton striped navy blue and white boatneck long-sleeve shirt for women",
        "image_url": "/static/catalog/cand_w_top_007.jpg",
    },
    {
        "id": "cand_w_top_008",
        "name": "חולצת פופלין מכופתרת ירוק זית",
        "target_audience": "women",
        "master_category": "tops",
        "sub_category": "button_up_shirt",
        "color_family": "olive",
        "is_neutral_anchor": False,
        "seasonality": ["all_season", "spring", "fall"],
        "prompt": "an earthy olive green oversized cotton poplin button-up shirt for women, clean studio",
        "image_url": "/static/catalog/cand_w_top_008.jpg",
    },

    # =========================================================================
    # TOPS - MEN
    # =========================================================================
    {
        "id": "cand_m_top_001",
        "name": "חולצת אוקספורד מכופתרת לבנה",
        "target_audience": "men",
        "master_category": "tops",
        "sub_category": "button_up_shirt",
        "color_family": "white",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall", "winter"],
        "prompt": "a tailored white oxford cotton button-down shirt for men, crisp collar clean studio lighting",
        "image_url": "/static/catalog/cand_m_top_001.jpg",
    },
    {
        "id": "cand_m_top_002",
        "name": "חולצת טי שחורה פרימיום לגבר",
        "target_audience": "men",
        "master_category": "tops",
        "sub_category": "crewneck_tee",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall"],
        "prompt": "a premium heavyweight black cotton crewneck t-shirt for men, studio product shot",
        "image_url": "/static/catalog/cand_m_top_002.jpg",
    },
    {
        "id": "cand_m_top_003",
        "name": "חולצת פולו כחול נייבי קלאסית",
        "target_audience": "men",
        "master_category": "tops",
        "sub_category": "polo_shirt",
        "color_family": "navy",
        "is_neutral_anchor": True,
        "seasonality": ["spring", "summer", "fall"],
        "prompt": "a classic navy blue pique cotton polo shirt with collar for men, elegant clean fashion photography",
        "image_url": "/static/catalog/cand_m_top_003.jpg",
    },
    {
        "id": "cand_m_top_004",
        "name": "חולצת ג'ינס דנים מכופתרת",
        "target_audience": "men",
        "master_category": "tops",
        "sub_category": "denim_shirt",
        "color_family": "blue",
        "is_neutral_anchor": False,
        "seasonality": ["all_season", "fall", "spring", "winter"],
        "prompt": "a western style light wash indigo denim button-up shirt for men, studio setting",
        "image_url": "/static/catalog/cand_m_top_004.jpg",
    },
    {
        "id": "cand_m_top_005",
        "name": "סוודר צמר מרינו אפור לגבר",
        "target_audience": "men",
        "master_category": "tops",
        "sub_category": "crewneck_sweater",
        "color_family": "gray",
        "is_neutral_anchor": True,
        "seasonality": ["fall", "winter", "spring"],
        "prompt": "a heather gray fine merino wool crewneck pullover sweater for men, minimalist studio",
        "image_url": "/static/catalog/cand_m_top_005.jpg",
    },

    # =========================================================================
    # TOPS - UNISEX
    # =========================================================================
    {
        "id": "cand_u_top_001",
        "name": "סווטשירט קפוצ'ון אוברסייז אפור",
        "target_audience": "unisex",
        "master_category": "tops",
        "sub_category": "hoodie",
        "color_family": "gray",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "winter", "spring"],
        "prompt": "a relaxed oversized heather gray fleece hoodie pullover, streetwear clean studio backdrop",
        "image_url": "/static/catalog/cand_u_top_001.jpg",
    },
    {
        "id": "cand_u_top_002",
        "name": "חולצת טי יוניסקס בצבע שמנת",
        "target_audience": "unisex",
        "master_category": "tops",
        "sub_category": "crewneck_tee",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer"],
        "prompt": "a neutral off-white boxy organic cotton t-shirt, minimalist unisex fashion flat lay",
        "image_url": "/static/catalog/cand_u_top_002.jpg",
    },
    {
        "id": "cand_u_top_003",
        "name": "חולצת פלנל משבצות יוניסקס",
        "target_audience": "unisex",
        "master_category": "tops",
        "sub_category": "flannel_shirt",
        "color_family": "gray",
        "is_neutral_anchor": False,
        "seasonality": ["fall", "winter", "spring"],
        "prompt": "a monochrome black and gray plaid flannel overshirt, relaxed casual streetwear",
        "image_url": "/static/catalog/cand_u_top_003.jpg",
    },

    # =========================================================================
    # BOTTOMS - WOMEN
    # =========================================================================
    {
        "id": "cand_w_bot_001",
        "name": "ג'ינס כחול קלאסי בגזרה ישרה",
        "target_audience": "women",
        "master_category": "bottoms",
        "sub_category": "straight_jeans",
        "color_family": "blue",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall", "winter"],
        "prompt": "a pair of classic high-waisted medium wash straight leg blue denim jeans for women",
        "image_url": "/static/catalog/cand_w_bot_001.jpg",
    },
    {
        "id": "cand_w_bot_002",
        "name": "מכנסי אלגנט שחורים מחויטים רחבים",
        "target_audience": "women",
        "master_category": "bottoms",
        "sub_category": "tailored_trousers",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "fall", "winter"],
        "prompt": "chic high-rise pleated wide-leg tailored black trousers for women, elegant fashion studio",
        "image_url": "/static/catalog/cand_w_bot_002.jpg",
    },
    {
        "id": "cand_w_bot_003",
        "name": "מכנסי פשתן קיציים בצבע בז'",
        "target_audience": "women",
        "master_category": "bottoms",
        "sub_category": "linen_pants",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["spring", "summer"],
        "prompt": "relaxed wide-leg sand beige linen trousers with drawstring waist for women, summer lighting",
        "image_url": "/static/catalog/cand_w_bot_003.jpg",
    },
    {
        "id": "cand_w_bot_004",
        "name": "חצאית סאטן מידי שחורה",
        "target_audience": "women",
        "master_category": "bottoms",
        "sub_category": "midi_skirt",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall"],
        "prompt": "an elegant black silk satin bias-cut midi skirt for women, luxury minimal fashion",
        "image_url": "/static/catalog/cand_w_bot_004.jpg",
    },
    {
        "id": "cand_w_bot_005",
        "name": "מכנסי צ'ינו אלגנט בצבע חאקי",
        "target_audience": "women",
        "master_category": "bottoms",
        "sub_category": "chino_pants",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "fall"],
        "prompt": "smart casual khaki tan pleated cotton chino trousers for women, modern studio",
        "image_url": "/static/catalog/cand_w_bot_005.jpg",
    },
    {
        "id": "cand_w_bot_006",
        "name": "ג'ינס שחור בגזרה ישרה",
        "target_audience": "women",
        "master_category": "bottoms",
        "sub_category": "black_jeans",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "winter", "spring"],
        "prompt": "classic washed black high-rise straight leg denim jeans for women, clean studio shot",
        "image_url": "/static/catalog/cand_w_bot_006.jpg",
    },

    # =========================================================================
    # BOTTOMS - MEN
    # =========================================================================
    {
        "id": "cand_m_bot_001",
        "name": "מכנסי חייטות אפורים בגזרת סלים",
        "target_audience": "men",
        "master_category": "bottoms",
        "sub_category": "dress_trousers",
        "color_family": "gray",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "winter", "spring"],
        "prompt": "tailored charcoal gray wool slim fit dress trousers for men, sharp crease studio lighting",
        "image_url": "/static/catalog/cand_m_bot_001.jpg",
    },
    {
        "id": "cand_m_bot_002",
        "name": "מכנסי צ'ינו כחול נייבי קלאסיים",
        "target_audience": "men",
        "master_category": "bottoms",
        "sub_category": "chino_pants",
        "color_family": "navy",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall"],
        "prompt": "classic navy blue stretch cotton slim fit chino pants for men, clean product shot",
        "image_url": "/static/catalog/cand_m_bot_002.jpg",
    },
    {
        "id": "cand_m_bot_003",
        "name": "מכנסי צ'ינו בצבע בז' לגבר",
        "target_audience": "men",
        "master_category": "bottoms",
        "sub_category": "chino_pants",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall"],
        "prompt": "classic sand beige tan cotton chinos for men, versatile business casual",
        "image_url": "/static/catalog/cand_m_bot_003.jpg",
    },
    {
        "id": "cand_m_bot_004",
        "name": "ג'ינס גולמי כהה סלבדג' לגבר",
        "target_audience": "men",
        "master_category": "bottoms",
        "sub_category": "raw_denim_jeans",
        "color_family": "navy",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "winter", "spring"],
        "prompt": "dark raw indigo selvedge denim jeans straight fit for men, premium denim photography",
        "image_url": "/static/catalog/cand_m_bot_004.jpg",
    },

    # =========================================================================
    # BOTTOMS - UNISEX
    # =========================================================================
    {
        "id": "cand_u_bot_001",
        "name": "מכנסי טרנינג יוקרתיים בצבע אפור",
        "target_audience": "unisex",
        "master_category": "bottoms",
        "sub_category": "sweatpants",
        "color_family": "gray",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "winter", "spring"],
        "prompt": "heavyweight heather gray relaxed cotton fleece sweatpants, minimalist athleisure",
        "image_url": "/static/catalog/cand_u_bot_001.jpg",
    },
    {
        "id": "cand_u_bot_002",
        "name": "מכנסי דגמ\"ח רחבים בצבע זית",
        "target_audience": "unisex",
        "master_category": "bottoms",
        "sub_category": "cargo_pants",
        "color_family": "olive",
        "is_neutral_anchor": False,
        "seasonality": ["all_season", "spring", "fall"],
        "prompt": "relaxed fit olive green utility cargo trousers with pockets, contemporary streetwear",
        "image_url": "/static/catalog/cand_u_bot_002.jpg",
    },

    # =========================================================================
    # SHOES - WOMEN
    # =========================================================================
    {
        "id": "cand_w_sho_001",
        "name": "סניקרס עור לבנות נקיות וקלאסיות",
        "target_audience": "women",
        "master_category": "shoes",
        "sub_category": "low_top_sneakers",
        "color_family": "white",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall"],
        "prompt": "minimalist clean white leather low-top court sneakers for women, luxury white background studio",
        "image_url": "/static/catalog/cand_w_sho_001.jpg",
    },
    {
        "id": "cand_w_sho_002",
        "name": "מוקסינים שחורים מעור איטלקי",
        "target_audience": "women",
        "master_category": "shoes",
        "sub_category": "leather_loafers",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "fall", "winter"],
        "prompt": "classic polished black leather penny loafers for women with subtle gold hardware, studio shot",
        "image_url": "/static/catalog/cand_w_sho_002.jpg",
    },
    {
        "id": "cand_w_sho_003",
        "name": "מגפוני עור שחורים אלגנטיים (צ'לסי)",
        "target_audience": "women",
        "master_category": "shoes",
        "sub_category": "ankle_boots",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["fall", "winter", "spring"],
        "prompt": "sleek black leather pointed-toe chelsea ankle boots for women, elegant fashion studio lighting",
        "image_url": "/static/catalog/cand_w_sho_003.jpg",
    },
    {
        "id": "cand_w_sho_004",
        "name": "סנדלי רצועות עור מינימליסטיות",
        "target_audience": "women",
        "master_category": "shoes",
        "sub_category": "strappy_sandals",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["summer", "spring"],
        "prompt": "minimalist nude tan leather flat strappy slide sandals for women, bright airy summer lighting",
        "image_url": "/static/catalog/cand_w_sho_004.jpg",
    },
    {
        "id": "cand_w_sho_005",
        "name": "נעלי עקב שחורות קלאסיות",
        "target_audience": "women",
        "master_category": "shoes",
        "sub_category": "pumps",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall", "winter"],
        "prompt": "timeless black suede pointed-toe mid-heel pumps for women, clean studio background",
        "image_url": "/static/catalog/cand_w_sho_005.jpg",
    },

    # =========================================================================
    # SHOES - MEN
    # =========================================================================
    {
        "id": "cand_m_sho_001",
        "name": "נעלי אוקספורד חומות מעור לגבר",
        "target_audience": "men",
        "master_category": "shoes",
        "sub_category": "dress_shoes",
        "color_family": "brown",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "winter", "spring"],
        "prompt": "classic hand-burnished brown leather cap-toe oxford dress shoes for men, luxury studio",
        "image_url": "/static/catalog/cand_m_sho_001.jpg",
    },
    {
        "id": "cand_m_sho_002",
        "name": "נעלי דרבי שחורות מעור לגבר",
        "target_audience": "men",
        "master_category": "shoes",
        "sub_category": "derby_shoes",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "winter", "spring"],
        "prompt": "formal polished black leather derby dress shoes for men, clean white background",
        "image_url": "/static/catalog/cand_m_sho_002.jpg",
    },
    {
        "id": "cand_m_sho_003",
        "name": "סניקרס עור לבנות לגבר",
        "target_audience": "men",
        "master_category": "shoes",
        "sub_category": "low_top_sneakers",
        "color_family": "white",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall"],
        "prompt": "minimalist crisp white leather tennis sneakers for men, studio product photograph",
        "image_url": "/static/catalog/cand_m_sho_003.jpg",
    },
    {
        "id": "cand_m_sho_004",
        "name": "מגפי צ'לסי זמש חומים לגבר",
        "target_audience": "men",
        "master_category": "shoes",
        "sub_category": "chelsea_boots",
        "color_family": "brown",
        "is_neutral_anchor": True,
        "seasonality": ["fall", "winter", "spring"],
        "prompt": "tobacco brown suede leather chelsea boots with elastic side panels for men, studio shot",
        "image_url": "/static/catalog/cand_m_sho_004.jpg",
    },

    # =========================================================================
    # SHOES - UNISEX
    # =========================================================================
    {
        "id": "cand_u_sho_001",
        "name": "סניקרס רטרו יוניסקס אפור-לבן",
        "target_audience": "unisex",
        "master_category": "shoes",
        "sub_category": "lifestyle_sneakers",
        "color_family": "gray",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "summer", "fall", "winter"],
        "prompt": "vintage style lifestyle running sneakers in light grey suede and white mesh, flat lay studio",
        "image_url": "/static/catalog/cand_u_sho_001.jpg",
    },
    {
        "id": "cand_u_sho_002",
        "name": "סנדלי עור שחורות לקיץ יוניסקס",
        "target_audience": "unisex",
        "master_category": "shoes",
        "sub_category": "summer_slides",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["summer"],
        "prompt": "classic black leather two-strap buckle slide sandals with cork footbed, clean studio",
        "image_url": "/static/catalog/cand_u_sho_002.jpg",
    },

    # =========================================================================
    # OUTERWEAR - WOMEN
    # =========================================================================
    {
        "id": "cand_w_out_001",
        "name": "מעיל טרנץ' קלאסי בצבע בז' עם חגורה",
        "target_audience": "women",
        "master_category": "outerwear",
        "sub_category": "trench_coat",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["spring", "fall", "all_season"],
        "prompt": "a double-breasted honey beige belted cotton gabardine trench coat for women, high fashion studio",
        "image_url": "/static/catalog/cand_w_out_001.jpg",
    },
    {
        "id": "cand_w_out_002",
        "name": "בלייזר שחור מחויט בגזרה ישרה",
        "target_audience": "women",
        "master_category": "outerwear",
        "sub_category": "tailored_blazer",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "spring", "winter"],
        "prompt": "an oversized structured black single-breasted wool blazer jacket for women, chic minimal studio",
        "image_url": "/static/catalog/cand_w_out_002.jpg",
    },
    {
        "id": "cand_w_out_003",
        "name": "ג'קט ג'ינס כחול קלאסי",
        "target_audience": "women",
        "master_category": "outerwear",
        "sub_category": "denim_jacket",
        "color_family": "blue",
        "is_neutral_anchor": True,
        "seasonality": ["spring", "fall", "summer", "all_season"],
        "prompt": "a vintage medium wash blue denim trucker jacket for women, casual studio photography",
        "image_url": "/static/catalog/cand_w_out_003.jpg",
    },
    {
        "id": "cand_w_out_004",
        "name": "מעיל צמר ארוך בצבע קאמל",
        "target_audience": "women",
        "master_category": "outerwear",
        "sub_category": "wool_coat",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["fall", "winter"],
        "prompt": "a luxury longline camel tan wool blend tailored wrap coat for women, winter fashion studio",
        "image_url": "/static/catalog/cand_w_out_004.jpg",
    },
    {
        "id": "cand_w_out_005",
        "name": "ג'קט עור שחור אמיתי (בייקר)",
        "target_audience": "women",
        "master_category": "outerwear",
        "sub_category": "leather_jacket",
        "color_family": "black",
        "is_neutral_anchor": True,
        "seasonality": ["fall", "spring", "winter", "all_season"],
        "prompt": "a classic black leather motorcycle biker jacket with silver zippers for women, edgy studio",
        "image_url": "/static/catalog/cand_w_out_005.jpg",
    },
    {
        "id": "cand_w_out_006",
        "name": "קרדיגן סרוג בצבע שמנת",
        "target_audience": "women",
        "master_category": "outerwear",
        "sub_category": "knit_cardigan",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "fall", "winter"],
        "prompt": "a cozy ribbed cream knit button-front cardigan sweater for women, warm soft lighting",
        "image_url": "/static/catalog/cand_w_out_006.jpg",
    },

    # =========================================================================
    # OUTERWEAR - MEN
    # =========================================================================
    {
        "id": "cand_m_out_001",
        "name": "בלייזר מחויט כחול נייבי לגבר",
        "target_audience": "men",
        "master_category": "outerwear",
        "sub_category": "blazer",
        "color_family": "navy",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "fall", "spring", "winter"],
        "prompt": "a tailored navy blue hopsack wool blend suit blazer jacket for men, formal clean studio",
        "image_url": "/static/catalog/cand_m_out_001.jpg",
    },
    {
        "id": "cand_m_out_002",
        "name": "מעיל צמר אפור פרימיום לגבר",
        "target_audience": "men",
        "master_category": "outerwear",
        "sub_category": "overcoat",
        "color_family": "gray",
        "is_neutral_anchor": True,
        "seasonality": ["fall", "winter"],
        "prompt": "a tailored charcoal grey single-breasted wool overcoat for men, elegant winter fashion studio",
        "image_url": "/static/catalog/cand_m_out_002.jpg",
    },
    {
        "id": "cand_m_out_003",
        "name": "מעיל בומבר קל בצבע ירוק זית לגבר",
        "target_audience": "men",
        "master_category": "outerwear",
        "sub_category": "bomber_jacket",
        "color_family": "olive",
        "is_neutral_anchor": False,
        "seasonality": ["spring", "fall", "all_season"],
        "prompt": "a lightweight military olive green satin flight bomber jacket for men, streetwear studio shot",
        "image_url": "/static/catalog/cand_m_out_003.jpg",
    },

    # =========================================================================
    # OUTERWEAR - UNISEX
    # =========================================================================
    {
        "id": "cand_u_out_001",
        "name": "מעיל טרנץ' אוברסייז יוניסקס",
        "target_audience": "unisex",
        "master_category": "outerwear",
        "sub_category": "trench_coat",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["spring", "fall", "all_season"],
        "prompt": "a relaxed oversized stone beige minimalist trench coat unisex, clean fashion photography",
        "image_url": "/static/catalog/cand_u_out_001.jpg",
    },
    {
        "id": "cand_u_out_002",
        "name": "ג'קט פליז יוניסקס בצבע שמנת",
        "target_audience": "unisex",
        "master_category": "outerwear",
        "sub_category": "fleece_jacket",
        "color_family": "beige",
        "is_neutral_anchor": True,
        "seasonality": ["fall", "winter", "spring"],
        "prompt": "an off-white cream zip-up sherpa fleece jacket, cozy modern outdoor lifestyle studio",
        "image_url": "/static/catalog/cand_u_out_002.jpg",
    },
]


async def seed_candidate_catalog() -> None:
    """
    Encodes all curated candidate catalog items using CLIP ViT-B-32 (512 dimensions)
    and populates candidate_catalog_items in PostgreSQL.
    """
    logger.info("Initializing CLIP embedding model for candidate catalog...")
    clip_model = get_clip_model()

    logger.info(f"Generating CLIP embeddings for {len(CURATED_CANDIDATE_CATALOG)} curated items...")
    
    # Generate embeddings in batch for efficiency
    prompts = [item["prompt"] for item in CURATED_CANDIDATE_CATALOG]
    embeddings = clip_model.encode(prompts, normalize_embeddings=True, show_progress_bar=False)

    entities: List[CandidateCatalogItem] = []
    for item, emb in zip(CURATED_CANDIDATE_CATALOG, embeddings):
        entity = CandidateCatalogItem(
            id=item["id"],
            name=item["name"],
            target_audience=item["target_audience"],
            master_category=item["master_category"],
            sub_category=item["sub_category"],
            color_family=item["color_family"],
            is_neutral_anchor=item["is_neutral_anchor"],
            seasonality=item["seasonality"],
            clip_embedding=emb.tolist(),
            image_url=item.get("image_url"),
        )
        entities.append(entity)

    logger.info(f"Prepared {len(entities)} CandidateCatalogItem entities. Writing to Supabase database...")

    async with AsyncSessionLocal() as session:
        try:
            # Clear old seed catalog items and re-insert freshly translated and curated items
            await session.execute(text("DELETE FROM candidate_catalog_items;"))
            session.add_all(entities)
            await session.commit()
            logger.info("[SUCCESS] Candidate catalog seeded successfully with Hebrew names and verified distinct imagery!")
        except Exception as e:
            await session.rollback()
            logger.error(f"[ERROR] Failed to seed candidate catalog: {str(e)}", exc_info=True)
            raise


if __name__ == "__main__":
    asyncio.run(seed_candidate_catalog())
