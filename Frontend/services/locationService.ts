import * as Location from 'expo-location';

/**
 * Checks for foreground location permissions, requests permission if not yet granted,
 * and fetches the current device's GPS coordinates.
 * 
 * Returns { latitude, longitude } if granted and retrieved, otherwise returns null gracefully.
 */
export async function getCurrentCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
  try {
    // 1. Check current permission status
    let { status } = await Location.getForegroundPermissionsAsync();
    
    // 2. Request permission if undetermined / not granted
    if (status !== 'granted') {
      console.log('LocationService: Permission not currently granted. Requesting foreground permissions...');
      const requestRes = await Location.requestForegroundPermissionsAsync();
      status = requestRes.status;
    }
    
    // 3. Return null gracefully if permission is denied or revoked
    if (status !== 'granted') {
      console.warn('LocationService: Foreground location permission was denied by the user.');
      return null;
    }
    
    // 4. Try to fetch the last known position first (fast cached fallback)
    console.log('LocationService: Checking last known position...');
    let location = await Location.getLastKnownPositionAsync();
    
    if (!location) {
      console.log('LocationService: Last known position unavailable. Fetching fresh coordinates...');
      const locationPromise = Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Location request timed out after 5000ms')), 5000)
      );
      
      location = await Promise.race([locationPromise, timeoutPromise]);
    }
    
    if (!location) {
      console.warn('LocationService: No coordinates could be resolved.');
      return null;
    }
    
    const { latitude, longitude } = location.coords;
    console.log(`LocationService: Resolved coordinates: lat=${latitude}, lon=${longitude}`);
    return { latitude, longitude };
    
  } catch (error) {
    // Catch native module errors or timeouts gracefully to prevent application crashes
    console.error('LocationService: Failed to retrieve device location coordinates:', error);
    return null;
  }
}

/**
 * Perform reverse geocoding to resolve a human-readable city name from coordinates.
 */
export async function getCityFromCoordinates(
  latitude: number,
  longitude: number
): Promise<string | null> {
  try {
    const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (geocode && geocode.length > 0) {
      const address = geocode[0];
      return address.city ?? address.subregion ?? address.district ?? address.name ?? null;
    }
    return null;
  } catch (error) {
    console.error('LocationService: Reverse geocoding failed:', error);
    return null;
  }
}
