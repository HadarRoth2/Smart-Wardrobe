import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
import { WardrobeHealthSummary } from '@/services/gapAnalysisApi';

interface WardrobeHealthBarProps {
  health: WardrobeHealthSummary;
}

export const WardrobeHealthBar: React.FC<WardrobeHealthBarProps> = ({ health }) => {
  const diversityPercent = Math.round((health.diversity_score || 0) * 100);

  // Determine health color theme based on score
  let scoreColor = colors.success;
  let scoreLabel = 'מלתחה מאוזנת';
  if (diversityPercent < 45) {
    scoreColor = colors.danger;
    scoreLabel = 'נדרש איזון';
  } else if (diversityPercent < 70) {
    scoreColor = colors.warning;
    scoreLabel = 'פוטנציאל גבוה';
  }

  return (
    <View style={styles.card}>
      {/* Header with Title & Diversity Gauge */}
      <View style={styles.headerRow}>
        <View style={styles.titleContainer}>
          <Text style={styles.sectionTitle}>מדד בריאות המלתחה</Text>
          <Text style={styles.scoreSubtext}>{scoreLabel}</Text>
        </View>

        <View style={[styles.gaugeBadge, { borderColor: scoreColor }]}>
          <Text style={[styles.gaugeText, { color: scoreColor }]}>{diversityPercent}%</Text>
          <Text style={styles.gaugeLabel}>גיוון ואיזון</Text>
        </View>
      </View>

      {/* 3 Quick Metric Chips */}
      <View style={styles.metricsRow}>
        {/* Total Owned */}
        <View style={styles.metricChip}>
          <View style={[styles.iconBox, { backgroundColor: 'rgba(37, 99, 235, 0.1)' }]}>
            <Ionicons name="shirt-outline" size={16} color={colors.primary} />
          </View>
          <Text style={styles.metricValue}>{health.total_owned_items}</Text>
          <Text style={styles.metricLabel}>פריטים בארון</Text>
        </View>

        {/* Existing Outfits */}
        <View style={styles.metricChip}>
          <View style={[styles.iconBox, { backgroundColor: 'rgba(16, 185, 129, 0.1)' }]}>
            <Ionicons name="sparkles-outline" size={16} color={colors.success} />
          </View>
          <Text style={styles.metricValue}>{health.total_existing_outfits}</Text>
          <Text style={styles.metricLabel}>לוקים שלמים</Text>
        </View>

        {/* Orphan / Bottleneck Items */}
        <View style={styles.metricChip}>
          <View style={[styles.iconBox, { backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}>
            <Ionicons name="help-buoy-outline" size={16} color={colors.warning} />
          </View>
          <Text style={[styles.metricValue, { color: health.total_orphans > 0 ? colors.warning : colors.textPrimary }]}>
            {health.total_orphans}
          </Text>
          <Text style={styles.metricLabel}>פריטים בודדים</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  titleContainer: {
    alignItems: 'flex-end',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
  },
  scoreSubtext: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: 'right',
  },
  gaugeBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1.5,
  },
  gaugeText: {
    fontSize: 18,
    fontWeight: '800',
  },
  gaugeLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  metricsRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  metricChip: {
    flex: 1,
    alignItems: 'center',
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  metricValue: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: 2,
  },
});
