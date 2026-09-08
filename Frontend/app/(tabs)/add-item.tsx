import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
import { useImagePicker } from '@/hooks/use-image-picker';
import { ImagePickerModal } from '@/components/image-picker-modal';
import { AiProcessingModal } from '@/components/ai-processing-modal';
import { ClothingPreviewModal } from '@/components/clothing-preview-modal';
import { analyzeClothingImage, ClothingAnalysisResponse } from '@/services/clothing-api';
import { createClothingItem } from '@/services/clothesApi';
import { useLanguage } from '@/context/LanguageContext';

export default function AddItemScreen() {
  const { t, textAlign, flexDirection, isRTL } = useLanguage();
  const [modalVisible, setModalVisible] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<ClothingAnalysisResponse | null>(null);

  const {
    selectedImageUri,
    pickImageFromGallery,
    captureImageFromCamera,
    clearSelectedImage,
  } = useImagePicker();

  const handleAddItem = async () => {
    if (!selectedImageUri) return;

    setIsAdding(true);
    try {
      console.log('Starting client upload and analysis pipeline...');
      const result = await analyzeClothingImage(selectedImageUri);

      console.log('Garment analyzed successfully:', result);
      setAnalysisResult(result);
    } catch (error: any) {
      console.error('Failed to analyze item:', error);
      Alert.alert(
        `${t.common.error} ❌`,
        error.message || t.addItem.errorMessage
      );
    } finally {
      setIsAdding(false);
    }
  };

  const handleConfirmSave = async (editedName: string) => {
    if (!analysisResult) return;

    setIsAdding(true);
    try {
      console.log('Sending save request to PostgreSQL database...');
      await createClothingItem({
        name: editedName || analysisResult.name,
        category: analysisResult.category,
        color_hex: analysisResult.color_hex,
        season: analysisResult.season,
        style_tags: analysisResult.style_tags,
        image_url: analysisResult.image_url,
        is_in_closet: true,
        embedding: analysisResult.embedding,
      });

      Alert.alert(
        `${t.addItem.successMessage} 👗`,
        `"${editedName || analysisResult.name}"`,
        [
          {
            text: t.common.done,
            style: 'default',
            onPress: () => {
              setAnalysisResult(null);
              clearSelectedImage();
            },
          },
        ]
      );
    } catch (error: any) {
      console.error('Failed to save item to database:', error);
      Alert.alert(
        `${t.common.error} ❌`,
        error.message || t.addItem.errorMessage
      );
    } finally {
      setIsAdding(false);
    }
  };

  const handleDiscardRetake = () => {
    setAnalysisResult(null);
    clearSelectedImage();
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
          <Text style={[styles.headerTitle, { textAlign }]}>{t.addItem.title}</Text>
          <Text style={[styles.headerSubtitle, { textAlign }]}>
            {t.addItem.choosePhotoTitle}
          </Text>
        </View>

        {/* Dashed Border Container / Dropzone Card */}
        <TouchableOpacity
          style={[
            styles.dropzone,
            selectedImageUri ? styles.dropzoneActive : null,
            isAdding ? styles.dropzoneDisabled : null,
          ]}
          onPress={() => !isAdding && setModalVisible(true)}
          disabled={isAdding}
          activeOpacity={0.9}
        >
          {selectedImageUri ? (
            <View style={styles.imageContainer}>
              <Image source={{ uri: selectedImageUri }} style={styles.previewImage} />
              {!isAdding && (
                <TouchableOpacity
                  style={[styles.removeImageButton, isRTL ? { left: 16 } : { right: 16 }]}
                  onPress={(e) => {
                    e.stopPropagation(); // Avoid opening the modal when clicking remove
                    clearSelectedImage();
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={styles.uploadPromptContainer}>
              <View style={styles.uploadIconCircle}>
                <Ionicons name="cloud-upload-outline" size={32} color={colors.primary} />
              </View>
              <Text style={styles.dropzoneTitle}>{t.addItem.choosePhotoTitle}</Text>
              <Text style={styles.dropzoneDescription}>
                {t.modals.imagePicker.subtitle}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Action Buttons Section */}
        <View style={styles.buttonsContainer}>
          {selectedImageUri ? (
            <>
              {/* Add to Closet Button */}
              <TouchableOpacity
                style={[styles.primaryActionButton, { flexDirection }, isAdding ? styles.buttonDisabled : null]}
                onPress={handleAddItem}
                disabled={isAdding}
                activeOpacity={0.8}
              >
                {isAdding ? (
                  <ActivityIndicator size="small" color="#FFFFFF" style={styles.buttonIcon} />
                ) : (
                  <Ionicons
                    name="add-circle-outline"
                    size={22}
                    color="#FFFFFF"
                    style={styles.buttonIcon}
                  />
                )}
                <Text style={styles.primaryButtonText}>
                  {isAdding ? t.addItem.saving : t.addItem.saveButton}
                </Text>
              </TouchableOpacity>

              {/* Change Photo Button */}
              <TouchableOpacity
                style={[styles.secondaryActionButton, { flexDirection }, isAdding ? styles.buttonDisabled : null]}
                onPress={() => setModalVisible(true)}
                disabled={isAdding}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="create-outline"
                  size={22}
                  color={colors.primary}
                  style={styles.buttonIcon}
                />
                <Text style={styles.secondaryButtonText}>{t.modals.imagePicker.title}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* Take Photo Button */}
              <TouchableOpacity
                style={[styles.primaryActionButton, { flexDirection }]}
                onPress={captureImageFromCamera}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="camera-outline"
                  size={22}
                  color="#FFFFFF"
                  style={styles.buttonIcon}
                />
                <Text style={styles.primaryButtonText}>{t.addItem.takePhoto}</Text>
              </TouchableOpacity>

              {/* Choose from Gallery Button */}
              <TouchableOpacity
                style={[styles.secondaryActionButton, { flexDirection }]}
                onPress={pickImageFromGallery}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="image-outline"
                  size={22}
                  color={colors.primary}
                  style={styles.buttonIcon}
                />
                <Text style={styles.secondaryButtonText}>{t.addItem.gallery}</Text>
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

      {/* Modern animated processing loader modal */}
      <AiProcessingModal visible={isAdding} />

      {/* AI preview and tweak screen modal */}
      <ClothingPreviewModal
        visible={analysisResult !== null}
        analysisResult={analysisResult}
        onConfirm={handleConfirmSave}
        onRetake={handleDiscardRetake}
        isSaving={isAdding}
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
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 100,
  },
  header: {
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 4,
  },
  dropzone: {
    borderRadius: 16,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 2,
    borderStyle: 'dashed',
    minHeight: 220,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  dropzoneActive: {
    paddingVertical: 0,
    paddingHorizontal: 0,
    borderStyle: 'solid',
    borderColor: colors.primary,
  },
  dropzoneDisabled: {
    opacity: 0.8,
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
    marginBottom: 16,
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
  },
  dropzoneTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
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
    marginBottom: 28,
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
    shadowOpacity: 0.2,
    shadowRadius: 6,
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
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  buttonDisabled: {
    opacity: 0.6,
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
