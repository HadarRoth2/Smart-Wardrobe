import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { colors } from '@/constants/colors';
import {
  ClothingItem,
  pairNfcTag,
  getLatestUnpairedNfcTag,
  clearUnpairedNfcTag,
} from '@/services/clothesApi';
import { useLanguage } from '@/context/LanguageContext';

interface NfcPairingModalProps {
  visible: boolean;
  item: ClothingItem | null;
  onClose: () => void;
  onPairSuccess: (updatedItem: ClothingItem) => void;
}

const POLLING_INTERVAL_MS = 400;
const STATION_TIMEOUT_SECONDS = 30;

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
  const [detectedUid, setDetectedUid] = useState<string | null>(null);

  // Live Wardrobe Station Polling State
  const [isStationListening, setIsStationListening] = useState<boolean>(true);
  const [countdown, setCountdown] = useState<number>(STATION_TIMEOUT_SECONDS);
  const [isTimedOut, setIsTimedOut] = useState<boolean>(false);

  // Manual fallback accordion expand toggle
  const [showManualInput, setShowManualInput] = useState<boolean>(false);

  // Radar Pulse Animation
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.6)).current;

  // Polling timers
  const pollIntervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPairingRef = useRef<boolean>(false);

  // Keep ref updated
  useEffect(() => {
    isPairingRef.current = isPairing;
  }, [isPairing]);

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  /**
   * Helper to format hex UID strings (e.g. "3599f0d7" -> "35:99:F0:D7")
   */
  const formatUidInput = (text: string) => {
    const clean = text.replace(/[^0-9a-fA-F:]/g, '').toUpperCase();
    setNfcUidInput(clean);
    if (errorMessage) setErrorMessage(null);
  };

  /**
   * Submit Pairing request
   */
  const handlePairTag = useCallback(
    async (uidToPair?: string) => {
      const targetItem = item;
      if (!targetItem) return;

      const rawUid = uidToPair || nfcUidInput;
      const cleanUid = rawUid.trim().toUpperCase();

      if (!cleanUid || cleanUid.length < 4) {
        setErrorMessage(t.modals.nfcPairing.invalidFormatError);
        return;
      }

      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      setIsPairing(true);
      setErrorMessage(null);
      setDetectedUid(cleanUid);
      setIsSuccess(true);

      // Stop station polling while pairing
      stopPolling();

      try {
        const updatedItem = await pairNfcTag(targetItem.id, cleanUid);
        triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
        onPairSuccess(updatedItem);

        // Auto-close after short confirmation delay
        setTimeout(() => {
          onClose();
        }, 1000);
      } catch (err: unknown) {
        setIsSuccess(false);
        let msg = err instanceof Error ? err.message : t.common.error;
        if (msg.includes('already paired') || msg.includes('Conflict') || msg.includes('409')) {
          msg = t.modals.nfcPairing.conflictError;
        }
        setErrorMessage(msg);
        triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      } finally {
        setIsPairing(false);
      }
    },
    [item, nfcUidInput, onPairSuccess, onClose, t]
  );

  /**
   * Poll backend for latest unregistered tag scanned at the wardrobe
   */
  const pollStationScan = useCallback(async () => {
    if (isPairingRef.current || isSuccess) return;

    try {
      const latest = await getLatestUnpairedNfcTag();
      if (latest && latest.nfc_uid && (latest.seconds_ago === null || latest.seconds_ago <= 45)) {
        console.log('Detected unpaired NFC tag from station:', latest.nfc_uid);
        triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
        setDetectedUid(latest.nfc_uid);
        setNfcUidInput(latest.nfc_uid);
        setIsSuccess(true);
        stopPolling();
        // Automatically execute pairing
        await handlePairTag(latest.nfc_uid);
      }
    } catch {
      // Ignore background network transient errors
    }
  }, [handlePairTag, isSuccess]);

  const startStationPolling = useCallback(() => {
    stopPolling();
    setIsStationListening(true);
    setIsTimedOut(false);
    setCountdown(STATION_TIMEOUT_SECONDS);
    setErrorMessage(null);

    // Initial check
    pollStationScan();

    // Start polling interval
    pollIntervalRef.current = setInterval(pollStationScan, POLLING_INTERVAL_MS);

    // Start 1s countdown timer
    countdownIntervalRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          stopPolling();
          setIsTimedOut(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [pollStationScan]);

  const stopPolling = () => {
    setIsStationListening(false);
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  };

  // Lifecycle on modal open / close
  useEffect(() => {
    if (visible) {
      setNfcUidInput(item?.nfc_uid || '');
      setErrorMessage(null);
      setIsSuccess(false);
      setDetectedUid(null);
      setShowManualInput(false);

      // Start looping pulsing wave animation
      const animation = Animated.loop(
        Animated.parallel([
          Animated.timing(pulseAnim, {
            toValue: 1.8,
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

      // Start live wardrobe station scan listening
      startStationPolling();

      return () => {
        animation.stop();
        pulseAnim.setValue(1);
        pulseOpacity.setValue(0.6);
        stopPolling();
      };
    } else {
      stopPolling();
    }
  }, [visible, item?.nfc_uid, pulseAnim, pulseOpacity, startStationPolling]);

  if (!item) return null;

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

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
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

            {/* Radar Station Live Scanning Section */}
            <View style={styles.radarSection}>
              <View style={styles.radarCenterContainer}>
                {/* Animated Pulsing Wave Ring (only when actively listening) */}
                {isStationListening && !isSuccess && (
                  <Animated.View
                    style={[
                      styles.pulsingRing,
                      {
                        transform: [{ scale: pulseAnim }],
                        opacity: pulseOpacity,
                      },
                    ]}
                  />
                )}

                {/* Center Station Beacon Circle */}
                <View
                  style={[
                    styles.radarCoreCircle,
                    isSuccess && styles.radarCoreCircleSuccess,
                    isTimedOut && !isSuccess && styles.radarCoreCircleWarning,
                  ]}
                >
                  <Ionicons
                    name={
                      isSuccess
                        ? 'checkmark-circle'
                        : isTimedOut
                        ? 'time-outline'
                        : 'hardware-chip'
                    }
                    size={42}
                    color="#FFFFFF"
                  />
                </View>
              </View>

              {/* Status Title & Subtitle */}
              <Text style={[styles.radarPromptText, { textAlign: 'center' }]}>
                {isSuccess
                  ? t.modals.nfcPairing.stationDetected
                  : isTimedOut
                  ? t.modals.nfcPairing.stationTimeout
                  : t.modals.nfcPairing.stationPrompt}
              </Text>

              {/* Live Listening Status Badge */}
              <View style={[styles.statusBadgeRow, { flexDirection }]}>
                {isStationListening && !isSuccess ? (
                  <View style={[styles.liveListeningBadge, { flexDirection }]}>
                    <ActivityIndicator size="small" color={colors.primary} style={styles.miniSpinner} />
                    <Text style={styles.liveListeningText}>
                      {t.modals.nfcPairing.stationListening} ({countdown}s)
                    </Text>
                  </View>
                ) : isTimedOut && !isSuccess ? (
                  <TouchableOpacity
                    style={[styles.retryBadge, { flexDirection }]}
                    onPress={startStationPolling}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="refresh" size={14} color="#D97706" style={styles.retryIcon} />
                    <Text style={styles.retryBadgeText}>{t.modals.nfcPairing.stationRetry}</Text>
                  </TouchableOpacity>
                ) : isSuccess ? (
                  <View style={[styles.successBadge, { flexDirection }]}>
                    <Ionicons name="checkmark-circle" size={15} color="#059669" />
                    <Text style={styles.successBadgeText}>
                      {detectedUid || item.nfc_uid || t.modals.nfcPairing.stationSuccessToast}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Divider / Manual Input Toggle */}
            <TouchableOpacity
              style={[styles.dividerToggle, { flexDirection }]}
              onPress={() => setShowManualInput((prev) => !prev)}
              activeOpacity={0.7}
            >
              <View style={styles.dividerLine} />
              <View style={[styles.dividerPill, { flexDirection }]}>
                <Ionicons
                  name={showManualInput ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={colors.primary}
                />
                <Text style={styles.dividerText}>{t.modals.nfcPairing.manualTabTitle}</Text>
              </View>
              <View style={styles.dividerLine} />
            </TouchableOpacity>

            {/* Manual UID Input Card (Collapsible / Accessible) */}
            {showManualInput && (
              <View style={styles.inputCard}>
                <Text style={[styles.inputLabel, { textAlign }]}>
                  {t.modals.nfcPairing.manualInputLabel}
                </Text>

                <View style={[styles.inputWrapper, { flexDirection }]}>
                  <Ionicons
                    name="keypad-outline"
                    size={18}
                    color={colors.primary}
                    style={isRTL ? { marginLeft: 8 } : { marginRight: 8 }}
                  />
                  <TextInput
                    style={[
                      styles.textInput,
                      { textAlign: 'left' }, // Hex codes always left-aligned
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

                <TouchableOpacity
                  style={[
                    styles.manualSubmitButton,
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
                      size={18}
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
            )}

            {/* Error Message Banner */}
            {errorMessage ? (
              <View style={[styles.errorBanner, { flexDirection }]}>
                <Ionicons
                  name="alert-circle"
                  size={18}
                  color={colors.danger}
                  style={isRTL ? { marginLeft: 6 } : { marginRight: 6 }}
                />
                <Text style={[styles.errorBannerText, { textAlign }]}>{errorMessage}</Text>
              </View>
            ) : null}
          </ScrollView>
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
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
    paddingVertical: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 16,
  },
  radarCenterContainer: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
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
  radarCoreCircleWarning: {
    backgroundColor: '#D97706',
    shadowColor: '#D97706',
  },
  radarPromptText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  statusBadgeRow: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  liveListeningBadge: {
    backgroundColor: 'rgba(124, 62, 237, 0.1)',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    alignItems: 'center',
    gap: 6,
  },
  miniSpinner: {
    marginRight: 4,
  },
  liveListeningText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  retryBadge: {
    backgroundColor: '#FEF3C7',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  retryIcon: {
    marginRight: 4,
  },
  retryBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
  },
  successBadge: {
    backgroundColor: '#D1FAE5',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    alignItems: 'center',
    gap: 6,
  },
  successBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
    letterSpacing: 0.8,
  },
  dividerToggle: {
    alignItems: 'center',
    gap: 8,
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerPill: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    gap: 4,
  },
  dividerText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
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
    marginBottom: 12,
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
    fontSize: 14,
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
  manualSubmitButton: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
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
    fontSize: 14,
    fontWeight: '700',
  },
  btnIcon: {
    marginHorizontal: 6,
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
    marginVertical: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    color: colors.danger,
    fontWeight: '600',
    lineHeight: 16,
  },
});
