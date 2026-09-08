import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, Modal, Image, TextInput, TouchableOpacity, ScrollView, SafeAreaView, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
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

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet" // Modern slide up sheet on iOS
    >
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
          style={styles.keyboardContainer}
        >
          <ScrollView 
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={[styles.header, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
              <Text style={[styles.title, { textAlign }]}>{t.modals.clothingPreview.title}</Text>
              <Text style={[styles.subtitle, { textAlign }]}>{t.addItem.aiProcessingDesc}</Text>
            </View>

            {/* Background-Removed Image Card */}
            <View style={styles.imageCard}>
              <Image 
                source={{ uri: analysisResult.image_url }} 
                style={styles.garmentImage} 
              />
            </View>

            {/* Editable Name Field */}
            <View style={styles.inputSection}>
              <Text style={[styles.sectionLabel, { textAlign }]}>{t.addItem.itemNameLabel}</Text>
              <TextInput
                style={[styles.nameInput, { textAlign }]}
                value={name}
                onChangeText={setName}
                placeholder={t.addItem.itemNamePlaceholder}
                placeholderTextColor="#94A3B8"
              />
            </View>

            {/* Metadata Rows */}
            <View style={styles.metadataSection}>
              <Text style={[styles.sectionLabel, { textAlign }]}>{t.modals.clothingPreview.category}</Text>
              
              <View style={[styles.badgeRow, { flexDirection }]}>
                {/* Category Badge */}
                <View style={[styles.badge, { flexDirection }]}>
                  <Ionicons name="pricetag-outline" size={14} color={colors.primary} style={styles.badgeIcon} />
                  <Text style={styles.badgeText}>{getLocalizedCategory(analysisResult.category, t)}</Text>
                </View>

                {/* Season Badge */}
                <View style={[styles.badge, { flexDirection }]}>
                  <Ionicons name="sunny-outline" size={14} color="#F59E0B" style={styles.badgeIcon} />
                  <Text style={styles.badgeText}>{analysisResult.season}</Text>
                </View>
              </View>

              {/* Color Swatch */}
              <View style={[styles.colorRow, { flexDirection }]}>
                <Text style={styles.colorLabel}>{t.addItem.colorLabel}:</Text>
                <View style={[styles.colorBadge, { flexDirection }]}>
                  <View style={[styles.colorCircle, { backgroundColor: analysisResult.color_hex }]} />
                  <Text style={styles.colorText}>{analysisResult.color_hex.toUpperCase()}</Text>
                </View>
              </View>
            </View>

            {/* Style Tags Container */}
            {analysisResult.style_tags && analysisResult.style_tags.length > 0 && (
              <View style={styles.tagsSection}>
                <Text style={[styles.sectionLabel, { textAlign }]}>{t.addItem.styleTagsLabel}</Text>
                <View style={[styles.tagWrapper, { flexDirection }]}>
                  {analysisResult.style_tags.map((tag, idx) => (
                    <View key={idx} style={styles.tagPill}>
                      <Text style={styles.tagText}>#{tag}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.footer}>
              <TouchableOpacity 
                style={[styles.saveButton, { flexDirection }, isSaving ? styles.buttonDisabled : null]} 
                onPress={() => onConfirm(name)}
                disabled={isSaving}
                activeOpacity={0.8}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" style={styles.buttonIcon} />
                ) : (
                  <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" style={styles.buttonIcon} />
                )}
                <Text style={styles.saveButtonText}>
                  {isSaving ? t.addItem.saving : t.addItem.saveButton}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.discardButton, { flexDirection }, isSaving ? styles.buttonDisabled : null]} 
                onPress={onRetake}
                disabled={isSaving}
                activeOpacity={0.7}
              >
                <Ionicons name="trash-outline" size={20} color="#EF4444" style={styles.buttonIcon} />
                <Text style={styles.discardButtonText}>{t.common.cancel}</Text>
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
    backgroundColor: '#FFFFFF',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 4,
  },
  imageCard: {
    height: 280,
    backgroundColor: '#F8FAFC', // Slate 50 contrast color
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0', // Slate 200 border
    overflow: 'hidden',
  },
  garmentImage: {
    width: '90%',
    height: '90%',
    resizeMode: 'contain',
  },
  inputSection: {
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8', // Slate 400
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  nameInput: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    fontWeight: '500',
  },
  metadataSection: {
    marginBottom: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9', // Slate 100
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  badgeIcon: {
    marginRight: 6,
  },
  badgeText: {
    fontSize: 14,
    color: '#334155', // Slate 700
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  colorLabel: {
    fontSize: 14,
    color: '#475569',
    marginRight: 10,
    fontWeight: '500',
  },
  colorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  colorCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  colorText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  tagsSection: {
    marginBottom: 28,
  },
  tagWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagPill: {
    backgroundColor: '#EEF2F6',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  tagText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  footer: {
    gap: 12,
    marginTop: 8,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  discardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  discardButtonText: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: '700',
  },
  buttonIcon: {
    marginRight: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
