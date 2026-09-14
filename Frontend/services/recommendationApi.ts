import { apiClient } from '@/services/apiClient';

export interface OutfitItem {
  id: string;
  name: string;

  category: string;
  color_hex: string;
  image_url: string;
  style_tags?: string[];
}

export interface OutfitRecommendation {
  items: OutfitItem[];
  template_type: string;
  total_score: number;
  edge_score: number;
  relevance_score: number;
  rationale?: string;
}

export interface RecommendationResponse {
  outfits: OutfitRecommendation[];
  count: number;
}export interface GenerateOptions {
  prompt?: string;
  require_outerwear?: boolean;
  top_k?: number;
  styling_context?: any;
  shuffle?: boolean;
  language?: string;
}

/**
 * Calls backend API POST /api/recommendations/generate
 */
export async function generateRecommendations(
  options: GenerateOptions = {}
): Promise<RecommendationResponse> {
  const response = await apiClient('/api/recommendations/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: options.prompt || null,
      require_outerwear: options.require_outerwear ?? false,
      top_k: options.top_k ?? 3,
      styling_context: options.styling_context || null,
      shuffle: options.shuffle ?? false,
      language: options.language || 'he',
    }),
  });
  if (!response.ok) {
    let errorDetail = 'Failed to generate outfit recommendations.';
    try {
      const errData = await response.json();
      if (errData.detail) {
        errorDetail = errData.detail;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export interface ShuffleSlotOptions {
  current_item_ids: string[];
  shuffle_category: string;
  prompt?: string;
  styling_context?: any;
  language?: string;
}

export interface ShuffleSlotResponse {
  replacement_item: OutfitItem;
  total_score: number;
  edge_score: number;
  relevance_score: number;
  rationale: string;
}

/**
 * Calls backend API POST /api/recommendations/shuffle-slot
 */
export async function shuffleOutfitSlot(
  options: ShuffleSlotOptions
): Promise<ShuffleSlotResponse> {
  const response = await apiClient('/api/recommendations/shuffle-slot', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...options,
      language: options.language || 'he',
    }),
  });

  if (!response.ok) {
    let errorDetail = 'Failed to shuffle outfit item slot.';
    try {
      const errData = await response.json();
      if (errData.detail) {
        errorDetail = errData.detail;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export interface FavoriteToggleResponse {
  status: 'added' | 'removed';
  id?: string;
}

export interface FavoriteOutfitResponse {
  id: string;
  items: OutfitItem[];
  total_score: number;
  rationale?: string;
  created_at: string;
}

/**
 * Calls backend API POST /api/recommendations/favorites/toggle
 */
export async function toggleFavoriteOutfit(options: {
  item_ids: string[];
  total_score: number;
  rationale?: string;
}): Promise<FavoriteToggleResponse> {
  const response = await apiClient('/api/recommendations/favorites/toggle', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(options),
  });

  if (!response.ok) {
    let errorDetail = 'Failed to toggle favorite status.';
    try {
      const errData = await response.json();
      if (errData.detail) {
        errorDetail = errData.detail;
      }
    } catch {}
    throw new Error(errorDetail);
  }

  return response.json();
}

/**
 * Calls backend API GET /api/recommendations/favorites
 */
export async function getFavoriteOutfits(): Promise<FavoriteOutfitResponse[]> {
  const response = await apiClient('/api/recommendations/favorites', {
    method: 'GET',
  });

  if (!response.ok) {
    let errorDetail = 'Failed to fetch saved outfits.';
    try {
      const errData = await response.json();
      if (errData.detail) {
        errorDetail = errData.detail;
      }
    } catch {}
    throw new Error(errorDetail);
  }

  return response.json();
}
