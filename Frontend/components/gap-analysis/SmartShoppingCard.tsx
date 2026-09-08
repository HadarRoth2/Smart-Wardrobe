import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import {
  RecommendedAdditionOut,
  Language,
  formatCategory,
  formatColor,
  formatItemName,
  resolveImageUrl,
} from '@/services/gapAnalysisApi';

interface SmartShoppingCardProps {
  item: RecommendedAdditionOut;
  onPressPreview: (item: RecommendedAdditionOut) => void;
  lang?: Language;
}

export const SmartShoppingCard: React.FC<SmartShoppingCardProps> = ({
  item,
  onPressPreview,
  lang = 'en',
}) => {
  const handlePreviewPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPressPreview(item);
  };

  const rescuedItems = item.completed_existing_items.filter((it) => it.is_rescued_orphan);
  const resolvedCandidateImage = resolveImageUrl(item.image_url);
  const isHe = lang === 'he';
  const unlockedCount = item.unlocked_outfits?.length || item.delta_cliques;

  return (
    <View style={styles.card}>
      {/* Top Visuals & Info Row */}
      <View style={[styles.topRow, isHe && styles.rowReverse]}>
        {/* Candidate Item Image */}
        <View style={[styles.imageWrapper, isHe ? { marginLeft: 12 } : { marginRight: 12 }]}>
          {resolvedCandidateImage ? (
            <Image
              source={{ uri: resolvedCandidateImage }}
              style={styles.productImage}
              contentFit="contain"
              transition={150}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="shirt-outline" size={30} color={colors.textSecondary} />
            </View>
          )}

          {item.is_neutral_anchor && (
            <View style={styles.anchorBadge}>
              <Text style={styles.anchorBadgeText}>{isHe ? 'בסיס' : 'Core Staple'}</Text>
            </View>
          )}
        </View>

        {/* Product Details & Badges */}
        <View style={[styles.detailsContainer, isHe ? styles.alignRight : styles.alignLeft]}>
          {/* Marginal Gain Badge */}
          <View style={[styles.gainBadge, isHe && styles.rowReverse]}>
            <Ionicons name="sparkles" size={12} color={colors.secondary} />
            <Text style={styles.gainBadgeText}>
              {isHe ? `+${item.delta_cliques} לוקים חדשים` : `+${item.delta_cliques} Outfits`}
            </Text>
          </View>

          <Text style={[styles.productTitle, isHe ? styles.textRight : styles.textLeft]} numberOfLines={1}>
            {formatItemName(item.name, lang, item.master_category, item.color_family)}
          </Text>

          {/* Category & Color Tags */}
          <View style={[styles.tagRow, isHe && styles.rowReverse]}>
            <View style={styles.tagPill}>
              <Text style={styles.tagText}>{formatCategory(item.master_category, lang)}</Text>
            </View>
            <View style={[styles.tagPill, { backgroundColor: '#F3F4F6' }]}>
              <Text style={styles.tagText}>{formatColor(item.color_family, lang)}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Rescued Closet Items Row */}
      {rescuedItems.length > 0 && (
        <View style={styles.rescuedSection}>
          <Text style={[styles.rescuedHeaderText, isHe ? styles.textRight : styles.textLeft]}>
            {isHe ? 'משלים פריטים קיימים:' : 'Completes items in closet:'}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.rescuedList, isHe && styles.rowReverse]}
          >
            {rescuedItems.map((owned) => {
              const resolvedThumb = resolveImageUrl(owned.image_url);
              return (
                <View key={owned.id} style={[styles.rescuedChip, isHe && styles.rowReverse]}>
                  {resolvedThumb ? (
                    <Image
                      source={{ uri: resolvedThumb }}
                      style={[styles.rescuedThumb, isHe ? { marginLeft: 4 } : { marginRight: 4 }]}
                    />
                  ) : (
                    <View style={[styles.rescuedThumb, styles.rescuedThumbPlaceholder, isHe ? { marginLeft: 4 } : { marginRight: 4 }]}>
                      <Ionicons name="shirt-outline" size={10} color={colors.textSecondary} />
                    </View>
                  )}
                  <Text style={styles.rescuedName} numberOfLines={1}>
                    {formatItemName(owned.name, lang, owned.master_category, owned.color_family)}
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Bottom CTA Action Button */}
      <TouchableOpacity
        style={[styles.previewButton, isHe && styles.rowReverse]}
        onPress={handlePreviewPress}
        activeOpacity={0.8}
      >
        <Ionicons
          name="layers-outline"
          size={16}
          color="#FFFFFF"
          style={isHe ? { marginLeft: 6 } : { marginRight: 6 }}
        />
        <Text style={styles.previewButtonText}>
          {isHe ? `צפה ב-${unlockedCount} הלוקים` : `View ${unlockedCount} New Outfits`}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    marginBottom: 10,
    alignItems: 'center',
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  alignLeft: {
    alignItems: 'flex-start',
  },
  textRight: {
    textAlign: 'right',
  },
  textLeft: {
    textAlign: 'left',
  },
  imageWrapper: {
    width: 88,
    height: 98,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  productImage: {
    width: '90%',
    height: '90%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  anchorBadge: {
    position: 'absolute',
    bottom: 3,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 4,
    paddingVertical: 1,
    paddingHorizontal: 6,
  },
  anchorBadgeText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '700',
  },
  detailsContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  gainBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(124, 58, 237, 0.08)',
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 6,
    marginBottom: 4,
    gap: 4,
  },
  gainBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary,
  },
  productTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  tagPill: {
    backgroundColor: 'rgba(37, 99, 235, 0.06)',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  rescuedSection: {
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    padding: 8,
    marginBottom: 10,
  },
  rescuedHeaderText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E',
    marginBottom: 4,
  },
  rescuedList: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 1,
  },
  rescuedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  rescuedThumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E5E7EB',
  },
  rescuedThumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rescuedName: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  previewButton: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
  },
  previewButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
