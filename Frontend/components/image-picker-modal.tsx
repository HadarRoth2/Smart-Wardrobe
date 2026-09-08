import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Pressable } from 'react-native';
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
  const { t, textAlign, flexDirection } = useLanguage();

  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.pressableArea} onPress={onClose} />
      <View style={styles.sheetContainer}>
        <View style={styles.indicator} />
        
        <Text style={[styles.title, { textAlign }]}>{t.modals.imagePicker.title}</Text>
        <Text style={[styles.subtitle, { textAlign }]}>{t.modals.imagePicker.subtitle}</Text>
        
        <View style={[styles.optionsContainer, { flexDirection }]}>
          <TouchableOpacity 
            style={styles.optionCard} 
            onPress={() => {
              onClose();
              onSelectCamera();
            }}
          >
            <View style={styles.emojiCircle}>
              <Text style={styles.optionEmoji}>📸</Text>
            </View>
            <Text style={styles.optionText}>{t.modals.imagePicker.camera}</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.optionCard} 
            onPress={() => {
              onClose();
              onSelectGallery();
            }}
          >
            <View style={styles.emojiCircle}>
              <Text style={styles.optionEmoji}>🖼️</Text>
            </View>
            <Text style={styles.optionText}>{t.modals.imagePicker.gallery}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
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
    backgroundColor: 'rgba(15, 23, 42, 0.6)', // Sleek modern dark slate overlay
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
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 36,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 20,
  },
  indicator: {
    width: 36,
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A', // Slate 900
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B', // Slate 500
    marginBottom: 24,
    textAlign: 'center',
  },
  optionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  optionCard: {
    backgroundColor: '#F8FAFC', // Slate 50
    width: '48%',
    paddingVertical: 20,
    borderRadius: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9', // Slate 100
  },
  emojiCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EEF2F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  optionEmoji: {
    fontSize: 22,
  },
  optionText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#334155', // Slate 700
  },
  cancelButton: {
    width: '100%',
    padding: 16,
    alignItems: 'center',
    backgroundColor: '#FEF2F2', // Soft red tint
    borderRadius: 14,
    marginTop: 8,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#EF4444', // Red 500
  },
});
