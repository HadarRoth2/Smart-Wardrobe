import React from 'react';
import { StyleSheet, TouchableOpacity, Text, View, ViewStyle, StyleProp } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/constants/colors';

interface LanguageToggleProps {
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ style, compact = false }) => {
  const { language, toggleLanguage, isRTL } = useLanguage();

  // Destination Language UI Pattern:
  // When app is in Hebrew, button displays 'English' (click switches to English).
  // When app is in English, button displays 'עברית' (click switches to Hebrew).
  const targetLabel = language === 'he' ? 'English' : 'עברית';

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={toggleLanguage}
      style={[
        styles.container,
        isRTL ? styles.rowReverse : styles.row,
        compact && styles.compactContainer,
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Switch language to ${targetLabel}`}
    >
      <View style={styles.iconCircle}>
        <Ionicons name="globe-outline" size={compact ? 15 : 17} color={colors.primary} />
      </View>
      <Text style={[styles.labelText, compact && styles.compactLabelText]}>
        {targetLabel}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
    gap: 6,
  },
  compactContainer: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 16,
    gap: 5,
  },
  row: {
    flexDirection: 'row',
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  iconCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13,
    fontWeight: '700',
    color: '#1E1610',
    letterSpacing: 0.2,
  },
  compactLabelText: {
    fontSize: 12,
  },
});

