import { Platform } from 'react-native';
import { apiClient } from './apiClient';

export type ClothingStatusType = 'in_wardrobe' | 'in_laundry' | 'donated' | 'archived' | string;

export interface ClothingItem {
  id: string;
  user_id: string;
  name: string;
  category: string;
  color_hex: string;
  season: string;
  style_tags?: string[];
  image_url: string;
  is_in_closet: boolean;
  status?: ClothingStatusType;
  rfid_tag_id?: string | null;
  nfc_uid?: string | null;
  embedding?: number[] | null;
  created_at: string;
}

export type ClothingItemCreate = Omit<ClothingItem, 'id' | 'created_at' | 'user_id'> & {
  user_id?: string;
};

export type ClothingItemUpdate = Partial<
  Omit<ClothingItem, 'id' | 'user_id' | 'created_at'>
>;

export interface ClothingItemFilters {
  category?: string;
  season?: string;
  is_in_closet?: boolean;
  status?: string;
  nfc_uid?: string;
  user_id?: string;
}

/**
 * Helper to handle fetch responses and extract meaningful error details.
 */
async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = `API error (${response.status} ${response.statusText})`;
    try {
      const text = await response.text();
      try {
        const errorData = JSON.parse(text);
        if (errorData?.detail) {
          if (typeof errorData.detail === 'string') {
            errorMessage = errorData.detail;
          } else if (Array.isArray(errorData.detail)) {
            errorMessage = errorData.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join(', ');
          }
        }
      } catch {
        if (text) errorMessage = text;
      }
    } catch {
      // JSON parse failed, keep default statusText
    }
    throw new Error(errorMessage);
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

/**
 * Fetch all clothing items with optional filtering.
 */
export async function fetchClothingItems(
  filters?: ClothingItemFilters
): Promise<ClothingItem[]> {
  const queryParams = new URLSearchParams();

  if (filters?.category && filters.category !== 'All') {
    queryParams.append('category', filters.category);
  }
  if (filters?.season && filters.season !== 'All') {
    queryParams.append('season', filters.season);
  }
  if (typeof filters?.is_in_closet === 'boolean') {
    queryParams.append('is_in_closet', String(filters.is_in_closet));
  }
  if (filters?.user_id) {
    queryParams.append('user_id', filters.user_id);
  }

  const queryString = queryParams.toString();
  const endpoint = `/api/clothes/${queryString ? `?${queryString}` : ''}`;

  const response = await apiClient(endpoint, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  return handleResponse<ClothingItem[]>(response);
}

/**
 * Fetch a single clothing item by UUID.
 */
export async function getClothingItem(id: string): Promise<ClothingItem> {
  const response = await apiClient(`/api/clothes/${id}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  return handleResponse<ClothingItem>(response);
}

/**
 * Create a new clothing item in the wardrobe.
 */
export async function createClothingItem(
  itemData: ClothingItemCreate
): Promise<ClothingItem> {
  const response = await apiClient('/api/clothes/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(itemData),
  });

  return handleResponse<ClothingItem>(response);
}

/**
 * Update an existing clothing item by UUID (e.g. toggle closet status, change category, etc.).
 */
export async function updateClothingItem(
  id: string,
  updates: Partial<ClothingItem>
): Promise<ClothingItem> {
  const response = await apiClient(`/api/clothes/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(updates),
  });

  return handleResponse<ClothingItem>(response);
}

/**
 * Update the status of a clothing item (e.g. 'in_wardrobe' <-> 'in_laundry').
 */
export async function updateClothingStatus(
  id: string,
  status: 'in_wardrobe' | 'in_laundry' | string,
  log_wear: boolean = false
): Promise<ClothingItem> {
  const response = await apiClient(`/api/clothes/${id}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ status, log_wear }),
  });

  return handleResponse<ClothingItem>(response);
}

/**
 * Pair an NFC tag UID with an existing clothing item.
 */
export async function pairNfcTag(
  id: string,
  nfc_uid: string
): Promise<ClothingItem> {
  const response = await apiClient(`/api/clothes/${id}/pair-nfc`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ nfc_uid }),
  });

  return handleResponse<ClothingItem>(response);
}

/**
 * Delete a clothing item by UUID.
 */
export async function deleteClothingItem(
  id: string
): Promise<{ detail: string }> {
  const response = await apiClient(`/api/clothes/${id}`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
    },
  });

  return handleResponse<{ detail: string }>(response);
}

export interface LatestUnpairedTag {
  nfc_uid: string | null;
  seconds_ago: number | null;
  scanned_at: string | null;
}

/**
 * Poll the backend for the most recent unpaired NFC tag scanned at the ESP32 wardrobe station.
 */
export async function getLatestUnpairedNfcTag(): Promise<LatestUnpairedTag> {
  const response = await apiClient('/api/hardware/latest-unpaired', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  return handleResponse<LatestUnpairedTag>(response);
}

/**
 * Clear the latest unpaired tag scan cache from the server.
 */
export async function clearUnpairedNfcTag(nfc_uid?: string): Promise<{ status: string }> {
  const endpoint = nfc_uid ? `/api/hardware/clear-unpaired?nfc_uid=${encodeURIComponent(nfc_uid)}` : '/api/hardware/clear-unpaired';
  const response = await apiClient(endpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
    },
  });

  return handleResponse<{ status: string }>(response);
}

export interface ClothingAnalysisResponse {
  image_url: string;
  name: string;
  category: string;
  color_hex: string;
  season: string;
  style_tags: string[];
  embedding: number[];
}

/**
 * Uploads a local image file URI to the FastAPI backend analyze pipeline.
 * 
 * @param imageUri Local file URI from expo-image-picker
 * @returns Promise<ClothingAnalysisResponse>
 */
export async function analyzeClothingImage(imageUri: string): Promise<ClothingAnalysisResponse> {
  try {
    const filename = imageUri.split('/').pop() || 'clothing_upload.png';

    // Deduce file type from extension
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1] === 'jpg' ? 'jpeg' : match[1]}` : 'image/png';

    // Construct multi-part Form Data payload
    const formData = new FormData();
    try {
      const res = await fetch(imageUri);
      const rawBlob = await res.blob();
      formData.append('file', rawBlob, filename);
    } catch {
      formData.append('file', {
        uri: imageUri,
        name: filename,
        type: type || 'image/jpeg',
      } as any);
    }

    const response = await apiClient('/api/clothes/analyze', {
      method: 'POST',
      body: formData,
      headers: {
        'Accept': 'application/json',
      },
    });

    return handleResponse<ClothingAnalysisResponse>(response);
  } catch (error: any) {
    console.error('Error in analyzeClothingImage service:', error);
    throw error;
  }
}


