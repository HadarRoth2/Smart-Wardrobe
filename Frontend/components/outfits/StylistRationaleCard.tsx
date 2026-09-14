import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
import { useLanguage } from '@/context/LanguageContext';

interface StylistRationaleCardProps {
  rationale?: string;
  matchScore: number; // e.g. 0.85 -> 85%
  styleName?: string;
}

export const StylistRationaleCard: React.FC<StylistRationaleCardProps> = ({
  rationale,
  matchScore,
}) => {
  const { t, textAlign, flexDirection } = useLanguage();

  // Non-linear mapping to scale mathematical probability scores (0.35 to 0.8)
  // smoothly into intuitive user-friendly percentage grades (55% to 99%)
  const getScaledPercentage = (score: number): number => {
    if (score >= 0.70) {
      return Math.min(99, 90 + (score - 0.70) * 30);
    }
    if (score >= 0.50) {
      return 75 + (score - 0.50) * 75;
    }
    if (score >= 0.35) {
      return 55 + (score - 0.35) * 133.3;
    }
    return Math.max(10, Math.round(score * 157));
  };

  const percentage = Math.round(getScaledPercentage(matchScore));

  return (
    <View style={styles.cardContainer}>
      {/* Consolidated Match Header: Title on Start (Right in RTL, Left in LTR), Score Badge on End (Left in RTL, Right in LTR) */}
      <View style={[styles.headerRow, { flexDirection }]}>
        <Text style={styles.stylistLabel}>{t.outfits.stylistCard.title || 'Stylist Note'}</Text>
        <View style={[styles.scoreBadge, { flexDirection }]}>
          <Ionicons name="sparkles" size={12} color="#4A6B53" style={{ marginHorizontal: 3 }} />
          <Text style={styles.scoreText}>{percentage}% {t.outfits.matchScore.compatibility}</Text>
        </View>
      </View>

      {/* Stylist Rationale Text (No Quotes, Full Display) */}
      {rationale ? (
        <Text style={[styles.rationaleText, { textAlign }]}>
          {rationale.replace(/^["'“”״]+|["'“”״]+$/g, '')}
        </Text>
      ) : (
        <Text style={[styles.fallbackText, { textAlign }]}>
          {t.outfits.stylistCard.defaultRationale}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    width: '94%',
    alignSelf: 'center',
  },
  headerRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  scoreBadge: {
    backgroundColor: '#EEF4F0',
    paddingVertical: 3.5,
    paddingHorizontal: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(74, 107, 83, 0.25)',
    alignItems: 'center',
  },
  scoreText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#4A6B53',
  },
  stylistLabel: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#9E5A38',
  },
  rationaleText: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 13.5,
    lineHeight: 20,
    color: '#1E1610',
    fontWeight: '500',
  },
  fallbackText: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
});
