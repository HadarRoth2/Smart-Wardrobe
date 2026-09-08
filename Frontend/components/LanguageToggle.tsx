import React from 'react';
import { StyleSheet, TouchableOpacity, Text, View, ViewStyle, StyleProp } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/constants/colors';

interface LanguageToggleProps {
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ style, compact = false }) => {
  const { language, toggleLanguage } = useLanguage();

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={toggleLanguage}
      style={[styles.container, compact && styles.compactContainer, style]}
    >
      <View style={[styles.pill, language === 'en' && styles.activePill]}>
        <Text style={[styles.pillText, language === 'en' && styles.activePillText]}>
          EN
        </Text>
      </View>
      <View style={[styles.pill, language === 'he' && styles.activePill]}>
        <Text style={[styles.pillText, language === 'he' && styles.activePillText]}>
          עב
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  compactContainer: {
    padding: 2,
    borderRadius: 16,
  },
  pill: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activePill: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  activePillText: {
    color: colors.primary,
    fontWeight: '800',
  },
});
