import { Platform } from 'react-native';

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
  rfid_tag_id?: string | null;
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
  user_id?: string;
}

// Configurable API base URL with smart fallback for Android emulators vs iOS/Web
const getBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  // Android emulator uses 10.0.2.2 to access host machine's localhost
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000/api';
  }
  // Default to localhost for iOS simulator, web browser, and local dev
  return 'http://localhost:8000/api';
};

export const API_BASE_URL = getBaseUrl();

/**
 * Helper to handle fetch responses and extract meaningful error details.
 */
async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = `API error (${response.status} ${response.statusText})`;
    try {
      const errorData = await response.json();
      if (errorData?.detail) {
        if (typeof errorData.detail === 'string') {
          errorMessage = errorData.detail;
        } else if (Array.isArray(errorData.detail)) {
          errorMessage = errorData.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join(', ');
        }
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
  const url = `${API_BASE_URL}/clothes${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url, {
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
  const response = await fetch(`${API_BASE_URL}/clothes/${id}`, {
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
  const response = await fetch(`${API_BASE_URL}/clothes/`, {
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
  const response = await fetch(`${API_BASE_URL}/clothes/${id}`, {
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
 * Delete a clothing item by UUID.
 */
export async function deleteClothingItem(
  id: string
): Promise<{ detail: string }> {
  const response = await fetch(`${API_BASE_URL}/clothes/${id}`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
    },
  });

  return handleResponse<{ detail: string }>(response);
}
