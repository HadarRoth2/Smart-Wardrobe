import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';

export default function AddItemScreen() {
  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Dashed Border Container / Dropzone Card */}
        <View style={styles.dropzone}>
          <View style={styles.uploadIconCircle}>
            <Ionicons name="cloud-upload-outline" size={32} color={colors.primary} />
          </View>
          <Text style={styles.dropzoneTitle}>Upload Clothing Item</Text>
          <Text style={styles.dropzoneDescription}>
            Take a photo or choose an image from your library.
          </Text>
        </View>

        {/* Action Buttons Section */}
        <View style={styles.buttonsContainer}>
          {/* Take Photo Button */}
          <TouchableOpacity 
            style={styles.primaryActionButton}
            onPress={() => console.log('Take Photo pressed')}
            activeOpacity={0.8}
          >
            <Ionicons name="camera-outline" size={22} color="#FFFFFF" style={styles.buttonIcon} />
            <Text style={styles.primaryButtonText}>Take Photo</Text>
          </TouchableOpacity>

          {/* Choose from Gallery Button */}
          <TouchableOpacity 
            style={styles.secondaryActionButton}
            onPress={() => console.log('Choose from Gallery pressed')}
            activeOpacity={0.7}
          >
            <Ionicons name="image-outline" size={22} color={colors.primary} style={styles.buttonIcon} />
            <Text style={styles.secondaryButtonText}>Choose from Gallery</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  dropzone: {
    borderRadius: 16,
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 2,
    borderStyle: 'dashed',
    // Soft shadow matching fashion design requirements
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  uploadIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
  },
  dropzoneTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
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
  buttonsContainer: {
    gap: 12,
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
    shadowOpacity: 0.15,
    shadowRadius: 8,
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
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
});
