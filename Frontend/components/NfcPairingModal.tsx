import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { colors } from '@/constants/colors';
import { ClothingItem, pairNfcTag } from '@/services/clothesApi';
import { useLanguage } from '@/context/LanguageContext';

interface NfcPairingModalProps {
  visible: boolean;
  item: ClothingItem | null;
  onClose: () => void;
  onPairSuccess: (updatedItem: ClothingItem) => void;
}

export function NfcPairingModal({
  visible,
  item,
  onClose,
  onPairSuccess,
}: NfcPairingModalProps) {
  const { t, isRTL, textAlign, flexDirection } = useLanguage();

  const [nfcUidInput, setNfcUidInput] = useState<string>('');
  const [isPairing, setIsPairing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  // Radar Pulse Animation
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (visible) {
      setNfcUidInput(item?.nfc_uid || '');
      setErrorMessage(null);
      setIsSuccess(false);

      // Start looping pulsing wave animation
      const animation = Animated.loop(
        Animated.parallel([
          Animated.timing(pulseAnim, {
            toValue: 1.7,
            duration: 1800,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseOpacity, {
            toValue: 0,
            duration: 1800,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();

      return () => {
        animation.stop();
        pulseAnim.setValue(1);
        pulseOpacity.setValue(0.6);
      };
    }
  }, [visible, item?.nfc_uid, pulseAnim, pulseOpacity]);

  if (!item) return null;

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  /**
   * Helper to format hex UID strings (e.g. "3599f0d7" -> "35:99:F0:D7")
   */
  const formatUidInput = (text: string) => {
    // Keep only valid hex characters and colons
    const clean = text.replace(/[^0-9a-fA-F:]/g, '').toUpperCase();
    setNfcUidInput(clean);
    if (errorMessage) setErrorMessage(null);
  };

  /**
   * Submit Pairing request
   */
  const handlePairTag = async (uidToPair?: string) => {
    const rawUid = uidToPair || nfcUidInput;
    const cleanUid = rawUid.trim().toUpperCase();

    if (!cleanUid || cleanUid.length < 4) {
      setErrorMessage(t.modals.nfcPairing.invalidFormatError);
      return;
    }

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setIsPairing(true);
    setErrorMessage(null);

    try {
      const updatedItem = await pairNfcTag(item.id, cleanUid);
      setIsSuccess(true);
      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      onPairSuccess(updatedItem);

      // Auto-close after short confirmation delay
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: unknown) {
      let msg = err instanceof Error ? err.message : t.common.error;
      if (msg.includes('already paired') || msg.includes('Conflict') || msg.includes('409')) {
        msg = t.modals.nfcPairing.conflictError;
      }
      setErrorMessage(msg);
      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
    } finally {
      setIsPairing(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardContainer}
        >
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
            <Text style={[styles.headerTitle, { textAlign }]}>{t.modals.nfcPairing.title}</Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.content}>
            {/* Target Item Name Pill */}
            <View style={[styles.itemPill, { flexDirection }]}>
              <Ionicons
                name="shirt-outline"
                size={14}
                color={colors.primary}
                style={isRTL ? { marginLeft: 6 } : { marginRight: 6 }}
              />
              <Text style={styles.itemPillText} numberOfLines={1}>
                {item.name}
              </Text>
            </View>

            {/* Radar NFC Pulse Scanning Visualizer */}
            <View style={styles.radarSection}>
              <View style={styles.radarCenterContainer}>
                {/* Animated Pulsing Wave Ring */}
                <Animated.View
                  style={[
                    styles.pulsingRing,
                    {
                      transform: [{ scale: pulseAnim }],
                      opacity: pulseOpacity,
                    },
                  ]}
                />

                {/* Center NFC Beacon Icon Circle */}
                <View
                  style={[
                    styles.radarCoreCircle,
                    isSuccess && styles.radarCoreCircleSuccess,
                  ]}
                >
                  <Ionicons
                    name={isSuccess ? 'checkmark-circle' : 'radio'}
                    size={46}
                    color="#FFFFFF"
                  />
                </View>
              </View>

              <Text style={[styles.radarPromptText, { textAlign: 'center' }]}>
                {isSuccess
                  ? t.modals.nfcPairing.scanSuccess
                  : t.modals.nfcPairing.scanPrompt}
              </Text>
              <Text style={[styles.radarSubText, { textAlign: 'center' }]}>
                {isSuccess
                  ? t.modals.nfcPairing.successToast
                  : t.modals.nfcPairing.scanListening}
              </Text>
            </View>

            {/* Divider */}
            <View style={[styles.dividerRow, { flexDirection }]}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>
                {t.modals.nfcPairing.manualTabTitle}
              </Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Manual UID Input Fallback Card */}
            <View style={styles.inputCard}>
              <Text style={[styles.inputLabel, { textAlign }]}>
                {t.modals.nfcPairing.manualInputLabel}
              </Text>

              <View style={[styles.inputWrapper, { flexDirection }]}>
                <Ionicons
                  name="hardware-chip-outline"
                  size={18}
                  color={colors.primary}
                  style={isRTL ? { marginLeft: 8 } : { marginRight: 8 }}
                />
                <TextInput
                  style={[
                    styles.textInput,
                    { textAlign: 'left' }, // Keep hex codes left-aligned
                  ]}
                  value={nfcUidInput}
                  onChangeText={formatUidInput}
                  placeholder={t.modals.nfcPairing.manualInputPlaceholder}
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  autoComplete="off"
                />
                {nfcUidInput.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setNfcUidInput('')}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Ionicons name="close-circle" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>
              <Text style={[styles.helperText, { textAlign }]}>
                {t.modals.nfcPairing.manualInputHelper}
              </Text>
            </View>

            {/* Error Message Banner */}
            {errorMessage ? (
              <View style={[styles.errorBanner, { flexDirection }]}>
                <Ionicons
                  name="alert-circle"
                  size={18}
                  color={colors.danger}
                  style={isRTL ? { marginLeft: 6 } : { marginRight: 6 }}
                />
                <Text style={[styles.errorBannerText, { textAlign }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Action Buttons */}
            <View style={styles.footerSection}>
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  { flexDirection },
                  (!nfcUidInput.trim() || isPairing) && styles.submitButtonDisabled,
                  isSuccess && styles.submitButtonSuccess,
                ]}
                onPress={() => handlePairTag()}
                disabled={!nfcUidInput.trim() || isPairing || isSuccess}
                activeOpacity={0.8}
              >
                {isPairing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" style={styles.btnIcon} />
                ) : (
                  <Ionicons
                    name={isSuccess ? 'checkmark-circle' : 'checkmark-done-circle'}
                    size={20}
                    color="#FFFFFF"
                    style={styles.btnIcon}
                  />
                )}
                <Text style={styles.submitButtonText}>
                  {isPairing
                    ? t.modals.nfcPairing.pairingInProgress
                    : isSuccess
                    ? t.modals.nfcPairing.successToast
                    : t.modals.nfcPairing.submitButton}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  keyboardContainer: {
    flex: 1,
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
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    justifyContent: 'space-between',
    paddingBottom: 24,
  },
  itemPill: {
    alignSelf: 'center',
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(124, 62, 237, 0.15)',
    marginBottom: 10,
  },
  itemPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  radarSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  radarCenterContainer: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  pulsingRing: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(124, 62, 237, 0.25)',
  },
  radarCoreCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
    zIndex: 2,
  },
  radarCoreCircleSuccess: {
    backgroundColor: colors.success,
    shadowColor: colors.success,
  },
  radarPromptText: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  radarSubText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  dividerRow: {
    alignItems: 'center',
    gap: 10,
    marginVertical: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    textTransform: 'uppercase',
  },
  inputCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  inputWrapper: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: 'rgba(124, 62, 237, 0.2)',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: 1,
  },
  helperText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 6,
    lineHeight: 14,
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
    marginVertical: 6,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    color: colors.danger,
    fontWeight: '600',
    lineHeight: 16,
  },
  footerSection: {
    paddingTop: 10,
  },
  submitButton: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  submitButtonDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonSuccess: {
    backgroundColor: colors.success,
    shadowColor: colors.success,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  btnIcon: {
    marginHorizontal: 8,
  },
});
