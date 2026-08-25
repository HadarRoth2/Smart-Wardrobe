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
    
    // 4. Fetch the device coordinates with Balanced accuracy and a 5-second manual timeout
    console.log('LocationService: Fetching device coordinates (accuracy: Balanced, timeout: 5000ms)...');
    
    const locationPromise = Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Location request timed out after 5000ms')), 5000)
    );
    
    const location = await Promise.race([locationPromise, timeoutPromise]);
    
    const { latitude, longitude } = location.coords;
    console.log(`LocationService: Retrieved coordinates: lat=${latitude}, lon=${longitude}`);
    return { latitude, longitude };
    
  } catch (error) {
    // Catch native module errors or timeouts gracefully to prevent application crashes
    console.error('LocationService: Failed to retrieve device location coordinates:', error);
    return null;
  }
}
