import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { ClothingItem, updateClothingStatus, deleteClothingItem } from '@/services/clothesApi';
import { logSingleItemWear } from '@/services/personalizationApi';
import { useLanguage } from '@/context/LanguageContext';
import { getLocalizedCategory } from '@/components/outfits/OutfitCollageCanvas';
import { NfcPairingModal } from '@/components/NfcPairingModal';

interface ItemDetailModalProps {
  visible: boolean;
  item: ClothingItem | null;
  onClose: () => void;
  onStatusUpdated?: (updatedItem: ClothingItem) => void;
  onItemDeleted?: (deletedId: string) => void;
  onLogWear?: (item: ClothingItem) => void;
  isLoggedWear?: boolean;
}

export function ItemDetailModal({
  visible,
  item,
  onClose,
  onStatusUpdated,
  onItemDeleted,
  onLogWear,
  isLoggedWear = false,
}: ItemDetailModalProps) {
  const { t, isRTL, textAlign, flexDirection } = useLanguage();

  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [isLoggingWear, setIsLoggingWear] = useState<boolean>(false);
  const [isNfcModalVisible, setIsNfcModalVisible] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  if (!item) return null;

  const isLaundry = item.status === 'in_laundry' || item.is_in_closet === false;

  const handleNfcPairSuccess = (updatedItem: ClothingItem) => {
    if (onStatusUpdated) {
      onStatusUpdated(updatedItem);
    }
    showToast(t.modals.nfcPairing.successToast);
  };

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Medium) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  /**
   * Handle Manual Status Toggle (In Wardrobe <-> In Laundry) - 0ms Instant Optimistic Switch
   */
  const handleToggleStatus = () => {
    const newStatus = isLaundry ? 'in_wardrobe' : 'in_laundry';
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);

    const updatedItemOptimistic: ClothingItem = {
      ...item,
      status: newStatus,
      is_in_closet: newStatus === 'in_wardrobe',
    };

    // 1. Immediately notify parent (updates closet list and selected item in 0ms)
    if (onStatusUpdated) {
      onStatusUpdated(updatedItemOptimistic);
    }

    // 2. Send update to server in background
    updateClothingStatus(item.id, newStatus, false)
      .then((serverUpdated) => {
        if (onStatusUpdated) {
          onStatusUpdated(serverUpdated);
        }
        const successMsg =
          newStatus === 'in_laundry'
            ? t.modals.clothingPreview.movedToLaundrySuccess
            : t.modals.clothingPreview.returnedToWardrobeSuccess;
        showToast(successMsg);
      })
      .catch((err) => {
        // Revert on error
        if (onStatusUpdated) {
          onStatusUpdated(item);
        }
        const msg = err instanceof Error ? err.message : t.common.error;
        Alert.alert(t.common.error, msg);
      });
  };

  /**
   * Log wear event
   */
  const handleLogWear = async () => {
    if (isLoggingWear || isLoggedWear || isLaundry) return;

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setIsLoggingWear(true);

    try {
      await logSingleItemWear(item.id);
      if (onLogWear) {
        onLogWear(item);
      }
      showToast(t.closet.itemCard.wornSuccess);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.common.error;
      Alert.alert(t.common.error, msg);
    } finally {
      setIsLoggingWear(false);
    }
  };

  /**
   * Delete item with confirmation
   */
  const handleDelete = () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);

    Alert.alert(
      t.modals.clothingPreview.deleteConfirm,
      `${t.modals.clothingPreview.deleteConfirmDesc} (${item.name})`,
      [
        {
          text: t.common.cancel,
          style: 'cancel',
        },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              await deleteClothingItem(item.id);
              if (onItemDeleted) {
                onItemDeleted(item.id);
              }
              onClose();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : t.common.error;
              Alert.alert(t.common.error, msg);
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  // Clean tags without '#' prefix
  const cleanTags = (item.style_tags || []).map((tag) => tag.replace(/^#+/, '').trim()).filter(Boolean);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Full-Width Editorial Hero Image Showcase */}
          <View style={[styles.heroCard, isLaundry && styles.heroCardLaundry]}>
            <Image
              source={{ uri: item.image_url }}
              style={[styles.heroImage, isLaundry && styles.heroImageLaundry]}
              contentFit="contain"
              transition={200}
            />

            {/* Minimalist Floating Close Button */}
            <TouchableOpacity
              style={[styles.floatingCloseBtn, isRTL ? styles.closeBtnLeft : styles.closeBtnRight]}
              onPress={onClose}
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color="#1E1610" />
            </TouchableOpacity>

            {/* Floating Status Badge (Shown only if in laundry) */}
            {isLaundry && (
              <View
                style={[
                  styles.floatingStatusBadge,
                  isRTL ? styles.statusBadgeRight : styles.statusBadgeLeft,
                  { flexDirection },
                ]}
              >
                <Ionicons
                  name="water"
                  size={12}
                  color="#9E5A38"
                />
                <Text style={styles.floatingStatusText}>
                  {t.closet.itemCard.laundryBadge}
                </Text>
              </View>
            )}
          </View>

          {/* 2. Item Typography & Editorial Attributes */}
          <View style={styles.contentSection}>
            <Text style={styles.itemTitle}>{item.name}</Text>

            {/* Inline Attribute Chips & Color Swatch (Centered & RTL Aware) */}
            <View style={[styles.attributesRow, { flexDirection }]}>
              {/* Category Pill */}
              <View style={[styles.categoryPill, { flexDirection }]}>
                <Ionicons
                  name="pricetag-outline"
                  size={13}
                  color="#9E5A38"
                />
                <Text style={styles.categoryPillText}>
                  {getLocalizedCategory(item.category, t)}
                </Text>
              </View>

              {/* Season Chip */}
              {item.season ? (
                <View style={[styles.seasonPill, { flexDirection }]}>
                  <Ionicons
                    name="calendar-outline"
                    size={13}
                    color="#786F66"
                  />
                  <Text style={styles.seasonPillText}>{item.season}</Text>
                </View>
              ) : null}

              {/* Color Dot Swatch (Clean swatch without raw hex code string) */}
              {item.color_hex ? (
                <View style={[styles.colorSwatchPill, { flexDirection }]}>
                  <View
                    style={[
                      styles.colorDot,
                      { backgroundColor: item.color_hex },
                    ]}
                  />
                  <Text style={styles.colorSwatchText}>
                    {isRTL ? 'צבע' : 'Color'}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* 3. Style Tags: Single Horizontal Scrollable Row */}
            {cleanTags.length > 0 && (
              <View style={styles.tagsSection}>
                <Text style={[styles.sectionLabel, { textAlign }]}>
                  {t.modals.clothingPreview.styleTags}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[styles.tagsScrollContent, { flexDirection }]}
                >
                  {cleanTags.map((tag, idx) => (
                    <View key={idx} style={styles.tagMicroPill}>
                      <Text style={styles.tagMicroPillText}>{tag}</Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* 4. Compact Modern NFC Hardware Card */}
            <View style={styles.nfcSection}>
              {item.nfc_uid ? (
                // Paired Smart Tag Card
                <View style={[styles.nfcPairedCard, { flexDirection }]}>
                  <View style={[styles.nfcLeftGroup, { flexDirection }]}>
                    <View style={styles.nfcSuccessIconBadge}>
                      <Ionicons name="hardware-chip" size={16} color="#4A6B53" />
                    </View>
                    <View style={styles.nfcTextGroup}>
                      <Text style={[styles.nfcPairedTitle, { textAlign }]}>
                        {isRTL ? 'מחובר לתגית חכמה' : 'Connected to Smart Tag'}
                      </Text>
                      <Text style={[styles.nfcPairedSubtitle, { textAlign }]}>
                        UID: {item.nfc_uid}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.nfcEditButton, { flexDirection }]}
                    onPress={() => {
                      triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
                      setIsNfcModalVisible(true);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.nfcEditText}>
                      {isRTL ? 'ערוך' : 'Edit'}
                    </Text>
                    <Ionicons
                      name={isRTL ? 'chevron-back' : 'chevron-forward'}
                      size={14}
                      color="#9E5A38"
                    />
                  </TouchableOpacity>
                </View>
              ) : (
                // Unpaired Prompt Card (Dashed Outline)
                <TouchableOpacity
                  style={[styles.nfcUnpairedCard, { flexDirection }]}
                  onPress={() => {
                    triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
                    setIsNfcModalVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <View style={[styles.nfcLeftGroup, { flexDirection }]}>
                    <View style={styles.nfcPromptIconBadge}>
                      <Ionicons name="radio-outline" size={17} color="#9E5A38" />
                    </View>
                    <View style={styles.nfcTextGroup}>
                      <Text style={[styles.nfcPromptTitle, { textAlign }]}>
                        {isRTL ? 'הצמד תגית NFC מהארון' : 'Pair NFC Smart Tag'}
                      </Text>
                      <Text style={[styles.nfcPromptSubtitle, { textAlign }]}>
                        {isRTL ? 'לזיהוי חומרה אוטומטי' : 'For automated wardrobe scanning'}
                      </Text>
                    </View>
                  </View>
                  <Ionicons
                    name={isRTL ? 'chevron-back' : 'chevron-forward'}
                    size={16}
                    color="#786F66"
                  />
                </TouchableOpacity>
              )}
            </View>

            {/* 5. Streamlined Actions Section */}
            <View style={styles.actionsSection}>
              {/* Primary Dynamic Status Action Button (0ms Instant Switch) */}
              <TouchableOpacity
                onPress={handleToggleStatus}
                activeOpacity={0.88}
                style={styles.primaryActionButtonWrapper}
              >
                <LinearGradient
                  colors={
                    isLaundry
                      ? ['#4A6B53', '#35533E'] // Return to closet clean (Sage Green)
                      : ['#9E5A38', '#7D4123'] // Move to laundry (Warm Cinnamon)
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.primaryGradientButton, { flexDirection }]}
                >
                  <Ionicons
                    name={isLaundry ? 'checkmark-circle' : 'water'}
                    size={18}
                    color="#FAF6EE"
                  />
                  <Text style={styles.primaryButtonText}>
                    {isLaundry
                      ? t.modals.clothingPreview.markAsClean
                      : t.modals.clothingPreview.moveToLaundry}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Secondary Compact Actions (Wore Today + Subtle Delete Icon) */}
              <View style={[styles.secondaryActionsRow, { flexDirection }]}>
                {/* Wore Today Button */}
                <TouchableOpacity
                  style={[
                    styles.woreSecondaryBtn,
                    { flexDirection },
                    isLoggedWear && styles.woreSecondaryBtnActive,
                    isLaundry && styles.woreSecondaryBtnDisabled,
                  ]}
                  onPress={handleLogWear}
                  disabled={isLoggingWear || isLoggedWear || isLaundry}
                  activeOpacity={0.8}
                >
                  {isLoggingWear ? (
                    <ActivityIndicator size="small" color="#9E5A38" />
                  ) : (
                    <>
                      <Ionicons
                        name={isLoggedWear ? 'checkmark-circle' : 'shirt-outline'}
                        size={16}
                        color={
                          isLoggedWear
                            ? '#FFFFFF'
                            : isLaundry
                            ? '#A8A29E'
                            : '#9E5A38'
                        }
                      />
                      <Text
                        style={[
                          styles.woreSecondaryBtnText,
                          isLoggedWear && styles.woreSecondaryBtnTextActive,
                          isLaundry && styles.woreSecondaryBtnTextDisabled,
                        ]}
                      >
                        {isLoggedWear
                          ? t.closet.itemCard.woreToday
                          : t.closet.itemCard.markWorn}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Subtle Delete Icon Button */}
                <TouchableOpacity
                  style={styles.deleteSubtleBtn}
                  onPress={handleDelete}
                  disabled={isDeleting}
                  activeOpacity={0.75}
                  accessibilityLabel={t.modals.clothingPreview.deleteItem}
                >
                  {isDeleting ? (
                    <ActivityIndicator size="small" color="#DC2626" />
                  ) : (
                    <Ionicons name="trash-outline" size={19} color="#DC2626" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Floating Toast Notification */}
        {toastMessage ? (
          <View style={styles.toastContainer}>
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        ) : null}

        {/* NFC Pairing Modal Sheet */}
        <NfcPairingModal
          visible={isNfcModalVisible}
          item={item}
          onClose={() => setIsNfcModalVisible(false)}
          onPairSuccess={handleNfcPairSuccess}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  scrollContent: {
    paddingBottom: 40,
  },

  // 1. Hero Image Showcase
  heroCard: {
    width: '100%',
    height: 310,
    backgroundColor: '#FAF6EE',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderBottomWidth: 1,
    borderBottomColor: '#EDE6DA',
  },
  heroCardLaundry: {
    backgroundColor: '#F5EFE6',
    opacity: 0.55,
  },
  heroImage: {
    width: '85%',
    height: '85%',
  },
  heroImageLaundry: {
    opacity: 0.9,
  },
  floatingCloseBtn: {
    position: 'absolute',
    top: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 10,
  },
  closeBtnLeft: {
    left: 16,
  },
  closeBtnRight: {
    right: 16,
  },
  floatingStatusBadge: {
    position: 'absolute',
    top: 14,
    backgroundColor: '#FBF2E9',
    borderWidth: 1,
    borderColor: '#E8D5C4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    alignItems: 'center',
    gap: 5,
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    zIndex: 10,
  },
  statusBadgeLeft: {
    left: 16,
  },
  statusBadgeRight: {
    right: 16,
  },
  floatingStatusText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    color: '#9E5A38',
    fontWeight: '700',
  },

  // 2. Content & Editorial Attributes
  contentSection: {
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  itemTitle: {
    fontFamily: 'Assistant_800ExtraBold',
    fontSize: 23,
    lineHeight: 29,
    fontWeight: '800',
    color: '#1E1610',
    letterSpacing: -0.3,
    textAlign: 'center',
    alignSelf: 'center',
    marginBottom: 10,
  },
  attributesRow: {
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  categoryPill: {
    alignItems: 'center',
    backgroundColor: '#F7EFE4',
    borderWidth: 1,
    borderColor: '#E5DACB',
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 12,
    gap: 6,
  },
  categoryPillText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12.5,
    fontWeight: '700',
    color: '#9E5A38',
  },
  seasonPill: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 12,
    gap: 6,
  },
  seasonPillText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12.5,
    fontWeight: '600',
    color: '#786F66',
  },
  colorSwatchPill: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    gap: 6,
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#DDCFBC',
  },
  colorSwatchText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12,
    color: '#786F66',
  },

  // 3. Style Micro Tags - Horizontal Scroll Row
  tagsSection: {
    marginBottom: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#EDE6DA',
  },
  sectionLabel: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 11.5,
    fontWeight: '700',
    color: '#8C8378',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  tagsScrollContent: {
    gap: 8,
    paddingRight: 10,
  },
  tagMicroPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 10,
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  tagMicroPillText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    color: '#5C544D',
  },

  // 4. Compact NFC Hardware Card
  nfcSection: {
    marginBottom: 22,
  },
  nfcPairedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  nfcUnpairedCard: {
    backgroundColor: '#FBF8F3',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#DDCFBC',
    borderStyle: 'dashed',
  },
  nfcLeftGroup: {
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  nfcSuccessIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EEF4F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nfcPromptIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F7EFE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nfcTextGroup: {
    flex: 1,
  },
  nfcPairedTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E1610',
  },
  nfcPairedSubtitle: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 11.5,
    color: '#786F66',
    marginTop: 1,
  },
  nfcPromptTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13.5,
    fontWeight: '700',
    color: '#9E5A38',
  },
  nfcPromptSubtitle: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 11.5,
    color: '#786F66',
    marginTop: 1,
  },
  nfcEditButton: {
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#F7EFE4',
  },
  nfcEditText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#9E5A38',
  },

  // 5. Streamlined Actions
  actionsSection: {
    gap: 10,
    marginTop: 4,
  },
  primaryActionButtonWrapper: {
    borderRadius: 16,
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryGradientButton: {
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 16,
    fontWeight: '700',
    color: '#FAF6EE',
  },
  secondaryActionsRow: {
    alignItems: 'center',
    gap: 10,
  },
  woreSecondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  woreSecondaryBtnActive: {
    backgroundColor: '#9E5A38',
    borderColor: '#9E5A38',
  },
  woreSecondaryBtnDisabled: {
    backgroundColor: '#F7F1E7',
    borderColor: '#EDE6DA',
    opacity: 0.6,
  },
  woreSecondaryBtnText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13.5,
    fontWeight: '700',
    color: '#9E5A38',
  },
  woreSecondaryBtnTextActive: {
    color: '#FAF6EE',
  },
  woreSecondaryBtnTextDisabled: {
    color: '#A8A29E',
  },
  deleteSubtleBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FDF2F2',
    borderWidth: 1,
    borderColor: '#FCE4E4',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Toast
  toastContainer: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,
    backgroundColor: '#1E1610',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
    zIndex: 20,
  },
  toastText: {
    fontFamily: 'Assistant_600SemiBold',
    color: '#FAF6EE',
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
});
