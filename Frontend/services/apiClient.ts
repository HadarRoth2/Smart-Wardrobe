import { supabase } from '@/services/supabase';

const FALLBACK_URL = 'http://localhost:8000';
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || FALLBACK_URL;

/**
 * Helper to retrieve active Supabase session access token and build Authorization header.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      return {
        'Authorization': `Bearer ${session.access_token}`,
      };
    }
  } catch (err) {
    console.warn('apiClient: Failed to fetch active Supabase auth session token:', err);
  }
  return {};
}

/**
 * Centralized authenticated request wrapper that:
 * 1. Attaches the bearer JWT token automatically.
 * 2. Resolves URLs against EXPO_PUBLIC_API_URL.
 * 3. Handles global 401 Unauthorized errors by signing out the user.
 */
export async function apiClient(
  endpointPath: string,
  options: RequestInit = {}
): Promise<Response> {
  const authHeaders = await getAuthHeaders();
  
  // Format endpoint and URL resolution cleanly
  const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const url = `${API_BASE_URL}${cleanPath}`;

  const mergedOptions: RequestInit = {
    ...options,
    headers: {
      ...options.headers,
      ...authHeaders,
    },
  };

  console.log(`apiClient: Sending authenticated request [${mergedOptions.method || 'GET'}] to: ${url}`);
  
  try {
    const response = await fetch(url, mergedOptions);

    if (response.status === 401) {
      console.warn('apiClient: Received 401 Unauthorized status code. Logging out user...');
      try {
        // signOut will clean SecureStore and trigger AuthGuard redirect back to Login automatically
        await supabase.auth.signOut();
      } catch (err) {
        console.error('apiClient: Failed to sign out on 401:', err);
      }
    }

    return response;
  } catch (netErr: any) {
    console.error(`apiClient: Network request failed for ${url}. Ensure backend is running at ${API_BASE_URL}:`, netErr);
    throw netErr;
  }
}
