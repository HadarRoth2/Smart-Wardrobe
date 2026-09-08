import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import {
  OrphanItem,
  Language,
  formatCategory,
  formatItemName,
  resolveImageUrl,
} from '@/services/gapAnalysisApi';

interface OrphanSelectorCarouselProps {
  orphans: OrphanItem[];
  selectedOrphanId?: string;
  onSelectOrphan: (orphanId?: string) => void;
  lang?: Language;
}

export const OrphanSelectorCarousel: React.FC<OrphanSelectorCarouselProps> = ({
  orphans,
  selectedOrphanId,
  onSelectOrphan,
  lang = 'en',
}) => {
  if (!orphans || orphans.length === 0) return null;

  const handleSelect = (id?: string) => {
    Haptics.selectionAsync();
    onSelectOrphan(id);
  };

  const isAllSelected = !selectedOrphanId;
  const isHe = lang === 'he';

  const formatOutfitCount = (count: number) => {
    if (isHe) {
      return count === 0 ? '0 לוקים' : `${count} לוק`;
    }
    return count === 0 ? '0 outfits' : count === 1 ? '1 outfit' : `${count} outfits`;
  };

  return (
    <View style={styles.container}>
      {/* Clean Header */}
      <View style={[styles.headerRow, isHe && styles.rowReverse]}>
        <Text style={styles.title}>
          {isHe ? 'פריטים ללא שילובים' : 'Underutilized Pieces'}
        </Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{orphans.length}</Text>
        </View>
      </View>

      {/* Horizontal Carousel */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, isHe && styles.rowReverse]}
      >
        {/* 'All Closet' Reset Card */}
        <TouchableOpacity
          style={[
            styles.allCard,
            isAllSelected && styles.allCardSelected,
          ]}
          onPress={() => handleSelect(undefined)}
          activeOpacity={0.7}
        >
          <View style={[styles.allIconWrapper, isAllSelected && styles.allIconWrapperSelected]}>
            <Ionicons
              name="grid-outline"
              size={20}
              color={isAllSelected ? '#FFF' : colors.primary}
            />
          </View>
          <Text style={[styles.allCardTitle, isAllSelected && styles.allCardTitleSelected]}>
            {isHe ? 'הכל' : 'All'}
          </Text>
        </TouchableOpacity>

        {/* Orphan Item Cards */}
        {orphans.map((orphan) => {
          const isSelected = selectedOrphanId === orphan.item_id;
          const resolvedImg = resolveImageUrl(orphan.image_url);

          return (
            <TouchableOpacity
              key={orphan.item_id}
              style={[
                styles.orphanCard,
                isSelected && styles.orphanCardSelected,
              ]}
              onPress={() => handleSelect(orphan.item_id)}
              activeOpacity={0.7}
            >
              {isSelected && (
                <View style={[styles.selectedCheckmark, isHe ? { right: 4 } : { left: 4 }]}>
                  <Ionicons name="checkmark" size={10} color="#FFF" />
                </View>
              )}

              {/* Garment Image */}
              <View style={styles.imageWrapper}>
                {resolvedImg ? (
                  <Image
                    source={{ uri: resolvedImg }}
                    style={styles.garmentImage}
                    contentFit="contain"
                    transition={150}
                  />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <Ionicons name="shirt-outline" size={22} color={colors.textSecondary} />
                  </View>
                )}

                {/* Status Pill Badge */}
                <View style={[styles.statusPill, orphan.valid_3clique_count > 0 && styles.statusPillWarn]}>
                  <Text style={styles.statusPillText}>
                    {formatOutfitCount(orphan.valid_3clique_count)}
                  </Text>
                </View>
              </View>

              {/* Item Details */}
              <Text style={styles.itemName} numberOfLines={1}>
                {formatItemName(orphan.name, lang, orphan.category)}
              </Text>
              <Text style={styles.itemCategory} numberOfLines={1}>
                {formatCategory(orphan.category, lang)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
    paddingVertical: 10,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F3F4F6',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary || '#1F2937',
  },
  badge: {
    backgroundColor: '#FEE2E2',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  scrollContent: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
  },
  allCard: {
    width: 78,
    height: 122,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  allCardSelected: {
    borderColor: colors.primary || '#4F46E5',
    backgroundColor: '#EEF2FF',
  },
  allIconWrapper: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  allIconWrapperSelected: {
    backgroundColor: colors.primary || '#4F46E5',
  },
  allCardTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary || '#1F2937',
    textAlign: 'center',
  },
  allCardTitleSelected: {
    color: colors.primary || '#4F46E5',
    fontWeight: '700',
  },
  orphanCard: {
    width: 92,
    height: 122,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    padding: 6,
    alignItems: 'center',
    position: 'relative',
  },
  orphanCardSelected: {
    borderColor: colors.primary || '#4F46E5',
    backgroundColor: '#F5F3FF',
  },
  selectedCheckmark: {
    position: 'absolute',
    top: 4,
    zIndex: 10,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.primary || '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrapper: {
    width: 68,
    height: 62,
    borderRadius: 8,
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 4,
    overflow: 'hidden',
  },
  garmentImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    position: 'absolute',
    bottom: 2,
    backgroundColor: 'rgba(239, 68, 68, 0.92)',
    paddingVertical: 1,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  statusPillWarn: {
    backgroundColor: 'rgba(217, 119, 6, 0.92)',
  },
  statusPillText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '700',
  },
  itemName: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary || '#1F2937',
    textAlign: 'center',
    width: '100%',
  },
  itemCategory: {
    fontSize: 9,
    color: colors.textSecondary || '#6B7280',
    textAlign: 'center',
    width: '100%',
  },
});
