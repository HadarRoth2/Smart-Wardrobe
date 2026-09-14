import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { useImagePicker } from '@/hooks/use-image-picker';
import { ImagePickerModal } from '@/components/image-picker-modal';
import { AiProcessingModal } from '@/components/ai-processing-modal';
import { ClothingPreviewModal } from '@/components/clothing-preview-modal';
import { analyzeClothingImage, ClothingAnalysisResponse } from '@/services/clothing-api';
import { createClothingItem } from '@/services/clothesApi';
import { useLanguage } from '@/context/LanguageContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = Math.min(SCREEN_WIDTH - 36, 350);
const CARD_HEIGHT = 290;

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

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  const handleAddItem = async () => {
    if (!selectedImageUri) return;

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setIsAdding(true);
    try {
      const result = await analyzeClothingImage(selectedImageUri);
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

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setIsAdding(true);
    try {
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

  const autoDetectBadge = isRTL
    ? 'מזהה סגנון, צבע וקטגוריה אוטומטית'
    : 'Auto-detects style, color & category';
  const proTipText = isRTL
    ? '✨ לקבלת התוצאה הטובה ביותר: מומלץ להניח את הבגד על משטח שטוח ומואר היטב'
    : '✨ Pro tip: Lay the garment flat on a well-lit, plain surface for best results';

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Elevated 3:4 Studio Viewfinder Showcase Card */}
          <View style={styles.showcaseWrapper}>
            <TouchableOpacity
              style={[
                styles.viewfinderCard,
                selectedImageUri ? styles.viewfinderCardFilled : styles.viewfinderCardEmpty,
                isAdding && styles.viewfinderDisabled,
              ]}
              onPress={() => {
                if (!isAdding) {
                  triggerHaptic();
                  setModalVisible(true);
                }
              }}
              disabled={isAdding}
              activeOpacity={0.92}
            >
              {selectedImageUri ? (
                // Loaded Image View
                <View style={styles.imageWrapper}>
                  <Image
                    source={{ uri: selectedImageUri }}
                    style={styles.previewImage}
                    contentFit="cover"
                    transition={250}
                  />

                  {/* Floating Action Controls */}
                  {!isAdding && (
                    <View style={[styles.floatingControlsRow, { flexDirection }]}>
                      {/* Change Image Button */}
                      <TouchableOpacity
                        style={[styles.floatingChangeBtn, { flexDirection }]}
                        onPress={(e) => {
                          e.stopPropagation();
                          triggerHaptic();
                          setModalVisible(true);
                        }}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name="camera-reverse-outline"
                          size={15}
                          color="#1E1610"
                          style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
                        />
                        <Text style={styles.floatingChangeBtnText}>
                          {isRTL ? 'החלף תמונה' : 'Change'}
                        </Text>
                      </TouchableOpacity>

                      {/* Remove Image Cross */}
                      <TouchableOpacity
                        style={styles.floatingRemoveBtn}
                        onPress={(e) => {
                          e.stopPropagation();
                          triggerHaptic();
                          clearSelectedImage();
                        }}
                        activeOpacity={0.8}
                        accessibilityLabel={t.common.delete}
                      >
                        <Ionicons name="close" size={16} color="#FAF6EE" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : (
                // Empty Viewfinder Studio Placeholder
                <View style={styles.emptyViewfinder}>
                  {/* Viewfinder Decorative Corner Reticles */}
                  <View style={[styles.cornerReticle, styles.cornerTopLeft]} />
                  <View style={[styles.cornerTopRight, styles.cornerReticle]} />
                  <View style={[styles.cornerBottomLeft, styles.cornerReticle]} />
                  <View style={[styles.cornerBottomRight, styles.cornerReticle]} />

                  {/* Central Icon Ring */}
                  <View style={styles.iconRingContainer}>
                    <View style={styles.iconRingCircle}>
                      <Ionicons name="camera-outline" size={32} color="#9E5A38" />
                    </View>
                  </View>

                  {/* Studio Instruction */}
                  <Text style={[styles.viewfinderPromptTitle, { textAlign: 'center' }]}>
                    {isRTL ? 'תצוגה מקדימה של הבגד' : 'Garment Viewfinder'}
                  </Text>
                  <Text style={[styles.viewfinderPromptSubtitle, { textAlign: 'center' }]}>
                    {isRTL ? 'לחץ/י לבחירה או צילום מהיר' : 'Tap to snap or choose photo'}
                  </Text>

                  {/* Auto-Detect Intelligence Badge */}
                  <View style={[styles.autoDetectBadge, { flexDirection }]}>
                    <Ionicons
                      name="sparkles"
                      size={13.5}
                      color="#9E5A38"
                      style={isRTL ? { marginLeft: 5 } : { marginRight: 5 }}
                    />
                    <Text style={styles.autoDetectBadgeText}>{autoDetectBadge}</Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* 3. Action Buttons Section (Clear Visual Hierarchy) */}
          <View style={styles.actionsSection}>
            {selectedImageUri ? (
              <>
                {/* Primary Scan & Analyze Button */}
                <TouchableOpacity
                  style={styles.primaryBtnWrapper}
                  onPress={handleAddItem}
                  disabled={isAdding}
                  activeOpacity={0.88}
                >
                  <LinearGradient
                    colors={['#9E5A38', '#7D4123']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.primaryGradientBtn, { flexDirection }]}
                  >
                    {isAdding ? (
                      <ActivityIndicator size="small" color="#FAF6EE" />
                    ) : (
                      <>
                        <Ionicons
                          name="sparkles"
                          size={18}
                          color="#FAF6EE"
                          style={isRTL ? { marginLeft: 8 } : { marginRight: 8 }}
                        />
                        <Text style={styles.primaryBtnText}>
                          {isRTL ? 'סרוק ונתח בגד' : 'Scan & Analyze Garment'}
                        </Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                {/* Secondary Retake/Change Button */}
                <TouchableOpacity
                  style={[styles.secondaryPillBtn, { flexDirection }]}
                  onPress={() => {
                    triggerHaptic();
                    setModalVisible(true);
                  }}
                  disabled={isAdding}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="images-outline"
                    size={17}
                    color="#1E1610"
                    style={isRTL ? { marginLeft: 6 } : { marginRight: 6 }}
                  />
                  <Text style={styles.secondaryPillBtnText}>
                    {isRTL ? 'בחירת תמונה אחרת' : 'Choose Another Photo'}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {/* Primary Camera Action */}
                <TouchableOpacity
                  style={styles.primaryBtnWrapper}
                  onPress={() => {
                    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
                    captureImageFromCamera();
                  }}
                  activeOpacity={0.88}
                >
                  <LinearGradient
                    colors={['#9E5A38', '#7D4123']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.primaryGradientBtn, { flexDirection }]}
                  >
                    <Ionicons
                      name="camera"
                      size={19}
                      color="#FAF6EE"
                      style={isRTL ? { marginLeft: 8 } : { marginRight: 8 }}
                    />
                    <Text style={styles.primaryBtnText}>
                      {isRTL ? 'צלם עכשיו' : 'Snap Photo Now'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>

                {/* Secondary Gallery Action */}
                <TouchableOpacity
                  style={[styles.secondaryPillBtn, { flexDirection }]}
                  onPress={() => {
                    triggerHaptic();
                    pickImageFromGallery();
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="image-outline"
                    size={18}
                    color="#1E1610"
                    style={isRTL ? { marginLeft: 6 } : { marginRight: 6 }}
                  />
                  <Text style={styles.secondaryPillBtnText}>
                    {isRTL ? 'בחירה מהגלריה' : 'Choose from Gallery'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Pro Photography Tip Box at Bottom */}
          <View style={[styles.proTipCard, { flexDirection }]}>
            <Ionicons
              name="bulb-outline"
              size={18}
              color="#9E5A38"
              style={[
                styles.proTipIcon,
                isRTL ? { marginLeft: 8 } : { marginRight: 8 },
              ]}
            />
            <Text style={[styles.proTipText, { textAlign }]}>{proTipText}</Text>
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Image Source Selection Modal */}
      <ImagePickerModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSelectCamera={captureImageFromCamera}
        onSelectGallery={pickImageFromGallery}
      />

      {/* AI Processing Animation Modal */}
      <AiProcessingModal visible={isAdding} />

      {/* Clothing Preview & Confirmation Modal */}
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
    backgroundColor: '#FAF6EE',
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
  },

  // 1. Viewfinder Showcase Card
  showcaseWrapper: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 16,
  },
  viewfinderCard: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    overflow: 'hidden',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  viewfinderCardEmpty: {
    backgroundColor: '#FAF7F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewfinderCardFilled: {
    backgroundColor: '#FFFFFF',
  },
  viewfinderDisabled: {
    opacity: 0.7,
  },
  emptyViewfinder: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    position: 'relative',
  },

  // Viewfinder Corner Accents
  cornerReticle: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderColor: '#9E5A38',
    opacity: 0.45,
  },
  cornerTopLeft: {
    top: 14,
    left: 14,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 6,
  },
  cornerTopRight: {
    top: 14,
    right: 14,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 6,
  },
  cornerBottomLeft: {
    bottom: 14,
    left: 14,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 6,
  },
  cornerBottomRight: {
    bottom: 14,
    right: 14,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomRightRadius: 6,
  },

  // Icon Ring
  iconRingContainer: {
    marginBottom: 12,
  },
  iconRingCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E8D9CC',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  viewfinderPromptTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1610',
    marginBottom: 3,
  },
  viewfinderPromptSubtitle: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13.5,
    color: '#786F66',
    marginBottom: 14,
  },
  autoDetectBadge: {
    alignItems: 'center',
    backgroundColor: '#F5ECE2',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8DACD',
  },
  autoDetectBadgeText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    color: '#9E5A38',
  },

  // Filled Image Preview View
  imageWrapper: {
    width: '100%',
    height: '100%',
    position: 'relative',
    backgroundColor: '#FFFFFF',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  floatingControlsRow: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  floatingChangeBtn: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 2,
  },
  floatingChangeBtnText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#1E1610',
  },
  floatingRemoveBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(30, 22, 16, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },

  // 3. Action Buttons
  actionsSection: {
    width: '100%',
    maxWidth: CARD_WIDTH,
    gap: 10,
    marginBottom: 16,
  },
  primaryBtnWrapper: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryGradientBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
  },
  primaryBtnText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FAF6EE',
    letterSpacing: 0.2,
  },
  secondaryPillBtn: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  secondaryPillBtnText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1E1610',
  },

  // 4. Pro Tip Card
  proTipCard: {
    width: '100%',
    maxWidth: CARD_WIDTH,
    backgroundColor: '#F5EFE6',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#E8DEC4',
    alignItems: 'center',
  },
  proTipIcon: {
    marginTop: 1,
  },
  proTipText: {
    flex: 1,
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    color: '#6E645A',
    lineHeight: 16.5,
  },
});
