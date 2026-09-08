import React, { useState } from 'react';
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
import * as Haptics from 'expo-haptics';

import { colors } from '@/constants/colors';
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

  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [isLoggingWear, setIsLoggingWear] = useState<boolean>(false);
  const [isNfcModalVisible, setIsNfcModalVisible] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  if (!item) return null;

  const isLaundry = item.is_in_closet === false || item.status === 'in_laundry';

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
   * Handle Manual Status Toggle (In Wardrobe <-> In Laundry)
   */
  const handleToggleStatus = () => {
    if (isUpdatingStatus) return;

    if (!isLaundry) {
      // Prompt user whether to log a wear event as well
      if (Platform.OS === 'web') {
        const didWear = window.confirm(
          `${t.modals.clothingPreview.laundryPromptTitle}\n\n${t.modals.clothingPreview.laundryPromptDesc}\n\nOK = ${t.modals.clothingPreview.wornAndLaundry}\nCancel = ${t.modals.clothingPreview.laundryOnly}`
        );
        executeStatusChange('in_laundry', didWear);
      } else {
        Alert.alert(
          t.modals.clothingPreview.laundryPromptTitle,
          t.modals.clothingPreview.laundryPromptDesc,
          [
            {
              text: t.common.cancel,
              style: 'cancel',
            },
            {
              text: t.modals.clothingPreview.laundryOnly,
              onPress: () => executeStatusChange('in_laundry', false),
            },
            {
              text: t.modals.clothingPreview.wornAndLaundry,
              style: 'default',
              onPress: () => executeStatusChange('in_laundry', true),
            },
          ]
        );
      }
    } else {
      // Returning to wardrobe
      executeStatusChange('in_wardrobe', false);
    }
  };

  const executeStatusChange = async (newStatus: 'in_wardrobe' | 'in_laundry', logWear: boolean) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setIsUpdatingStatus(true);

    const updatedItemOptimistic: ClothingItem = {
      ...item,
      status: newStatus,
      is_in_closet: newStatus === 'in_wardrobe',
    };

    // Optimistic callback to update parent state immediately
    if (onStatusUpdated) {
      onStatusUpdated(updatedItemOptimistic);
    }

    try {
      const serverUpdated = await updateClothingStatus(item.id, newStatus, logWear);
      if (onStatusUpdated) {
        onStatusUpdated(serverUpdated);
      }
      triggerHaptic(Haptics.ImpactFeedbackStyle.Light);

      const successMsg =
        newStatus === 'in_laundry'
          ? t.modals.clothingPreview.movedToLaundrySuccess
          : t.modals.clothingPreview.returnedToWardrobeSuccess;
      showToast(successMsg);
    } catch (err: unknown) {
      // Revert parent state on error
      if (onStatusUpdated) {
        onStatusUpdated(item);
      }
      const msg = err instanceof Error ? err.message : t.common.error;
      Alert.alert(t.common.error, msg);
    } finally {
      setIsUpdatingStatus(false);
    }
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
   * Delete item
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

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        {/* Header Bar */}
        <View style={[styles.headerBar, { flexDirection }]}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { textAlign }]}>{t.modals.clothingPreview.title}</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Scrollable Content */}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Main Image Container with Badges */}
          <View style={[styles.imageCard, isLaundry && styles.imageCardLaundry]}>
            <Image
              source={{ uri: item.image_url }}
              style={[styles.garmentImage, isLaundry && styles.garmentImageLaundry]}
              contentFit="contain"
              transition={200}
            />

            {/* Status Overlay Badge */}
            <View
              style={[
                styles.statusFloatingBadge,
                { flexDirection },
                isLaundry ? styles.statusFloatingBadgeLaundry : styles.statusFloatingBadgeWardrobe,
              ]}
            >
              <Ionicons
                name={isLaundry ? 'water' : 'checkmark-circle'}
                size={13}
                color="#FFFFFF"
                style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
              />
              <Text style={styles.statusFloatingBadgeText}>
                {isLaundry
                  ? t.closet.itemCard.laundryBadge
                  : t.closet.itemCard.inClosetBadge}
              </Text>
            </View>

            {/* NFC Tag Indicator Pill (Clickable) */}
            {item.nfc_uid ? (
              <TouchableOpacity
                style={[styles.nfcFloatingBadge, { flexDirection }]}
                onPress={() => {
                  triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
                  setIsNfcModalVisible(true);
                }}
                activeOpacity={0.75}
              >
                <Ionicons
                  name="radio"
                  size={12}
                  color={colors.primary}
                  style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
                />
                <Text style={styles.nfcFloatingBadgeText}>
                  {item.nfc_uid}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Garment Details Card */}
          <View style={styles.detailsCard}>
            <Text style={[styles.garmentName, { textAlign }]}>{item.name}</Text>

            {/* Metadata Pills Row */}
            <View style={[styles.pillsRow, { flexDirection }]}>
              {/* Category Pill */}
              <View style={styles.categoryPill}>
                <Ionicons
                  name="pricetag-outline"
                  size={13}
                  color={colors.primary}
                  style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
                />
                <Text style={styles.categoryPillText}>
                  {getLocalizedCategory(item.category, t)}
                </Text>
              </View>

              {/* Season Pill */}
              {item.season ? (
                <View style={styles.seasonPill}>
                  <Ionicons
                    name="calendar-outline"
                    size={13}
                    color="#64748B"
                    style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
                  />
                  <Text style={styles.seasonPillText}>{item.season}</Text>
                </View>
              ) : null}

              {/* Color Swatch Pill */}
              {item.color_hex ? (
                <View style={[styles.colorPill, { flexDirection }]}>
                  <View
                    style={[
                      styles.colorDot,
                      { backgroundColor: item.color_hex },
                    ]}
                  />
                  <Text style={styles.colorPillText}>{item.color_hex.toUpperCase()}</Text>
                </View>
              ) : null}
            </View>

            {/* Style Tags Section */}
            {item.style_tags && item.style_tags.length > 0 ? (
              <View style={styles.tagsSection}>
                <Text style={[styles.sectionTitle, { textAlign }]}>
                  {t.modals.clothingPreview.styleTags}
                </Text>
                <View style={[styles.tagsWrapper, { flexDirection }]}>
                  {item.style_tags.map((tag, idx) => (
                    <View key={idx} style={styles.tagPill}>
                      <Text style={styles.tagPillText}>#{tag}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* NFC Status Section with Interactive Pairing Trigger */}
            <View style={styles.nfcSection}>
              <View style={[styles.nfcHeaderRow, { flexDirection }]}>
                <Text style={[styles.sectionTitle, { textAlign }]}>
                  {t.modals.clothingPreview.nfcTag}
                </Text>
                <TouchableOpacity
                  style={[styles.pairTagChip, { flexDirection }]}
                  onPress={() => {
                    triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
                    setIsNfcModalVisible(true);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={item.nfc_uid ? 'create-outline' : 'radio-outline'}
                    size={13}
                    color={colors.primary}
                    style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
                  />
                  <Text style={styles.pairTagChipText}>
                    {item.nfc_uid
                      ? t.modals.nfcPairing.replaceTagButton
                      : t.modals.nfcPairing.pairTagButton}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.nfcStatusRow, { flexDirection }]}>
                <Ionicons
                  name={item.nfc_uid ? 'hardware-chip' : 'hardware-chip-outline'}
                  size={18}
                  color={item.nfc_uid ? colors.success : colors.textSecondary}
                />
                <Text style={[styles.nfcStatusText, { textAlign }]}>
                  {item.nfc_uid
                    ? `${t.modals.clothingPreview.paired} (${item.nfc_uid})`
                    : t.modals.clothingPreview.notPaired}
                </Text>
              </View>
            </View>
          </View>

          {/* Primary Action Buttons */}
          <View style={styles.actionsSection}>
            {/* Quick Status Manual Toggle Button */}
            <TouchableOpacity
              style={[
                styles.statusToggleButton,
                { flexDirection },
                isLaundry
                  ? styles.statusToggleButtonReturn
                  : styles.statusToggleButtonLaundry,
                isUpdatingStatus && styles.buttonDisabled,
              ]}
              onPress={handleToggleStatus}
              disabled={isUpdatingStatus}
              activeOpacity={0.8}
            >
              {isUpdatingStatus ? (
                <ActivityIndicator size="small" color="#FFFFFF" style={styles.buttonIcon} />
              ) : (
                <Ionicons
                  name={isLaundry ? 'sparkles' : 'water'}
                  size={18}
                  color="#FFFFFF"
                  style={styles.buttonIcon}
                />
              )}
              <Text style={styles.statusToggleButtonText}>
                {isLaundry
                  ? t.modals.clothingPreview.markAsClean
                  : t.modals.clothingPreview.moveToLaundry}
              </Text>
            </TouchableOpacity>

            {/* Wear Today Action Button */}
            <TouchableOpacity
              style={[
                styles.wearButton,
                { flexDirection },
                isLoggedWear && styles.wearButtonActive,
                isLaundry && styles.wearButtonDisabled,
              ]}
              onPress={handleLogWear}
              disabled={isLoggingWear || isLoggedWear || isLaundry}
              activeOpacity={0.8}
            >
              {isLoggingWear ? (
                <ActivityIndicator size="small" color="#FFFFFF" style={styles.buttonIcon} />
              ) : (
                <Ionicons
                  name={isLoggedWear ? 'checkmark-circle' : 'shirt-outline'}
                  size={18}
                  color={isLoggedWear ? '#FFFFFF' : isLaundry ? '#94A3B8' : colors.primary}
                  style={styles.buttonIcon}
                />
              )}
              <Text
                style={[
                  styles.wearButtonText,
                  isLoggedWear && styles.wearButtonTextActive,
                  isLaundry && styles.wearButtonTextDisabled,
                ]}
              >
                {isLoggedWear ? t.closet.itemCard.woreToday : t.closet.itemCard.markWorn}
              </Text>
            </TouchableOpacity>

            {/* Delete Garment Button */}
            <TouchableOpacity
              style={[
                styles.deleteButton,
                { flexDirection },
                isDeleting && styles.buttonDisabled,
              ]}
              onPress={handleDelete}
              disabled={isDeleting}
              activeOpacity={0.7}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color={colors.danger} style={styles.buttonIcon} />
              ) : (
                <Ionicons
                  name="trash-outline"
                  size={18}
                  color={colors.danger}
                  style={styles.buttonIcon}
                />
              )}
              <Text style={styles.deleteButtonText}>
                {t.modals.clothingPreview.deleteItem}
              </Text>
            </TouchableOpacity>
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
    backgroundColor: '#F8FAFC',
  },
  headerBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: '#FFFFFF',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  headerSpacer: {
    width: 36,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  imageCard: {
    height: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  imageCardLaundry: {
    backgroundColor: '#F8FAFC',
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  garmentImage: {
    width: '90%',
    height: '90%',
  },
  garmentImageLaundry: {
    opacity: 0.6,
  },
  statusFloatingBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
    zIndex: 3,
  },
  statusFloatingBadgeLaundry: {
    backgroundColor: colors.warning,
  },
  statusFloatingBadgeWardrobe: {
    backgroundColor: colors.success,
  },
  statusFloatingBadgeText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  nfcFloatingBadge: {
    position: 'absolute',
    top: 14,
    right: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(124, 62, 237, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    zIndex: 3,
  },
  nfcFloatingBadgeText: {
    color: colors.primary,
    fontSize: 10.5,
    fontWeight: '700',
  },
  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  garmentName: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  pillsRow: {
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  categoryPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  seasonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  seasonPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  colorPill: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    gap: 6,
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  colorPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
  tagsSection: {
    marginTop: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  tagsWrapper: {
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  tagPillText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  nfcSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  nfcHeaderRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  pairTagChip: {
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(124, 62, 237, 0.2)',
    alignItems: 'center',
  },
  pairTagChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  nfcStatusRow: {
    alignItems: 'center',
    gap: 8,
  },
  nfcStatusText: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  actionsSection: {
    gap: 12,
  },
  statusToggleButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  statusToggleButtonLaundry: {
    backgroundColor: colors.warning,
    shadowColor: colors.warning,
  },
  statusToggleButtonReturn: {
    backgroundColor: colors.success,
    shadowColor: colors.success,
  },
  statusToggleButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  wearButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(124, 62, 237, 0.3)',
  },
  wearButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  wearButtonDisabled: {
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    opacity: 0.6,
  },
  wearButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  wearButtonTextActive: {
    color: '#FFFFFF',
  },
  wearButtonTextDisabled: {
    color: '#94A3B8',
  },
  deleteButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    marginTop: 4,
  },
  deleteButtonText: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  buttonIcon: {
    marginHorizontal: 8,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  toastContainer: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(17, 24, 39, 0.92)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
    zIndex: 10,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
});
