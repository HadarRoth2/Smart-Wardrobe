import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLanguage } from '@/context/LanguageContext';

interface ImagePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectCamera: () => void;
  onSelectGallery: () => void;
}

export function ImagePickerModal({
  visible,
  onClose,
  onSelectCamera,
  onSelectGallery,
}: ImagePickerModalProps) {
  const { t, textAlign, flexDirection, isRTL } = useLanguage();

  if (!visible) return null;

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.pressableArea} onPress={onClose} />
      <View style={styles.sheetContainer}>
        {/* Top Drag Indicator */}
        <View style={styles.indicator} />

        {/* Modal Header */}
        <Text style={[styles.title, { textAlign }]}>{t.modals.imagePicker.title}</Text>
        <Text style={[styles.subtitle, { textAlign }]}>{t.modals.imagePicker.subtitle}</Text>

        {/* Options Row (Camera & Gallery) */}
        <View style={[styles.optionsContainer, { flexDirection }]}>
          {/* 1. Camera Option */}
          <TouchableOpacity
            style={styles.optionCard}
            onPress={() => {
              triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
              onClose();
              onSelectCamera();
            }}
            activeOpacity={0.82}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="camera-outline" size={26} color="#9E5A38" />
            </View>
            <Text style={styles.optionTitle}>{t.modals.imagePicker.camera}</Text>
            <Text style={styles.optionSubtitle}>
              {isRTL ? 'צילום מהיר של הבגד' : 'Quick camera snap'}
            </Text>
          </TouchableOpacity>

          {/* 2. Gallery Option */}
          <TouchableOpacity
            style={styles.optionCard}
            onPress={() => {
              triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
              onClose();
              onSelectGallery();
            }}
            activeOpacity={0.82}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="images-outline" size={26} color="#9E5A38" />
            </View>
            <Text style={styles.optionTitle}>{t.modals.imagePicker.gallery}</Text>
            <Text style={styles.optionSubtitle}>
              {isRTL ? 'בחירה מספריית התמונות' : 'Choose from library'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Cancel Action */}
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => {
            triggerHaptic();
            onClose();
          }}
          activeOpacity={0.8}
        >
          <Text style={styles.cancelText}>{t.modals.imagePicker.cancel}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(30, 22, 16, 0.45)', // Warm luxury dark overlay
    justifyContent: 'flex-end',
    zIndex: 1000,
  },
  pressableArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: '#EDE6DA',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 38 : 24,
    alignItems: 'center',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 16,
  },
  indicator: {
    width: 38,
    height: 4,
    backgroundColor: '#DCD2C4',
    borderRadius: 2,
    marginBottom: 16,
  },
  title: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 19,
    fontWeight: '700',
    color: '#1E1610',
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 13,
    color: '#786F66',
    marginBottom: 20,
    textAlign: 'center',
  },
  optionsContainer: {
    width: '100%',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  optionCard: {
    flex: 1,
    backgroundColor: '#FAF6EE',
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderRadius: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E8D9CC',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  optionTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1E1610',
    marginBottom: 2,
  },
  optionSubtitle: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 11.5,
    color: '#786F66',
    textAlign: 'center',
  },
  cancelButton: {
    width: '100%',
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: '#F7F2EA',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    marginTop: 4,
  },
  cancelText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 14.5,
    fontWeight: '700',
    color: '#786F66',
  },
});
