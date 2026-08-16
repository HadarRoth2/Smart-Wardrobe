import { useState, useEffect } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

export function useImagePicker() {
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [hasLibraryPermission, setHasLibraryPermission] = useState<boolean | null>(null);

  // Check current permissions upon mounting
  useEffect(() => {
    (async () => {
      const cameraStatus = await ImagePicker.getCameraPermissionsAsync();
      const libraryStatus = await ImagePicker.getMediaLibraryPermissionsAsync();
      setHasCameraPermission(cameraStatus.granted);
      setHasLibraryPermission(libraryStatus.granted);
    })();
  }, []);

  // Request camera permission
  const requestCameraPermission = async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    const granted = status === 'granted';
    setHasCameraPermission(granted);
    return granted;
  };

  // Request photo library permission
  const requestLibraryPermission = async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    const granted = status === 'granted';
    setHasLibraryPermission(granted);
    return granted;
  };

  // Select a photo from the local device gallery
  const pickImageFromGallery = async (): Promise<string | null> => {
    let granted = hasLibraryPermission;
    if (!granted) {
      granted = await requestLibraryPermission();
    }

    if (!granted) {
      Alert.alert(
        'Permission Denied',
        'Gallery permissions are required to select clothing items. Please enable library access in your settings.'
      );
      return null;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1], // Square aspect ratio is perfect for catalog items
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setSelectedImageUri(uri);
        return uri;
      }
      return null;
    } catch (error) {
      console.error('Error selecting image from library:', error);
      Alert.alert('Error', 'An error occurred while opening the library.');
      return null;
    }
  };

  // Capture a new photo using the device camera
  const captureImageFromCamera = async (): Promise<string | null> => {
    let granted = hasCameraPermission;
    if (!granted) {
      granted = await requestCameraPermission();
    }

    if (!granted) {
      Alert.alert(
        'Permission Denied',
        'Camera permissions are required to capture clothing items. Please enable camera access in your settings.'
      );
      return null;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setSelectedImageUri(uri);
        return uri;
      }
      return null;
    } catch (error) {
      console.error('Error capturing image from camera:', error);
      Alert.alert('Error', 'An error occurred while opening the camera.');
      return null;
    }
  };

  // Clear current selection
  const clearSelectedImage = () => {
    setSelectedImageUri(null);
  };

  return {
    selectedImageUri,
    pickImageFromGallery,
    captureImageFromCamera,
    clearSelectedImage,
    hasCameraPermission,
    hasLibraryPermission,
  };
}
