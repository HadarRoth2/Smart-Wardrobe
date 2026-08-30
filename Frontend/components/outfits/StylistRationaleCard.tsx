import React from 'react';
import { StyleSheet, View, Text, I18nManager } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';

interface StylistRationaleCardProps {
  rationale?: string;
  matchScore: number; // e.g. 0.85 -> 85%
  styleName?: string;
}

export const StylistRationaleCard: React.FC<StylistRationaleCardProps> = ({
  rationale,
  matchScore,
  styleName = 'לוק מומלץ',
}) => {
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
      {/* Top Header Row: Match Badge + AI Sparkle Badge */}
      <View style={styles.headerRow}>
        <View style={styles.badgeContainer}>
          <Ionicons name="sparkles" size={14} color={colors.secondary} style={styles.sparkleIcon} />
          <Text style={styles.aiBadgeTitle}>סטייליסט AI</Text>
        </View>

        <View style={styles.scoreBadge}>
          <Text style={styles.scoreText}>{percentage}% התאמה</Text>
        </View>
      </View>

      {/* Stylist Rationale Hebrew Text */}
      {rationale ? (
        <Text style={styles.rationaleText} numberOfLines={4}>
          "{rationale}"
        </Text>
      ) : (
        <Text style={styles.fallbackText}>
          שילוב הרמוני ומאוזן בין הפריטים שיוצר מראה שלם, אלגנטי ונקי.
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(124, 62, 237, 0.15)',
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  headerRow: {
    flexDirection: 'row-reverse', // RTL alignment
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  badgeContainer: {
    flexDirection: 'row-reverse', // RTL alignment
    alignItems: 'center',
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
  },
  sparkleIcon: {
    marginLeft: 6,
  },
  aiBadgeTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
    textAlign: 'right',
  },
  scoreBadge: {
    backgroundColor: colors.successLight,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.2)',
  },
  scoreText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success,
  },
  rationaleText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textPrimary,
    fontWeight: '500',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  fallbackText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    fontStyle: 'italic',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
});
