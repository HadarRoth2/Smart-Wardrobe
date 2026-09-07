import { apiClient } from '@/services/apiClient';

const FALLBACK_URL = 'http://172.20.10.4:8000';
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

/**
 * Format category keys to clean Hebrew display labels
 */
export function formatCategoryHebrew(cat?: string | null): string {
  if (!cat) return '';
  const map: Record<string, string> = {
    tops: 'חולצות וטופים',
    bottoms: 'מכנסיים וחצאיות',
    shoes: 'נעליים',
    outerwear: 'עליוניות ומעילים',
    one_piece: 'שמלות ואוברולים',
    dresses: 'שמלות',
    accessories: 'אקססוריז',
    bags: 'תיקים',
  };
  return map[cat.toLowerCase()] || cat;
}

/**
 * Format color family names to clean Hebrew display labels
 */
export function formatColorHebrew(col?: string | null): string {
  if (!col) return '';
  const map: Record<string, string> = {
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
  return map[col.toLowerCase()] || col;
}

