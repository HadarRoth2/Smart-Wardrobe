import { Platform } from 'react-native';
import { apiClient } from './apiClient';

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
    
    // Construct multi-part Form Data payload (Compatible with Expo SDK 57 WinterCG standard)
    const formData = new FormData();
    try {
      const res = await fetch(imageUri);
      const blob = await res.blob();
      formData.append('file', blob, filename);
    } catch {
      formData.append('file', {
        uri: imageUri,
        name: filename,
        type: type || 'image/jpeg',
      } as any);
    }

    console.log('Sending upload request to: /api/clothes/analyze');

    const response = await apiClient('/api/clothes/analyze', {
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
        const errorText = await response.text();
        try {
          const errorJson = JSON.parse(errorText);
          errorDetail = errorJson.detail || JSON.stringify(errorJson);
        } catch {
          errorDetail = errorText;
        }
      } catch {
        errorDetail = `API request failed with status code ${response.status}`;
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


