import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
import { useImagePicker } from '@/hooks/use-image-picker';
import { ImagePickerModal } from '@/components/image-picker-modal';

export default function AddItemScreen() {
  const [modalVisible, setModalVisible] = useState(false);
  const {
    selectedImageUri,
    pickImageFromGallery,
    captureImageFromCamera,
    clearSelectedImage,
  } = useImagePicker();

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Dashed Border Container / Dropzone Card */}
        <TouchableOpacity 
          style={[styles.dropzone, selectedImageUri ? styles.dropzoneActive : null]}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.9}
        >
          {selectedImageUri ? (
            <View style={styles.imageContainer}>
              <Image source={{ uri: selectedImageUri }} style={styles.previewImage} />
              <TouchableOpacity 
                style={styles.removeImageButton} 
                onPress={(e) => {
                  e.stopPropagation(); // Avoid opening the modal when clicking remove
                  clearSelectedImage();
                }}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.uploadPromptContainer}>
              <View style={styles.uploadIconCircle}>
                <Ionicons name="cloud-upload-outline" size={32} color={colors.primary} />
              </View>
              <Text style={styles.dropzoneTitle}>Upload Clothing Item</Text>
              <Text style={styles.dropzoneDescription}>
                Tap to take a photo or choose an image from your library.
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Action Buttons Section */}
        <View style={styles.buttonsContainer}>
          {selectedImageUri ? (
            <TouchableOpacity 
              style={styles.secondaryActionButton}
              onPress={() => setModalVisible(true)}
              activeOpacity={0.7}
            >
              <Ionicons name="create-outline" size={22} color={colors.primary} style={styles.buttonIcon} />
              <Text style={styles.secondaryButtonText}>Change Photo</Text>
            </TouchableOpacity>
          ) : (
            <>
              {/* Take Photo Button */}
              <TouchableOpacity 
                style={styles.primaryActionButton}
                onPress={captureImageFromCamera}
                activeOpacity={0.8}
              >
                <Ionicons name="camera-outline" size={22} color="#FFFFFF" style={styles.buttonIcon} />
                <Text style={styles.primaryButtonText}>Take Photo</Text>
              </TouchableOpacity>

              {/* Choose from Gallery Button */}
              <TouchableOpacity 
                style={styles.secondaryActionButton}
                onPress={pickImageFromGallery}
                activeOpacity={0.7}
              >
                <Ionicons name="image-outline" size={22} color={colors.primary} style={styles.buttonIcon} />
                <Text style={styles.secondaryButtonText}>Choose from Gallery</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>

      {/* Modern bottom sheet image source selector */}
      <ImagePickerModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSelectCamera={captureImageFromCamera}
        onSelectGallery={pickImageFromGallery}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  dropzone: {
    borderRadius: 16,
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 2,
    borderStyle: 'dashed',
    minHeight: 280,
    overflow: 'hidden',
    // Soft shadow matching fashion design requirements
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  dropzoneActive: {
    paddingVertical: 0,
    paddingHorizontal: 0,
    borderStyle: 'solid',
    borderColor: colors.primary,
  },
  uploadPromptContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  removeImageButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  uploadIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
  },
  dropzoneTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
    color: colors.textPrimary,
  },
  dropzoneDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  buttonsContainer: {
    gap: 12,
  },
  primaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 2,
  },
  secondaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  buttonIcon: {
    marginRight: 8,
  },
});

