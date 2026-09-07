import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import {
  RecommendedAdditionOut,
  formatCategoryHebrew,
  formatColorHebrew,
  resolveImageUrl,
} from '@/services/gapAnalysisApi';

interface SmartShoppingCardProps {
  item: RecommendedAdditionOut;
  onPressPreview: (item: RecommendedAdditionOut) => void;
}

export const SmartShoppingCard: React.FC<SmartShoppingCardProps> = ({ item, onPressPreview }) => {
  const handlePreviewPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPressPreview(item);
  };

  const rescuedItems = item.completed_existing_items.filter((it) => it.is_rescued_orphan);
  const resolvedCandidateImage = resolveImageUrl(item.image_url);

  return (
    <View style={styles.card}>
      {/* Top Visuals & Info Row */}
      <View style={styles.topRow}>
        {/* Candidate Item Image */}
        <View style={styles.imageWrapper}>
          {resolvedCandidateImage ? (
            <Image
              source={{ uri: resolvedCandidateImage }}
              style={styles.productImage}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="shirt-outline" size={36} color={colors.textSecondary} />
            </View>
          )}


          {item.is_neutral_anchor && (
            <View style={styles.anchorBadge}>
              <Text style={styles.anchorBadgeText}>פריט בסיס מחבר</Text>
            </View>
          )}
        </View>

        {/* Product Details & Badges */}
        <View style={styles.detailsContainer}>
          {/* Marginal Gain Badge */}
          <View style={styles.gainBadge}>
            <Ionicons name="trending-up" size={14} color={colors.secondary} />
            <Text style={styles.gainBadgeText}>+{item.delta_cliques} לוקים חדשים</Text>
          </View>

          <Text style={styles.productTitle} numberOfLines={2}>
            {item.name}
          </Text>

          {/* Category & Color Tags */}
          <View style={styles.tagRow}>
            <View style={styles.tagPill}>
              <Text style={styles.tagText}>{formatCategoryHebrew(item.master_category)}</Text>
            </View>
            <View style={[styles.tagPill, { backgroundColor: '#F3F4F6' }]}>
              <Text style={styles.tagText}>{formatColorHebrew(item.color_family)}</Text>
            </View>
          </View>
        </View>
      </View>


      {/* Rescued Closet Items Row */}
      {rescuedItems.length > 0 && (
        <View style={styles.rescuedSection}>
          <View style={styles.rescuedHeader}>
            <Ionicons name="sparkles" size={14} color={colors.warning} />
            <Text style={styles.rescuedHeaderText}>
              מחזיר לשימוש {rescuedItems.length} פריטים בארון שלך:
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rescuedList}
          >
            {rescuedItems.map((owned) => {
              const resolvedThumb = resolveImageUrl(owned.image_url);
              return (
                <View key={owned.id} style={styles.rescuedChip}>
                  {resolvedThumb ? (
                    <Image source={{ uri: resolvedThumb }} style={styles.rescuedThumb} />
                  ) : (
                    <View style={[styles.rescuedThumb, styles.rescuedThumbPlaceholder]}>
                      <Ionicons name="shirt-outline" size={12} color={colors.textSecondary} />
                    </View>
                  )}
                  <Text style={styles.rescuedName} numberOfLines={1}>
                    {owned.name}
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Bottom CTA Action Button */}
      <TouchableOpacity
        style={styles.previewButton}
        onPress={handlePreviewPress}
        activeOpacity={0.8}
      >
        <Ionicons name="layers-outline" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
        <Text style={styles.previewButtonText}>צפה בלוקים החדשים שנפתחים</Text>
      </TouchableOpacity>
    </View>
  );
};


const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row-reverse',
    marginBottom: 14,
  },
  imageWrapper: {
    width: 105,
    height: 125,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
    marginLeft: 14,
    position: 'relative',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  anchorBadge: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 6,
    paddingVertical: 2,
    alignItems: 'center',
  },
  anchorBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700',
  },
  detailsContainer: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  gainBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: 'rgba(124, 58, 237, 0.08)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 6,
  },
  gainBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
    marginRight: 4,
  },
  productTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: 8,
  },
  tagRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  rescuedSection: {
    backgroundColor: '#FFFDF5',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.2)',
  },
  rescuedHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: 6,
  },
  rescuedHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
    marginRight: 4,
  },
  rescuedList: {
    flexDirection: 'row-reverse',
    gap: 8,
    paddingVertical: 2,
  },
  rescuedChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  rescuedThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginLeft: 6,
    backgroundColor: '#E5E7EB',
  },
  rescuedThumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rescuedName: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  aiBox: {
    backgroundColor: 'rgba(124, 58, 237, 0.04)',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.12)',
  },
  aiHeaderRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: 6,
  },
  aiHeadline: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.secondary,
    marginRight: 6,
    flex: 1,
    textAlign: 'right',
  },
  aiExplanation: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: 8,
  },
  tipBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderRadius: 8,
    padding: 8,
  },
  tipTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: 2,
  },
  tipText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.textSecondary,
    textAlign: 'right',
  },
  previewButton: {
    backgroundColor: colors.primary,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  previewButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
