import { apiClient } from '@/services/apiClient';

export interface WearLogItem {
  id: string;
  user_id: string;
  clothing_item_id: string;
  outfit_id?: string | null;
  worn_at: string;
  created_at: string;
}

export interface WearLogResponse {
  status: string;
  logged_items_count: number;
  logs: WearLogItem[];
}

export interface UserStyleProfile {
  id: string;
  user_id: string;
  style_category: string;
  centroid_embedding: number[];
  interaction_count: number;
  last_updated_at: string;
}

/**
 * Logs a full outfit wear event (multiple items worn together).
 * Updates wear logs and strengthens user taste profile in background.
 */
export async function logOutfitWear(
  clothingItemIds: string[],
  outfitId?: string,
  styleCategory?: string
): Promise<WearLogResponse> {
  const payload = {
    clothing_item_ids: clothingItemIds,
    outfit_id: outfitId || undefined,
    style_category: styleCategory || undefined,
  };

  const response = await apiClient('/api/personalization/wear-logs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to log outfit wear (${response.status}): ${errorText}`);
  }

  return response.json();
}

/**
 * Logs a single garment wear event.
 */
export async function logSingleItemWear(
  clothingItemId: string,
  styleCategory?: string
): Promise<WearLogResponse> {
  const payload = {
    clothing_item_id: clothingItemId,
    style_category: styleCategory || undefined,
  };

  const response = await apiClient('/api/personalization/wear-logs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to log single item wear (${response.status}): ${errorText}`);
  }

  return response.json();
}

/**
 * Fetches recent wear logs for the authenticated user.
 */
export async function getRecentWearLogs(limit: number = 20): Promise<WearLogItem[]> {
  const response = await apiClient(`/api/personalization/wear-logs?limit=${limit}`, {
    method: 'GET',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to fetch wear logs (${response.status}): ${errorText}`);
  }

  return response.json();
}

/**
 * Fetches all user style profiles (taste centroids).
 */
export async function getUserStyleProfiles(): Promise<UserStyleProfile[]> {
  const response = await apiClient('/api/personalization/profiles', {
    method: 'GET',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to fetch style profiles (${response.status}): ${errorText}`);
  }

  return response.json();
}

export interface InteractionRequest {
  interaction_type: 'like' | 'dislike' | 'save' | 'wear' | 'swap_in' | 'swap_out';
  clothing_item_id?: string;
  outfit_id?: string;
  style_category?: string;
  item_embedding?: number[];
}

export interface InteractionResponse {
  id: string;
  user_id: string;
  interaction_type: string;
  clothing_item_id: string | null;
  outfit_id: string | null;
  style_category: string | null;
  created_at: string;
}

/**
 * Sends a personalization interaction (like, dislike, swap_in, swap_out, wear, save).
 * Updates user style profile centroid and interaction history on the backend.
 */
export async function sendInteraction(data: InteractionRequest): Promise<InteractionResponse> {
  const response = await apiClient('/api/personalization/interactions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to send interaction (${response.status}): ${errorText}`);
  }

  return response.json();
}

