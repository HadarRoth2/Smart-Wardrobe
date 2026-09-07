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
  formatCategoryHebrew,
  resolveImageUrl,
} from '@/services/gapAnalysisApi';

interface OrphanSelectorCarouselProps {
  orphans: OrphanItem[];
  selectedOrphanId?: string;
  onSelectOrphan: (orphanId?: string) => void;
}

export const OrphanSelectorCarousel: React.FC<OrphanSelectorCarouselProps> = ({
  orphans,
  selectedOrphanId,
  onSelectOrphan,
}) => {
  if (!orphans || orphans.length === 0) return null;

  const handleSelect = (id?: string) => {
    Haptics.selectionAsync();
    onSelectOrphan(id);
  };

  const isAllSelected = !selectedOrphanId;

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.headerRow}>
        <View style={styles.badge}>
          <Ionicons name="sparkles" size={12} color="#D97706" />
          <Text style={styles.badgeText}>{orphans.length} פריטים ממתינים</Text>
        </View>
        <Text style={styles.title}>חורים בארון הדורשים מענה</Text>
      </View>
      <Text style={styles.subtitle}>
        בחר/י פריט מהארון כדי לראות 5 פריטי קנייה ממוקדים שישלימו עבורו לוקים שלמים
      </Text>

      {/* Horizontal Carousel */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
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
              name="apps"
              size={22}
              color={isAllSelected ? '#FFF' : colors.primary}
            />
          </View>
          <Text style={[styles.allCardTitle, isAllSelected && styles.allCardTitleSelected]}>
            כלל הארון
          </Text>
          <Text style={styles.allCardSub}>המלצות רוחביות</Text>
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
              {/* Selected Checkmark Overlay */}
              {isSelected && (
                <View style={styles.selectedCheckmark}>
                  <Ionicons name="checkmark" size={12} color="#FFF" />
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
                    <Ionicons name="shirt-outline" size={26} color={colors.textSecondary} />
                  </View>
                )}

                {/* Status Pill Badge */}
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>
                    {orphan.valid_3clique_count === 0
                      ? '0 לוקים בארון'
                      : orphan.valid_3clique_count === 1
                      ? 'לוק 1 בלבד'
                      : `${orphan.valid_3clique_count} לוקים בלבד`}
                  </Text>
                </View>
              </View>

              {/* Item Details */}
              <Text style={styles.itemName} numberOfLines={1}>
                {orphan.name}
              </Text>
              <Text style={styles.itemCategory} numberOfLines={1}>
                {formatCategoryHebrew(orphan.category)}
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
    marginVertical: 10,
    paddingVertical: 14,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border || '#E5E7EB',
  },
  headerRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary || '#1F2937',
    textAlign: 'right',
  },
  badge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    gap: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  subtitle: {
    fontSize: 12,
    color: colors.textSecondary || '#6B7280',
    textAlign: 'right',
    paddingHorizontal: 16,
    marginBottom: 12,
    lineHeight: 16,
  },
  scrollContent: {
    flexDirection: 'row-reverse',
    paddingHorizontal: 16,
    gap: 12,
  },
  allCard: {
    width: 108,
    height: 146,
    borderRadius: 14,
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  allCardSelected: {
    borderColor: colors.primary || '#4F46E5',
    backgroundColor: '#EEF2FF',
    borderWidth: 2,
  },
  allIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  allIconWrapperSelected: {
    backgroundColor: colors.primary || '#4F46E5',
  },
  allCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary || '#1F2937',
    marginBottom: 2,
    textAlign: 'center',
  },
  allCardTitleSelected: {
    color: colors.primary || '#4F46E5',
    fontWeight: '800',
  },
  allCardSub: {
    fontSize: 10,
    color: colors.textSecondary || '#6B7280',
    textAlign: 'center',
  },
  orphanCard: {
    width: 114,
    height: 146,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    padding: 8,
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  orphanCardSelected: {
    borderColor: colors.primary || '#4F46E5',
    backgroundColor: '#F5F3FF',
    borderWidth: 2,
    shadowOpacity: 0.15,
  },
  selectedCheckmark: {
    position: 'absolute',
    top: 6,
    right: 6,
    zIndex: 10,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary || '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrapper: {
    width: 80,
    height: 72,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 6,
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
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    paddingVertical: 1,
    paddingHorizontal: 5,
    borderRadius: 6,
  },
  statusPillText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '800',
  },
  itemName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary || '#1F2937',
    textAlign: 'center',
    width: '100%',
  },
  itemCategory: {
    fontSize: 10,
    color: colors.textSecondary || '#6B7280',
    textAlign: 'center',
    width: '100%',
    marginTop: 1,
  },
});
