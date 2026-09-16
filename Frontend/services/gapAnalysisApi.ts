import { apiClient } from '@/services/apiClient';

const FALLBACK_URL = 'http://localhost:8000';
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || FALLBACK_URL;

export function resolveImageUrl(url?: string | null): string | null {
  if (!url) return null;
  let fullUrl: string;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    fullUrl = url;
  } else if (url.startsWith('/')) {
    fullUrl = `${API_BASE_URL}${url}`;
  } else {
    fullUrl = `${API_BASE_URL}/${url}`;
  }

  // Append timestamp/version cache-buster for static catalog images so mobile devices invalidate cached bitmaps
  if (fullUrl.includes('/static/catalog/')) {
    const separator = fullUrl.includes('?') ? '&' : '?';
    return `${fullUrl}${separator}cb=20260907_1239`;
  }

  return fullUrl;
}

export interface RecommendationExplanation {

  headline: string;
  explanation: string;
  styling_tip: string;
}

export interface OwnedItemPreview {
  id: string;
  name: string;
  master_category: string;
  color_family: string;
  image_url?: string | null;
  is_rescued_orphan: boolean;
  is_candidate?: boolean;
}

export interface UnlockedOutfit {
  id: string;
  items: OwnedItemPreview[];
  rescued_orphan_count: number;
  has_rescued_orphan: boolean;
  style_vibe?: string;
}

export interface RecommendedAdditionOut {
  candidate_id: string;
  name: string;
  master_category: string;
  sub_category: string;
  color_family: string;
  is_neutral_anchor: boolean;
  image_url?: string | null;
  gap_score: number;
  delta_cliques: number;
  rescued_orphans_count: number;
  completed_existing_items: OwnedItemPreview[];
  unlocked_outfits?: UnlockedOutfit[];
  projected_outfit_combinations_count: number;
  explanation?: RecommendationExplanation | null;
}

export interface OrphanItem {
  item_id: string;
  name: string;
  category: string;
  color_hex: string;
  season?: string;
  image_url: string;
  degree: number;
  valid_3clique_count: number;
  orphan_reason: 'low_degree' | 'no_valid_outfit' | 'isolated_and_no_outfit';
  style_tags?: string[];
}

export interface WardrobeHealthSummary {
  total_owned_items: number;
  total_existing_outfits: number;
  total_orphans: number;
  diversity_score: number;
}

export interface GapAnalysisResponse {
  wardrobe_health: WardrobeHealthSummary;
  orphan_items?: OrphanItem[];
  page: number;
  page_size: number;
  total_candidates: number;
  total_pages: number;
  recommendations: RecommendedAdditionOut[];
}

export interface GapAnalysisQueryParams {
  season?: string;
  target_category?: string;
  target_orphan_id?: string;
  gender?: string;
  sort_by?: 'gap_score' | 'delta_cliques' | 'rescued_orphans';
  order?: 'desc' | 'asc';
  page?: number;
  page_size?: number;
}

/**
 * Fetches wardrobe gap analysis metrics and smart shopping recommendations.
 */
export async function fetchGapAnalysis(
  params: GapAnalysisQueryParams = {}
): Promise<GapAnalysisResponse> {
  const queryParts: string[] = [];

  if (params.season) queryParts.push(`season=${encodeURIComponent(params.season)}`);
  if (params.target_category) queryParts.push(`target_category=${encodeURIComponent(params.target_category)}`);
  if (params.target_orphan_id) queryParts.push(`target_orphan_id=${encodeURIComponent(params.target_orphan_id)}`);
  if (params.gender) queryParts.push(`gender=${encodeURIComponent(params.gender)}`);
  if (params.sort_by) queryParts.push(`sort_by=${encodeURIComponent(params.sort_by)}`);
  if (params.order) queryParts.push(`order=${encodeURIComponent(params.order)}`);
  if (params.page !== undefined) queryParts.push(`page=${params.page}`);
  if (params.page_size !== undefined) queryParts.push(`page_size=${params.page_size}`);

  const queryString = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
  const endpoint = `/api/wardrobe/gap-analysis${queryString}`;

  const response = await apiClient(endpoint, {
    method: 'GET',
  });

  if (!response.ok) {
    let errorDetail = 'Failed to fetch wardrobe gap analysis';
    try {
      const errorJson = await response.json();
      errorDetail = errorJson.detail || errorDetail;
    } catch {
      // Ignored
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export type Language = 'en' | 'he';

/**
 * Format category keys to clean display labels in English or Hebrew
 */
export function formatCategory(cat?: string | null, lang: Language = 'en'): string {
  if (!cat) return '';
  const lower = cat.toLowerCase();

  if (lang === 'he') {
    const mapHe: Record<string, string> = {
      tops: 'חולצות',
      bottoms: 'מכנסיים',
      shoes: 'נעליים',
      outerwear: 'עליוניות',
      one_piece: 'שמלות',
      dresses: 'שמלות',
      accessories: 'אקססוריז',
      bags: 'תיקים',
    };
    return mapHe[lower] || cat;
  }

  const mapEn: Record<string, string> = {
    tops: 'Tops',
    bottoms: 'Bottoms',
    shoes: 'Shoes',
    outerwear: 'Outerwear',
    one_piece: 'Dresses',
    dresses: 'Dresses',
    accessories: 'Accessories',
    bags: 'Bags',
  };
  return mapEn[lower] || (cat.charAt(0).toUpperCase() + cat.slice(1));
}

/**
 * Format category keys to clean Hebrew display labels (backward compatibility)
 */
export function formatCategoryHebrew(cat?: string | null): string {
  return formatCategory(cat, 'he');
}

/**
 * Format color family names to clean display labels in English or Hebrew
 */
export function formatColor(col?: string | null, lang: Language = 'en'): string {
  if (!col) return '';
  const lower = col.toLowerCase();

  if (lang === 'he') {
    const mapHe: Record<string, string> = {
      white: 'לבן',
      black: 'שחור',
      blue: 'כחול',
      navy: 'כחול נייבי',
      beige: 'בז׳',
      cream: 'שמנת',
      gray: 'אפור',
      grey: 'אפור',
      olive: 'ירוק זית',
      green: 'ירוק',
      brown: 'חום',
      camel: 'קאמל',
      red: 'אדום',
      pink: 'ורוד',
      yellow: 'צהוב',
      purple: 'סגול',
      orange: 'כתום',
      neutral: 'ניטרלי',
    };
    return mapHe[lower] || col;
  }

  return col;
}

/**
 * Dictionary of known catalog and closet garment translations from Hebrew to English
 */
const ITEM_NAME_MAP_HE_TO_EN: Record<string, string> = {
  // Tops
  'חולצת פשתן לבנה מכופתרת': 'White Linen Button-Up Shirt',
  'חולצת טי בייסיק לבנה מכותנה': 'White Cotton Crewneck Tee',
  'חולצת ריב שחורה שרוול ארוך': 'Black Ribbed Long-Sleeve Top',
  'סוודר קשמיר רך בצבע בז\'': 'Beige Soft Cashmere Sweater',
  'סוודר קשמיר רך בצבע בז׳': 'Beige Soft Cashmere Sweater',
  'סוודר גולף סרוג בצבע אפור כהה': 'Dark Gray Turtleneck Knit Sweater',
  'גופיית משי סאטן בצבע שמנת': 'Cream Silk Satin Camisole Top',
  'חולצת פסים ברטון כחול-לבן': 'Breton Striped Navy & White Shirt',
  'חולצת פופלין מכופתרת ירוק זית': 'Olive Green Poplin Button-Up Shirt',
  'חולצת אוקספורד מכופתרת לבנה': 'White Oxford Button-Down Shirt',
  'חולצת טי שחורה פרימיום לגבר': 'Premium Black Cotton Crewneck Tee',
  'חולצת פולו כחול נייבי קלאסית': 'Classic Navy Blue Polo Shirt',
  'חולצת ג\'ינס דנים מכופתרת': 'Indigo Denim Western Button-Up Shirt',
  'סוודר צמר מרינו אפור לגבר': 'Heather Gray Merino Wool Sweater',
  'סווטשירט קפוצ\'ון אוברסייז אפור': 'Oversized Heather Gray Fleece Hoodie',
  'חולצת טי יוניסקס בצבע שמנת': 'Off-White Boxy Organic Cotton Tee',
  'חולצת פלנל משבצות יוניסקס': 'Plaid Flannel Overshirt',
  'חולצה לבנה מכופתרת': 'White Button-Up Shirt',
  'חולצת טי לבנה': 'White Basic T-Shirt',
  'חולצה שחורה': 'Black T-Shirt',
  'חולצה מכופתרת שחורה': 'Black Button-Up Shirt',
  'סוודר בז\'': 'Beige Wool Sweater',
  'סוודר בז׳': 'Beige Wool Sweater',
  'סוודר אפור': 'Gray Knit Sweater',
  'גופייה לבנה': 'White Tank Top',
  'גופיה לבנה': 'White Tank Top',

  // Bottoms
  'ג\'ינס כחול קלאסי בגזרה ישרה': 'Classic Blue Straight Leg Jeans',
  'מכנסי אלגנט שחורים מחויטים רחבים': 'Black Wide-Leg Tailored Trousers',
  'חצאית סאטן מידי בצבע שחור': 'Black Satin Midi Slip Skirt',
  'מכנסי צ\'ינו בצבע בז\' קאמל': 'Camel Beige Slim Stretch Chinos',
  'מכנסי צ\'ינו בצבע בז׳ קאמל': 'Camel Beige Slim Stretch Chinos',
  'חצאית ג\'ינס מידי כחולה': 'Blue Denim Midi A-Line Skirt',
  'מכנסי פשתן רחבים בצבע בז\'': 'Beige Relaxed Wide-Leg Linen Pants',
  'מכנסי פשתן רחבים בצבע בז׳': 'Beige Relaxed Wide-Leg Linen Pants',
  'מכנסי דגמ\'ח קרגו בצבע זית': 'Olive Green Relaxed Cargo Pants',
  'מכנסי דגמ״ח קרגו בצבע זית': 'Olive Green Relaxed Cargo Pants',
  'ג\'ינס כחול כהה סלים-פיט לגבר': 'Dark Wash Slim-Fit Indigo Jeans',
  'מכנסי צ\'ינו אלגנטיים בצבע נייבי': 'Navy Blue Tailored Chino Trousers',
  'מכנסי טרנינג יוניסקס אפורים': 'Heather Gray Fleece Joggers',
  'מכנסי פשתן שחורים יוניסקס': 'Black Relaxed Linen Drawstring Pants',
  'מכנסיים שחורים': 'Black Trousers',
  'מכנסיים מחויטים שחורים': 'Black Tailored Trousers',
  'ג\'ינס כחול ישר': 'Classic Blue Straight Jeans',
  'ג\'ינס כחול': 'Blue Denim Jeans',
  'ג\'ינס שחור': 'Black Denim Jeans',
  'מכנסי צ\'ינו בז\'': 'Beige Chinos',

  // Shoes
  'נעלי סניקרס עור לבנות קלאסיות': 'Classic White Leather Low-Top Sneakers',
  'מוקסינים שחורים קלאסיים מעור': 'Black Leather Penny Loafers',
  'נעלי מוקסין שחורות מעור': 'Black Leather Penny Loafers',
  'מגפוני צ\'לסי מעור שחור': 'Black Leather Chelsea Ankle Boots',
  'נעלי עקב בלוק בצבע ניוד-בז\'': 'Nude Beige Block Heel Pumps',
  'נעלי עקב בלוק בצבע ניוד-בז׳': 'Nude Beige Block Heel Pumps',
  'סנדלי רצועות עור שחורות': 'Black Minimalist Leather Strappy Sandals',
  'נעלי אוקספורד חומות מעור לגבר': 'Cognac Brown Leather Oxford Dress Shoes',
  'סניקרס רטרו עור זמש אפורות': 'Heather Gray Suede Retro Sneakers',
  'סניקרס בד קנבס שחורות יוניסקס': 'Black Low-Top Canvas Sneakers',
  'כפכפי עור שקופות / מינימליסטיות': 'Minimalist Nude Leather Slide Sandals',
  'סניקרס לבנות': 'White Leather Sneakers',
  'נעלי סניקרס לבנות': 'White Leather Sneakers',
  'נעלי עקב שחורות': 'Black Stiletto Heels',
  'מגפיים שחורים': 'Black Ankle Boots',
  'נעלי מוקסין': 'Leather Loafers',
  'נעלי אוקספורד חומות': 'Brown Oxford Shoes',

  // Outerwear
  'בלייזר שחור מחויט בגזרה ישרה': 'Black Tailored Single-Breasted Blazer',
  'מעיל טרנץ\' קלאסי בצבע בז\'': 'Classic Beige Double-Breasted Trench Coat',
  'מעיל טרנץ׳ קלאסי בצבע בז׳': 'Classic Beige Double-Breasted Trench Coat',
  'ג\'קט עור שחור קלאסי (בייקר)': 'Black Leather Biker Moto Jacket',
  'ג\'קט ג\'ינס כחול קלאסי': 'Classic Medium Wash Denim Trucker Jacket',
  'מעיל צמר ארוך בצבע קאמל': 'Camel Wool Long Overcoat',
  'קרדיגן סרוג רפוי בצבע שמנת': 'Cream Relaxed Knit Cardigan',
  'ג\'קט עור חום לגבר (בומבר)': 'Vintage Brown Leather Bomber Jacket',
  'מעיל פוך קל משקל שחור לגבר': 'Black Lightweight Packable Puffer Jacket',
  'ג\'קט בלייזר נייבי לגבר': 'Tailored Navy Blue Wool Blazer',
  'ג\'קט עבודה קורדרוי יוניסקס חום': 'Tan Brown Corduroy Chore Worker Jacket',
  'ג\'קט ג\'ינס אוברסייז יוניסקס': 'Oversized Vintage Wash Denim Jacket',
  'מעיל צמר קאמל': 'Camel Wool Long Coat',
  'בלייזר שחור': 'Black Tailored Blazer',
  'מעיל טרנץ\' בז\'': 'Beige Trench Coat',
  'מעיל טרנץ׳ בז׳': 'Beige Trench Coat',
  'ג\'קט ג\'ינס': 'Classic Denim Jacket',
  'קרדיגן שמנת': 'Cream Knit Cardigan',
};

/**
 * Translates and formats an item name appropriately based on language
 */
export function formatItemName(
  name?: string | null,
  lang: Language = 'en',
  category?: string | null,
  color?: string | null
): string {
  if (!name) return '';
  if (lang === 'he') return name;

  // Direct match in dictionary
  const trimmed = name.trim();
  if (ITEM_NAME_MAP_HE_TO_EN[trimmed]) {
    return ITEM_NAME_MAP_HE_TO_EN[trimmed];
  }

  // If already ASCII/English, return as is
  if (/^[A-Za-z0-9\s\-',.()]+$/.test(trimmed)) {
    return trimmed;
  }

  // Common Hebrew component replacement
  let translated = trimmed;
  const wordReplacements: Array<[RegExp, string]> = [
    [/חולצת פשתן/gi, 'Linen Shirt'],
    [/חולצת אוקספורד/gi, 'Oxford Shirt'],
    [/חולצת פולו/gi, 'Polo Shirt'],
    [/חולצת פלנל/gi, 'Flannel Shirt'],
    [/חולצת פופלין/gi, 'Poplin Shirt'],
    [/חולצת טי/gi, 'T-Shirt'],
    [/חולצה מכופתרת/gi, 'Button-Up Shirt'],
    [/חולצה/gi, 'Shirt'],
    [/סווטשירט/gi, 'Sweatshirt'],
    [/סוודר/gi, 'Sweater'],
    [/גופייה|גופיה/gi, 'Tank Top'],
    [/קרדיגן/gi, 'Cardigan'],
    [/בלייזר/gi, 'Blazer'],
    [/מעיל טרנץ['׳]/gi, 'Trench Coat'],
    [/מעיל צמר/gi, 'Wool Coat'],
    [/מעיל פוך/gi, 'Puffer Jacket'],
    [/מעיל/gi, 'Coat'],
    [/ג['׳]קט ג['׳]ינס/gi, 'Denim Jacket'],
    [/ג['׳]קט עור/gi, 'Leather Jacket'],
    [/ג['׳]קט/gi, 'Jacket'],
    [/ג['׳]ינס/gi, 'Jeans'],
    [/מכנסי אלגנט/gi, 'Tailored Trousers'],
    [/מכנסי צ['׳]ינו/gi, 'Chino Pants'],
    [/מכנסי פשתן/gi, 'Linen Pants'],
    [/מכנסי דגמ["״']ח/gi, 'Cargo Pants'],
    [/מכנסי טרנינג/gi, 'Sweatpants'],
    [/מכנסיים|מכנסי/gi, 'Trousers'],
    [/חצאית סאטן/gi, 'Satin Skirt'],
    [/חצאית ג['׳]ינס/gi, 'Denim Skirt'],
    [/חצאית/gi, 'Skirt'],
    [/שמלת/gi, 'Dress'],
    [/שמלה/gi, 'Dress'],
    [/נעלי סניקרס|סניקרס/gi, 'Sneakers'],
    [/נעלי מוקסין|מוקסינים/gi, 'Loafers'],
    [/נעלי עקב/gi, 'Heels'],
    [/נעלי אוקספורד/gi, 'Oxford Shoes'],
    [/נעליים|נעלי/gi, 'Shoes'],
    [/מגפוני צ['׳]לסי|מגפי צ['׳]לסי/gi, 'Chelsea Boots'],
    [/מגפונים|מגפיים/gi, 'Boots'],
    [/סנדלי/gi, 'Sandals'],
    [/כפכפי/gi, 'Slides'],
    [/לבנה|לבן|לבנות/gi, 'White'],
    [/שחורה|שחור|שחורים|שחורות/gi, 'Black'],
    [/כחולה|כחול|כחולים/gi, 'Blue'],
    [/נייבי/gi, 'Navy'],
    [/אפורה|אפור|אפורים/gi, 'Gray'],
    [/בז['׳]/gi, 'Beige'],
    [/שמנת/gi, 'Cream'],
    [/ירוק זית|זית/gi, 'Olive Green'],
    [/ירוקה|ירוק/gi, 'Green'],
    [/חומה|חום|חומים/gi, 'Brown'],
    [/קאמל/gi, 'Camel'],
    [/אדומה|אדום/gi, 'Red'],
    [/ורודה|ורוד/gi, 'Pink'],
    [/מחויט|מחויטת|מחויטים/gi, 'Tailored'],
    [/מכותנה/gi, 'Cotton'],
    [/מעור/gi, 'Leather'],
    [/משי/gi, 'Silk'],
    [/צמר/gi, 'Wool'],
    [/קלאסי|קלאסית|קלאסיים/gi, 'Classic'],
    [/אוברסייז/gi, 'Oversized'],
    [/לגבר/gi, 'For Men'],
    [/יוניסקס/gi, 'Unisex'],
    [/בגזרה ישרה|ישרה|ישר/gi, 'Straight Leg'],
    [/סלים-פיט/gi, 'Slim-Fit'],
  ];

  for (const [pattern, rep] of wordReplacements) {
    translated = translated.replace(pattern, rep);
  }

  // Clean extra spaces
  translated = translated.replace(/\s+/g, ' ').trim();

  // If still containing Hebrew letters, construct structured fallback name
  if (/[\u0590-\u05FF]/.test(translated)) {
    const colStr = color ? formatColor(color, 'en') : '';
    const catStr = category ? formatCategory(category, 'en') : 'Item';
    return `${colStr} ${catStr}`.trim();
  }

  return translated;
}


