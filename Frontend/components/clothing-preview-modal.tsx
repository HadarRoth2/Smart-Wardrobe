import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { ClothingAnalysisResponse } from '@/services/clothing-api';
import { useLanguage } from '@/context/LanguageContext';
import { getLocalizedCategory } from '@/components/outfits/OutfitCollageCanvas';

interface ClothingPreviewModalProps {
  visible: boolean;
  analysisResult: ClothingAnalysisResponse | null;
  onConfirm: (editedName: string) => void;
  onRetake: () => void;
  isSaving?: boolean;
}

export function ClothingPreviewModal({
  visible,
  analysisResult,
  onConfirm,
  onRetake,
  isSaving = false,
}: ClothingPreviewModalProps) {
  const { t, textAlign, flexDirection, isRTL } = useLanguage();
  const [name, setName] = useState('');

  useEffect(() => {
    if (analysisResult) {
      setName(analysisResult.name);
    }
  }, [analysisResult]);

  if (!analysisResult) return null;

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  const cleanTags = (analysisResult.style_tags || [])
    .map((tag) => tag.replace(/^#+/, '').trim())
    .filter(Boolean);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardContainer}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* 1. Header with Close Button */}
            <View style={[styles.headerRow, { flexDirection }]}>
              <View style={styles.headerTextWrapper}>
                <Text style={[styles.title, { textAlign }]}>
                  {t.modals.clothingPreview.title}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeIconBtn}
                onPress={() => {
                  triggerHaptic();
                  onRetake();
                }}
                disabled={isSaving}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={20} color="#1E1610" />
              </TouchableOpacity>
            </View>

            {/* 2. Compact Showcase Image Card */}
            <View style={styles.imageCard}>
              <Image
                source={{ uri: analysisResult.image_url }}
                style={styles.garmentImage}
                contentFit="contain"
                transition={200}
              />
            </View>

            {/* 3. Editable Name Input */}
            <View style={styles.inputSection}>
              <Text style={[styles.sectionLabel, { textAlign }]}>
                {t.addItem.itemNameLabel}
              </Text>
              <TextInput
                style={[styles.nameInput, { textAlign }]}
                value={name}
                onChangeText={setName}
                placeholder={t.addItem.itemNamePlaceholder}
                placeholderTextColor="#A8A29E"
                selectionColor="#9E5A38"
              />
            </View>

            {/* 4. Streamlined Attribute Chips (Category, Season, Color Swatch) */}
            <View style={[styles.attributesRow, { flexDirection }]}>
              {/* Category Pill */}
              <View style={[styles.attributePill, { flexDirection }]}>
                <Ionicons
                  name="pricetag-outline"
                  size={13}
                  color="#9E5A38"
                  style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
                />
                <Text style={styles.attributePillText}>
                  {getLocalizedCategory(analysisResult.category, t)}
                </Text>
              </View>

              {/* Season Pill */}
              {analysisResult.season ? (
                <View style={[styles.attributePill, { flexDirection }]}>
                  <Ionicons
                    name="calendar-outline"
                    size={13}
                    color="#786F66"
                    style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
                  />
                  <Text style={styles.attributePillText}>
                    {analysisResult.season}
                  </Text>
                </View>
              ) : null}

              {/* Circular Color Dot Swatch (No Raw Hex String) */}
              {analysisResult.color_hex ? (
                <View style={[styles.colorSwatchPill, { flexDirection }]}>
                  <View
                    style={[
                      styles.colorDot,
                      { backgroundColor: analysisResult.color_hex },
                    ]}
                  />
                  <Text style={styles.colorSwatchText}>
                    {isRTL ? 'צבע מזוהה' : 'Color'}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* 5. Clean Micro Style Tags */}
            {cleanTags.length > 0 && (
              <View style={[styles.tagsRow, { flexDirection }]}>
                {cleanTags.map((tag, idx) => (
                  <View key={idx} style={styles.microTag}>
                    <Text style={styles.microTagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* 6. Footer Actions (Save & Cancel) */}
            <View style={styles.footer}>
              {/* Primary Save Button */}
              <TouchableOpacity
                style={styles.saveBtnWrapper}
                onPress={() => {
                  triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
                  onConfirm(name);
                }}
                disabled={isSaving}
                activeOpacity={0.88}
              >
                <LinearGradient
                  colors={['#9E5A38', '#7D4123']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.saveGradientBtn, { flexDirection }]}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#FAF6EE" />
                  ) : (
                    <>
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color="#FAF6EE"
                        style={isRTL ? { marginLeft: 8 } : { marginRight: 8 }}
                      />
                      <Text style={styles.saveButtonText}>
                        {t.addItem.saveButton}
                      </Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Secondary Cancel/Discard Button */}
              <TouchableOpacity
                style={[styles.discardBtn, { flexDirection }]}
                onPress={() => {
                  triggerHaptic();
                  onRetake();
                }}
                disabled={isSaving}
                activeOpacity={0.8}
              >
                <Text style={styles.discardBtnText}>{t.common.cancel}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    justifyContent: 'space-between',
  },

  // 1. Header
  headerRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTextWrapper: {
    flex: 1,
  },
  title: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 22,
    fontWeight: '700',
    color: '#1E1610',
    letterSpacing: -0.3,
  },
  closeIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },

  // 2. Showcase Image Card
  imageCard: {
    height: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    overflow: 'hidden',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  garmentImage: {
    width: '92%',
    height: '92%',
  },

  // 3. Editable Name Input
  inputSection: {
    marginBottom: 12,
  },
  sectionLabel: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13,
    fontWeight: '700',
    color: '#786F66',
    marginBottom: 5,
  },
  nameInput: {
    height: 50,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    borderRadius: 14,
    paddingHorizontal: 16,
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 16,
    fontWeight: '600',
    color: '#1E1610',
    backgroundColor: '#FFFFFF',
  },

  // 4. Attribute Chips (Single Row)
  attributesRow: {
    flexWrap: 'wrap',
    gap: 9,
    marginBottom: 12,
    alignItems: 'center',
  },
  attributePill: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  attributePillText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E1610',
  },
  colorSwatchPill: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  colorDot: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.12)',
    marginRight: 7,
  },
  colorSwatchText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13.5,
    fontWeight: '600',
    color: '#786F66',
  },

  // 5. Micro Style Tags
  tagsRow: {
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 14,
  },
  microTag: {
    backgroundColor: '#F5ECE2',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8DACD',
  },
  microTagText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    color: '#9E5A38',
  },

  // 6. Footer Actions
  footer: {
    gap: 9,
    marginTop: 'auto',
  },
  saveBtnWrapper: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  saveGradientBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 14,
  },
  saveButtonText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  discardBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12.5,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  discardBtnText: {
    fontFamily: 'Assistant_700Bold',
    color: '#786F66',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
