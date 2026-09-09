"""
Clothing Pair Compatibility Scorer Service.
Computes pairwise edge weight W_edge in [0.0, 1.0] for clothing graph engine.
Optimized for high-performance in-memory graph evaluations (<15ms per 1,000 calculations).
"""

import colorsys
import math
import re
from functools import lru_cache
from typing import Any, Dict, List, Optional, Tuple, Union
import numpy as np

# Pattern indicators set for style_tags check
PATTERN_INDICATORS = frozenset({
    "striped",
    "polka_dot",
    "polkadot",
    "floral",
    "graphic_print",
    "plaid",
    "patterned",
    "pattern",
    "print",
    "dots",
    "stripes",
})

# Neutral color names (case-insensitive)
NEUTRAL_COLOR_NAMES = frozenset({
    "black",
    "white",
    "gray",
    "grey",
    "beige",
    "cream",
    "denim",
    "navy",
    "brown",
    "khaki",
    "ivory",
    "charcoal",
    "tan",
})

# Common neutral color hex strings (normalized uppercase)
NEUTRAL_HEXES = frozenset({
    "#000000", "#FFFFFF", "#808080", "#F5F5DC", "#FFFDD0",
    "#1560BD", "#000080", "#8B4513", "#C0C0C0", "#D3D3D3",
    "#333333", "#F0F0F0", "#E0E0E0", "#A9A9A9", "#2F4F4F"
})


def compute_cosine_similarity(
    vec_a: Optional[Union[List[float], np.ndarray]],
    vec_b: Optional[Union[List[float], np.ndarray]],
) -> float:
    """
    Compute cosine similarity between two 512-d CLIP embedding vectors
    and rescale/normalize from [-1.0, 1.0] to [0.0, 1.0].

    Formula:
        Cosine_Sim(v_A, v_B) = (v_A . v_B) / (||v_A|| * ||v_B||)
        S_semantic = (Cosine_Sim + 1.0) / 2.0
    """
    if vec_a is None or vec_b is None:
        return 0.5

    if isinstance(vec_a, np.ndarray) and isinstance(vec_b, np.ndarray):
        if vec_a.size == 0 or vec_b.size == 0:
            return 0.5
        norm_a = float(np.linalg.norm(vec_a))
        norm_b = float(np.linalg.norm(vec_b))
        if norm_a == 0.0 or norm_b == 0.0:
            return 0.5
        dot_product = float(np.dot(vec_a, vec_b))
        cosine_sim = dot_product / (norm_a * norm_b)
        cosine_sim = max(-1.0, min(1.0, cosine_sim))
        return (cosine_sim + 1.0) / 2.0

    if isinstance(vec_a, (list, tuple)) and isinstance(vec_b, (list, tuple)):
        len_a = len(vec_a)
        len_b = len(vec_b)
        if len_a == 0 or len_b == 0:
            return 0.5

        if hasattr(math, "sumprod"):
            dot_product = math.sumprod(vec_a, vec_b)
            norm_a_sq = math.sumprod(vec_a, vec_a)
            norm_b_sq = math.sumprod(vec_b, vec_b)
        else:
            dot_product = sum(a * b for a, b in zip(vec_a, vec_b))
            norm_a_sq = sum(a * a for a in vec_a)
            norm_b_sq = sum(b * b for b in vec_b)

        if norm_a_sq == 0.0 or norm_b_sq == 0.0:
            return 0.5

        norm_a = math.sqrt(norm_a_sq)
        norm_b = math.sqrt(norm_b_sq)
        cosine_sim = dot_product / (norm_a * norm_b)
        cosine_sim = max(-1.0, min(1.0, cosine_sim))
        return (cosine_sim + 1.0) / 2.0

    arr_a = vec_a if isinstance(vec_a, np.ndarray) else np.asarray(vec_a, dtype=np.float32)
    arr_b = vec_b if isinstance(vec_b, np.ndarray) else np.asarray(vec_b, dtype=np.float32)
    if arr_a.size == 0 or arr_b.size == 0:
        return 0.5
    norm_a = float(np.linalg.norm(arr_a))
    norm_b = float(np.linalg.norm(arr_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.5
    dot_product = float(np.dot(arr_a, arr_b))
    cosine_sim = max(-1.0, min(1.0, dot_product / (norm_a * norm_b)))
    return (cosine_sim + 1.0) / 2.0


@lru_cache(maxsize=2048)
def hex_to_hsv(hex_color: str) -> Tuple[float, float, float]:
    """
    Convert HEX color string (or color name) to HSV tuple:
    (hue_degrees [0.0-360.0], saturation [0.0-1.0], value [0.0-1.0]).
    Cached for high performance.
    """
    if not hex_color or not isinstance(hex_color, str):
        return (0.0, 0.0, 1.0)

    clean_color = hex_color.strip().lower()

    if clean_color in NEUTRAL_COLOR_NAMES:
        if clean_color in ("black", "charcoal"):
            return (0.0, 0.0, 0.0)
        elif clean_color in ("white", "cream", "ivory"):
            return (0.0, 0.0, 1.0)
        elif clean_color in ("gray", "grey"):
            return (0.0, 0.0, 0.5)
        elif clean_color == "navy":
            return (240.0, 1.0, 0.5)
        elif clean_color == "denim":
            return (210.0, 0.7, 0.7)
        elif clean_color in ("beige", "tan", "khaki"):
            return (40.0, 0.2, 0.9)
        elif clean_color == "brown":
            return (30.0, 0.7, 0.5)

    if clean_color.startswith("#"):
        clean_color = clean_color[1:]

    if len(clean_color) == 3:
        clean_color = "".join(c * 2 for c in clean_color)

    if len(clean_color) != 6 or not re.match(r"^[0-9a-fA-F]{6}$", clean_color):
        return (0.0, 0.0, 1.0)

    try:
        r = int(clean_color[0:2], 16) / 255.0
        g = int(clean_color[2:4], 16) / 255.0
        b = int(clean_color[4:6], 16) / 255.0
        h, s, v = colorsys.rgb_to_hsv(r, g, b)
        return (h * 360.0, s, v)
    except Exception:
        return (0.0, 0.0, 1.0)


@lru_cache(maxsize=4096)
def evaluate_color_harmony(hex_a: str, hex_b: str) -> float:
    """
    Evaluate fashion color harmony between two colors.
    Returns S_color score in [0.0, 1.0].
    """
    hue_a, sat_a, val_a = hex_to_hsv(hex_a)
    hue_b, sat_b, val_b = hex_to_hsv(hex_b)

    clean_a = (hex_a or "").strip().lower()
    clean_b = (hex_b or "").strip().lower()

    clean_a_hex = clean_a.upper() if clean_a.startswith("#") else clean_a
    clean_b_hex = clean_b.upper() if clean_b.startswith("#") else clean_b

    def is_neutral(hue: float, sat: float, val: float, raw_str: str) -> bool:
        if raw_str.lower() in NEUTRAL_COLOR_NAMES:
            return True
        if raw_str in NEUTRAL_HEXES:
            return True
        if sat < 0.15 or val < 0.15:
            return True
        return False

    if is_neutral(hue_a, sat_a, val_a, clean_a_hex) or is_neutral(hue_b, sat_b, val_b, clean_b_hex):
        return 1.0

    diff_hue = abs(hue_a - hue_b)
    delta_hue = min(diff_hue, 360.0 - diff_hue)

    if delta_hue <= 20.0:
        return 0.95

    is_earthy_a = 10.0 <= hue_a <= 100.0 and sat_a <= 0.65
    is_earthy_b = 10.0 <= hue_b <= 100.0 and sat_b <= 0.65
    if (sat_a <= 0.40 and sat_b <= 0.40) or (is_earthy_a and is_earthy_b):
        return 0.85

    if sat_a > 0.45 and sat_b > 0.45 and delta_hue >= 120.0:
        return 0.20

    return 0.75


def _has_pattern(tags: Optional[List[str]]) -> bool:
    if not tags:
        return False
    for tag in tags:
        if str(tag).lower().strip() in PATTERN_INDICATORS:
            return True
    return False


def evaluate_pattern_compatibility(
    tags_a: Optional[List[str]], tags_b: Optional[List[str]]
) -> float:
    """
    Evaluate pattern & texture compatibility based on style tags.
    """
    has_pattern_a = _has_pattern(tags_a)
    has_pattern_b = _has_pattern(tags_b)

    if has_pattern_a and has_pattern_b:
        return 0.20
    elif has_pattern_a != has_pattern_b:
        return 1.0
    else:
        return 0.95


def compute_semantic_score(
    vec_a: Optional[Union[List[float], np.ndarray]],
    vec_b: Optional[Union[List[float], np.ndarray]],
) -> float:
    """
    Compute semantic compatibility score between two clothing embeddings using
    the trained PyTorch Compatibility Scorer model.
    Falls back to rescaled cosine similarity if model is unavailable or vectors invalid.
    """
    if vec_a is None or vec_b is None:
        return 0.5

    try:
        from app.ml.compatibility_model import get_compatibility_manager
        return get_compatibility_manager().predict_pair(vec_a, vec_b)
    except Exception:
        return compute_cosine_similarity(vec_a, vec_b)


# Style archetypes and formality keywords
SPORTY_KEYWORDS = frozenset({
    "sport", "sporty", "sports", "activewear", "gym", "athletic", "running", "workout",
    "leggings", "tights", "sweatpants", "tracksuit", "sneakers_running", "hoodie_workout",
    "טייץ", "טרנינג", "אימון", "ספורט", "ריצה", "כושר", "ספורטיבי", "ריצה"
})

FORMAL_KEYWORDS = frozenset({
    "formal", "elegant", "evening", "cocktail", "black_tie", "business_formal",
    "heels", "pumps", "stiletto", "oxford", "derby", "evening_dress", "gown",
    "suit_pants", "tuxedo", "silk_skirt", "dress_shoes",
    "עקב", "ערב", "אלגנט", "מחויט", "חליפה", "מסיבה", "שמלת ערב", "אוקספורד", "דרבי"
})

SMART_CASUAL_KEYWORDS = frozenset({
    "smart_casual", "business_casual", "office", "work", "tailored", "chic",
    "loafers", "blazer", "chino", "trousers", "button_up", "midi_skirt", "trench",
    "מוקסינים", "בלייזר", "צ'ינו", "מכופתרת", "טרנץ'", "חצי אלגנט"
})

CASUAL_KEYWORDS = frozenset({
    "casual", "streetwear", "everyday", "relaxed", "basic",
    "jeans", "denim", "t_shirt", "tee", "sneakers", "hoodie", "cargo",
    "ג'ינס", "חולצת טי", "טישירט", "סניקרס", "יומיומי", "דגמ\"ח", "קז'ואל"
})


def extract_style_vibe(item: Dict[str, Any]) -> str:
    """
    Determines primary style vibe: 'sporty', 'formal', 'smart_casual', 'casual', or 'neutral'.
    """
    text_corpus = (
        str(item.get("name", "")) + " " +
        str(item.get("sub_category", "")) + " " +
        str(item.get("category", "")) + " " +
        " ".join(str(t) for t in item.get("style_tags", []))
    ).lower()

    if any(k in text_corpus for k in SPORTY_KEYWORDS):
        return "sporty"
    if any(k in text_corpus for k in FORMAL_KEYWORDS):
        return "formal"
    if any(k in text_corpus for k in SMART_CASUAL_KEYWORDS):
        return "smart_casual"
    if any(k in text_corpus for k in CASUAL_KEYWORDS):
        return "casual"
    return "neutral"


def can_connect_styles(item_a: Dict[str, Any], item_b: Dict[str, Any]) -> bool:
    """
    Checks whether two items can be paired without a catastrophic style/formality clash.
    For example: Strictly prohibits pairing sporty leggings/tights with formal high heels.
    """
    vibe_a = extract_style_vibe(item_a)
    vibe_b = extract_style_vibe(item_b)

    # Catastrophic clash: Sporty/activewear + Formal/evening
    if (vibe_a == "sporty" and vibe_b == "formal") or (vibe_a == "formal" and vibe_b == "sporty"):
        return False

    return True


def evaluate_style_compatibility(item_a: Dict[str, Any], item_b: Dict[str, Any]) -> float:
    """
    Evaluate style & formality harmony between two items in [0.0, 1.0].
    """
    if not can_connect_styles(item_a, item_b):
        return 0.0

    vibe_a = extract_style_vibe(item_a)
    vibe_b = extract_style_vibe(item_b)

    if vibe_a == vibe_b and vibe_a != "neutral":
        return 1.0
    if vibe_a == "neutral" or vibe_b == "neutral":
        return 0.90
    if (vibe_a == "smart_casual" and vibe_b in ("casual", "formal")) or \
       (vibe_b == "smart_casual" and vibe_a in ("casual", "formal")):
        return 0.85
    if (vibe_a == "casual" and vibe_b == "sporty") or (vibe_b == "casual" and vibe_a == "sporty"):
        return 0.80

    return 0.70


def calculate_edge_weight(item_a: Dict[str, Any], item_b: Dict[str, Any]) -> float:
    """
    Calculate composite edge weight W_edge between two clothing items.

    Formula:
        W_edge = 0.35 * S_semantic + 0.30 * S_style + 0.20 * S_color + 0.15 * S_pattern

    Returns float rounded to 4 decimal places, clamped within [0.0, 1.0].
    """
    if not can_connect_styles(item_a, item_b):
        return 0.0

    # High performance embedding cache on item dict
    vec_a = item_a.get("_np_embedding")
    if vec_a is None:
        raw_a = item_a.get("embedding")
        if raw_a is not None:
            vec_a = raw_a if isinstance(raw_a, np.ndarray) else np.asarray(raw_a, dtype=np.float32)
            item_a["_np_embedding"] = vec_a

    vec_b = item_b.get("_np_embedding")
    if vec_b is None:
        raw_b = item_b.get("embedding")
        if raw_b is not None:
            vec_b = raw_b if isinstance(raw_b, np.ndarray) else np.asarray(raw_b, dtype=np.float32)
            item_b["_np_embedding"] = vec_b

    # High performance pattern status cache on item dict
    has_p_a = item_a.get("_has_pattern")
    if has_p_a is None:
        has_p_a = _has_pattern(item_a.get("style_tags"))
        item_a["_has_pattern"] = has_p_a

    has_p_b = item_b.get("_has_pattern")
    if has_p_b is None:
        has_p_b = _has_pattern(item_b.get("style_tags"))
        item_b["_has_pattern"] = has_p_b

    s_semantic = compute_semantic_score(vec_a, vec_b)
    s_style = evaluate_style_compatibility(item_a, item_b)
    s_color = evaluate_color_harmony(item_a.get("color_hex", ""), item_b.get("color_hex", ""))

    if has_p_a and has_p_b:
        s_pattern = 0.20
    elif has_p_a != has_p_b:
        s_pattern = 1.0
    else:
        s_pattern = 0.95

    w_edge = 0.35 * s_semantic + 0.30 * s_style + 0.20 * s_color + 0.15 * s_pattern
    clamped_weight = min(1.0, max(0.0, w_edge))
    return round(clamped_weight, 4)


def calculate_edge_weights_batch(
    pairs: List[Tuple[Dict[str, Any], Dict[str, Any]]]
) -> List[float]:
    """
    Calculate composite edge weights W_edge for a batch of item pairs efficiently
    using vectorized PyTorch ML model batch prediction.
    SCRUM-126 & SCRUM-127
    """
    if not pairs:
        return []

    vecs_a = []
    vecs_b = []
    valid_pair_indices = []

    for idx, (item_a, item_b) in enumerate(pairs):
        vec_a = item_a.get("_np_embedding")
        if vec_a is None:
            raw_a = item_a.get("embedding")
            if raw_a is not None:
                vec_a = raw_a if isinstance(raw_a, np.ndarray) else np.asarray(raw_a, dtype=np.float32)
                item_a["_np_embedding"] = vec_a

        vec_b = item_b.get("_np_embedding")
        if vec_b is None:
            raw_b = item_b.get("embedding")
            if raw_b is not None:
                vec_b = raw_b if isinstance(raw_b, np.ndarray) else np.asarray(raw_b, dtype=np.float32)
                item_b["_np_embedding"] = vec_b

        if vec_a is not None and vec_b is not None:
            vecs_a.append(vec_a)
            vecs_b.append(vec_b)
            valid_pair_indices.append(idx)

    scores_dict: Dict[int, float] = {}
    if vecs_a:
        try:
            from app.ml.compatibility_model import get_compatibility_manager
            arr_scores = get_compatibility_manager().predict_batch(vecs_a, vecs_b)
            for pair_idx, score in zip(valid_pair_indices, arr_scores):
                scores_dict[pair_idx] = float(score)
        except Exception:
            pass

    results: List[float] = []
    for idx, (item_a, item_b) in enumerate(pairs):
        if not can_connect_styles(item_a, item_b):
            results.append(0.0)
            continue

        if idx in scores_dict:
            s_semantic = scores_dict[idx]
        else:
            vec_a = item_a.get("_np_embedding")
            vec_b = item_b.get("_np_embedding")
            s_semantic = compute_cosine_similarity(vec_a, vec_b)

        has_p_a = item_a.get("_has_pattern")
        if has_p_a is None:
            has_p_a = _has_pattern(item_a.get("style_tags"))
            item_a["_has_pattern"] = has_p_a

        has_p_b = item_b.get("_has_pattern")
        if has_p_b is None:
            has_p_b = _has_pattern(item_b.get("style_tags"))
            item_b["_has_pattern"] = has_p_b

        s_style = evaluate_style_compatibility(item_a, item_b)
        s_color = evaluate_color_harmony(item_a.get("color_hex", ""), item_b.get("color_hex", ""))

        if has_p_a and has_p_b:
            s_pattern = 0.20
        elif has_p_a != has_p_b:
            s_pattern = 1.0
        else:
            s_pattern = 0.95

        w_edge = 0.35 * s_semantic + 0.30 * s_style + 0.20 * s_color + 0.15 * s_pattern
        clamped_weight = min(1.0, max(0.0, w_edge))
        results.append(round(clamped_weight, 4))

    return results

