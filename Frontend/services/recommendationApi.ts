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
}

export interface GenerateOptions {
  prompt?: string;
  require_outerwear?: boolean;
  top_k?: number;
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
