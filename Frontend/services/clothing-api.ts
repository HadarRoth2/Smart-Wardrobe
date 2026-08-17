import { Platform } from 'react-native';

export interface ClothingAnalysisResponse {
  image_url: string;
  name: string;
  category: string;
  color_hex: string;
  season: string;
  style_tags: string[];
  embedding: number[];
}

// Map the localhost address appropriately depending on emulator/device platform:
const FALLBACK_URL = Platform.OS === 'web' ? 'http://localhost:8000' : 'http://10.216.110.126:8000';
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || FALLBACK_URL;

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
    if (Platform.OS === 'web') {
      const res = await fetch(imageUri);
      const blob = await res.blob();
      formData.append('file', blob, filename);
    } else {
      formData.append('file', {
        uri: imageUri,
        name: filename,
        type: type || 'image/jpeg',
      } as any);
    }

    console.log(`Sending upload request to: ${API_BASE_URL}/api/clothes/analyze`);

    const response = await fetch(`${API_BASE_URL}/api/clothes/analyze`, {
      method: 'POST',
      body: formData,
      headers: {
        'Accept': 'application/json',
        // Do NOT set Content-Type header manually - fetch automatically generates multipart boundary!
      },
    });

    if (!response.ok) {
      let errorDetail = '';
      try {
        const errorJson = await response.json();
        errorDetail = errorJson.detail || JSON.stringify(errorJson);
      } catch {
        errorDetail = await response.text();
      }
      throw new Error(errorDetail || `API request failed with status code ${response.status}`);
    }

    const result: ClothingAnalysisResponse = await response.json();
    return result;
    
  } catch (error: any) {
    console.error('Error in analyzeClothingImage service:', error);
    throw error;
  }
}
