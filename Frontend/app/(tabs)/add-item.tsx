import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Switch,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';

import { colors } from '@/constants/colors';
import { createClothingItem } from '@/services/clothesApi';

const CATEGORIES = [
  'Tops',
  'Bottoms',
  'Dresses',
  'Outerwear',
  'Shoes',
  'Accessories',
];

const SEASONS = ['All-Season', 'Summer', 'Winter', 'Spring', 'Fall'];

const COLOR_PRESETS = [
  { label: 'Black', hex: '#111827' },
  { label: 'White', hex: '#FFFFFF' },
  { label: 'Blue', hex: '#2563EB' },
  { label: 'Red', hex: '#EF4444' },
  { label: 'Green', hex: '#10B981' },
  { label: 'Beige', hex: '#D4B996' },
  { label: 'Gray', hex: '#6B7280' },
  { label: 'Multi', hex: '#8B5CF6' },
];

const SUGGESTED_TAGS = [
  'Casual',
  'Formal',
  'Work',
  'Streetwear',
  'Minimalist',
  'Evening',
  'Sporty',
  'Vintage',
];

const DEMO_PRESETS = [
  {
    name: 'Classic Denim Jacket',
    category: 'Outerwear',
    color_hex: '#2563EB',
    season: 'Fall',
    style_tags: ['Casual', 'Streetwear'],
    image_url:
      'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=500&q=80',
  },
  {
    name: 'Essential White Tee',
    category: 'Tops',
    color_hex: '#FFFFFF',
    season: 'All-Season',
    style_tags: ['Casual', 'Minimalist'],
    image_url:
      'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&q=80',
  },
  {
    name: 'Performance Running Shoes',
    category: 'Shoes',
    color_hex: '#EF4444',
    season: 'All-Season',
    style_tags: ['Sporty'],
    image_url:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500&q=80',
  },
];

export default function AddItemScreen() {
  const router = useRouter();

  // Form State
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<string>('Tops');
  const [colorHex, setColorHex] = useState<string>('#111827');
  const [season, setSeason] = useState<string>('All-Season');
  const [styleTags, setStyleTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState<string>('');
  const [isInCloset, setIsInCloset] = useState<boolean>(true);

  // UI Status
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isImageProcessing, setIsImageProcessing] = useState<boolean>(false);

  const triggerHaptic = (
    style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
  ) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  /**
   * Reset the form completely
   */
  const handleResetForm = () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setImageUrl(null);
    setName('');
    setCategory('Tops');
    setColorHex('#111827');
    setSeason('All-Season');
    setStyleTags([]);
    setTagInput('');
    setIsInCloset(true);
  };

  /**
   * Pick Image from Gallery using direct async permission request
   */
  const handlePickFromGallery = async () => {
    triggerHaptic();
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        const msg = 'Please allow access to your photo library to choose a clothing item.';
        if (Platform.OS === 'web') {
          window.alert(msg);
        } else {
          Alert.alert('Permission Required', msg);
        }
        return;
      }

      setIsImageProcessing(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageUrl(result.assets[0].uri);
      }
    } catch (err) {
      console.error('Gallery pick error:', err);
      const errMsg = 'Failed to pick image from gallery.';
      if (Platform.OS === 'web') {
        window.alert(errMsg);
      } else {
        Alert.alert('Error', errMsg);
      }
    } finally {
      setIsImageProcessing(false);
    }
  };

  /**
   * Capture photo with camera using direct async permission request
   */
  const handleTakePhoto = async () => {
    triggerHaptic();
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        const msg = 'Please allow camera access to take a photo of your clothing item.';
        if (Platform.OS === 'web') {
          window.alert(msg);
        } else {
          Alert.alert('Permission Required', msg);
        }
        return;
      }

      setIsImageProcessing(true);
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageUrl(result.assets[0].uri);
      }
    } catch (err) {
      console.error('Camera capture error:', err);
      const errMsg = 'Failed to capture photo with camera.';
      if (Platform.OS === 'web') {
        window.alert(errMsg);
      } else {
        Alert.alert('Error', errMsg);
      }
    } finally {
      setIsImageProcessing(false);
    }
  };

  /**
   * Load a demo preset for quick testing
   */
  const handleSelectDemoPreset = (preset: (typeof DEMO_PRESETS)[0]) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setImageUrl(preset.image_url);
    setName(preset.name);
    setCategory(preset.category);
    setColorHex(preset.color_hex);
    setSeason(preset.season);
    setStyleTags(preset.style_tags);
  };

  /**
   * Add a custom or suggested style tag
   */
  const handleAddTag = (tagToAdd?: string) => {
    const rawTag = tagToAdd || tagInput;
    const cleanTag = rawTag.trim();
    if (!cleanTag) return;

    if (styleTags.some((t) => t.toLowerCase() === cleanTag.toLowerCase())) {
      setTagInput('');
      return;
    }

    triggerHaptic();
    setStyleTags((prev) => [...prev, cleanTag]);
    setTagInput('');
  };

  /**
   * Remove a style tag
   */
  const handleRemoveTag = (indexToRemove: number) => {
    triggerHaptic();
    setStyleTags((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  /**
   * Submit item to FastAPI backend
   */
  const handleSaveToCloset = async () => {
    if (!name.trim()) {
      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      if (Platform.OS === 'web') {
        window.alert('Please enter a name for the clothing item.');
      } else {
        Alert.alert('Missing Name', 'Please enter a name for your clothing item.');
      }
      return;
    }

    if (!imageUrl) {
      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      if (Platform.OS === 'web') {
        window.alert('Please select or upload an image.');
      } else {
        Alert.alert('Missing Image', 'Please select an image for your clothing item.');
      }
      return;
    }

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setIsSaving(true);

    try {
      await createClothingItem({
        name: name.trim(),
        category,
        color_hex: colorHex,
        season,
        style_tags: styleTags,
        image_url: imageUrl,
        is_in_closet: isInCloset,
      });

      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);

      const successMessage = `"${name.trim()}" has been saved to your wardrobe!`;
      if (Platform.OS === 'web') {
        window.alert(successMessage);
      } else {
        Alert.alert('Item Added!', successMessage);
      }

      handleResetForm();
      router.push('/(tabs)/closet');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save clothing item';
      if (Platform.OS === 'web') {
        window.alert(`Error: ${msg}`);
      } else {
        Alert.alert('Save Failed', msg);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Add Clothing Item</Text>
            <Text style={styles.headerSubtitle}>
              {imageUrl
                ? 'Review and confirm item details'
                : 'Upload or capture a piece for your smart wardrobe'}
            </Text>
          </View>

          {/* ========================================================================= */}
          {/* STATE 1: Image Selection Dropzone & Upload Actions */}
          {/* ========================================================================= */}
          {!imageUrl ? (
            <View>
              {/* Dropzone Container */}
              <View style={styles.dropzone}>
                <View style={styles.uploadIconCircle}>
                  <Ionicons
                    name="cloud-upload-outline"
                    size={36}
                    color={colors.primary}
                  />
                </View>
                <Text style={styles.dropzoneTitle}>Upload Clothing Item</Text>
                <Text style={styles.dropzoneDescription}>
                  Take a photo or choose an image from your photo library.
                </Text>
              </View>

              {/* Upload Actions */}
              <View style={styles.uploadButtonsContainer}>
                {/* Take Photo */}
                <TouchableOpacity
                  style={styles.primaryActionButton}
                  onPress={handleTakePhoto}
                  disabled={isImageProcessing}
                  activeOpacity={0.8}
                >
                  {isImageProcessing ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <Ionicons
                        name="camera-outline"
                        size={22}
                        color="#FFFFFF"
                        style={styles.buttonIcon}
                      />
                      <Text style={styles.primaryButtonText}>Take Photo</Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Choose from Gallery */}
                <TouchableOpacity
                  style={styles.secondaryActionButton}
                  onPress={handlePickFromGallery}
                  disabled={isImageProcessing}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="image-outline"
                    size={22}
                    color={colors.primary}
                    style={styles.buttonIcon}
                  />
                  <Text style={styles.secondaryButtonText}>Choose from Gallery</Text>
                </TouchableOpacity>
              </View>

              {/* Quick Demo Item Options */}
              <View style={styles.demoSection}>
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>or test with a demo item</Text>
                  <View style={styles.dividerLine} />
                </View>

                <View style={styles.demoCardsRow}>
                  {DEMO_PRESETS.map((preset, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.demoCard}
                      onPress={() => handleSelectDemoPreset(preset)}
                      activeOpacity={0.8}
                    >
                      <Image
                        source={{ uri: preset.image_url }}
                        style={styles.demoImage}
                        contentFit="contain"
                      />
                      <Text style={styles.demoName} numberOfLines={1}>
                        {preset.name}
                      </Text>
                      <Text style={styles.demoCategory}>{preset.category}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          ) : (
            /* ========================================================================= */
            /* STATE 2: Confirmation / Item Metadata Form                                */
            /* ========================================================================= */
            <View style={styles.formContainer}>
              {/* Image Preview Card */}
              <View style={styles.previewCard}>
                <Image
                  source={{ uri: imageUrl }}
                  style={styles.previewImage}
                  contentFit="contain"
                  transition={200}
                />
                <TouchableOpacity
                  style={styles.retakeButton}
                  onPress={handleResetForm}
                  activeOpacity={0.8}
                >
                  <Ionicons name="refresh-outline" size={16} color={colors.textPrimary} />
                  <Text style={styles.retakeButtonText}>Retake / Discard</Text>
                </TouchableOpacity>
              </View>

              {/* Form Input: Item Name */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  Item Name <Text style={styles.requiredStar}>*</Text>
                </Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Classic Denim Jacket, Cashmere Sweater"
                  placeholderTextColor={colors.textSecondary}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
              </View>

              {/* Form Input: Category */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Category</Text>
                <View style={styles.chipRow}>
                  {CATEGORIES.map((cat) => {
                    const isSelected = category === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        style={[
                          styles.chip,
                          isSelected ? styles.chipActive : styles.chipInactive,
                        ]}
                        onPress={() => {
                          triggerHaptic();
                          setCategory(cat);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            isSelected
                              ? styles.chipTextActive
                              : styles.chipTextInactive,
                          ]}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Form Input: Color Swatches & Hex */}
              <View style={styles.inputGroup}>
                <View style={styles.labelWithPreview}>
                  <Text style={styles.inputLabel}>Primary Color</Text>
                  <View style={styles.colorPreviewBadge}>
                    <View
                      style={[
                        styles.colorSwatchPreview,
                        { backgroundColor: colorHex },
                      ]}
                    />
                    <Text style={styles.colorHexCodeText}>{colorHex}</Text>
                  </View>
                </View>

                {/* Preset Color Swatches */}
                <View style={styles.colorSwatchesRow}>
                  {COLOR_PRESETS.map((color) => {
                    const isSelected =
                      colorHex.toLowerCase() === color.hex.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={color.label}
                        style={[
                          styles.colorCircle,
                          { backgroundColor: color.hex },
                          isSelected && styles.colorCircleSelected,
                        ]}
                        onPress={() => {
                          triggerHaptic();
                          setColorHex(color.hex);
                        }}
                        activeOpacity={0.7}
                      >
                        {isSelected && (
                          <Ionicons
                            name="checkmark"
                            size={16}
                            color={color.hex === '#FFFFFF' ? '#111827' : '#FFFFFF'}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Form Input: Season */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Season</Text>
                <View style={styles.chipRow}>
                  {SEASONS.map((s) => {
                    const isSelected = season === s;
                    return (
                      <TouchableOpacity
                        key={s}
                        style={[
                          styles.chip,
                          isSelected ? styles.chipActive : styles.chipInactive,
                        ]}
                        onPress={() => {
                          triggerHaptic();
                          setSeason(s);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            isSelected
                              ? styles.chipTextActive
                              : styles.chipTextInactive,
                          ]}
                        >
                          {s}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Form Input: Style Tags */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Style Tags</Text>

                {/* Input with Add button */}
                <View style={styles.tagInputWrapper}>
                  <TextInput
                    style={styles.tagTextInput}
                    placeholder="Add custom tag (e.g. Vintage, Formal)"
                    placeholderTextColor={colors.textSecondary}
                    value={tagInput}
                    onChangeText={setTagInput}
                    onSubmitEditing={() => handleAddTag()}
                    returnKeyType="done"
                  />
                  <TouchableOpacity
                    style={styles.addTagButton}
                    onPress={() => handleAddTag()}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="add" size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>

                {/* Selected Tag Chips */}
                {styleTags.length > 0 && (
                  <View style={styles.tagsContainer}>
                    {styleTags.map((tag, idx) => (
                      <View key={idx} style={styles.tagBadge}>
                        <Text style={styles.tagBadgeText}>{tag}</Text>
                        <TouchableOpacity
                          onPress={() => handleRemoveTag(idx)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        >
                          <Ionicons
                            name="close-circle"
                            size={16}
                            color={colors.primary}
                            style={styles.tagRemoveIcon}
                          />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}

                {/* Suggested Tag Quick Selectors */}
                <View style={styles.suggestedTagsRow}>
                  <Text style={styles.suggestedLabel}>Suggested: </Text>
                  {SUGGESTED_TAGS.filter((t) => !styleTags.includes(t))
                    .slice(0, 4)
                    .map((sTag) => (
                      <TouchableOpacity
                        key={sTag}
                        style={styles.suggestedChip}
                        onPress={() => handleAddTag(sTag)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.suggestedChipText}>+ {sTag}</Text>
                      </TouchableOpacity>
                    ))}
                </View>
              </View>

              {/* Form Input: In Closet Toggle */}
              <View style={styles.toggleRow}>
                <View style={styles.toggleTextContainer}>
                  <Text style={styles.toggleTitle}>Currently In Closet</Text>
                  <Text style={styles.toggleSubtitle}>
                    Turn off if this item is currently in laundry or storage
                  </Text>
                </View>
                <Switch
                  value={isInCloset}
                  onValueChange={(val) => {
                    triggerHaptic();
                    setIsInCloset(val);
                  }}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {/* Submit Save Button */}
              <View style={styles.submitContainer}>
                <TouchableOpacity
                  style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
                  onPress={handleSaveToCloset}
                  disabled={isSaving}
                  activeOpacity={0.8}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={22}
                        color="#FFFFFF"
                        style={styles.buttonIcon}
                      />
                      <Text style={styles.saveButtonText}>Save to Closet</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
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
    paddingVertical: 44,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 2,
    borderStyle: 'dashed',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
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
  uploadButtonsContainer: {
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
  demoSection: {
    marginTop: 8,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  demoCardsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  demoCard: {
    width: '31%',
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  demoImage: {
    width: '100%',
    height: 70,
    marginBottom: 6,
    borderRadius: 6,
  },
  demoName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  demoCategory: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  formContainer: {
    gap: 18,
  },
  previewCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
  },
  retakeButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    gap: 4,
  },
  retakeButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  inputGroup: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  requiredStar: {
    color: colors.danger,
  },
  textInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.textPrimary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipInactive: {
    backgroundColor: colors.card,
    borderColor: colors.border,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  chipTextInactive: {
    color: colors.textSecondary,
  },
  labelWithPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  colorPreviewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  colorSwatchPreview: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.border,
  },
  colorHexCodeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  colorSwatchesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    paddingVertical: 4,
  },
  colorCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircleSelected: {
    borderColor: colors.primary,
    transform: [{ scale: 1.1 }],
  },
  tagInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tagTextInput: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
  },
  addTagButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  tagBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  tagRemoveIcon: {
    marginLeft: 2,
  },
  suggestedTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  suggestedLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  suggestedChip: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  suggestedChipText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  toggleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  toggleSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  submitContainer: {
    marginTop: 8,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  saveButtonDisabled: {
    opacity: 0.65,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
});
