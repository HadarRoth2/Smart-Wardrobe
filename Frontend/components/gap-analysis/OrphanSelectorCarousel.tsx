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
  lang = 'he',
}) => {
  const isHe = lang === 'he';
  const isAllSelected = !selectedOrphanId;
  const scrollRef = React.useRef<ScrollView>(null);
  const initialScrollDone = React.useRef(false);

  React.useEffect(() => {
    initialScrollDone.current = false;
    setTimeout(() => {
      if (isHe) {
        scrollRef.current?.scrollToEnd({ animated: false });
      } else {
        scrollRef.current?.scrollTo({ x: 0, animated: false });
      }
      initialScrollDone.current = true;
    }, 50);
  }, [lang, orphans, isHe]);

  // Sort orphans by outfit count ascending (fewest combinations first)
  const sortedOrphans = React.useMemo(() => {
    return [...orphans].sort((a, b) => {
      const countA = a.valid_3clique_count ?? 0;
      const countB = b.valid_3clique_count ?? 0;
      if (countA !== countB) {
        return countA - countB;
      }
      return (a.degree ?? 0) - (b.degree ?? 0);
    });
  }, [orphans]);

  const handleSelect = (id?: string) => {
    Haptics.selectionAsync();
    onSelectOrphan(id);
  };

  const handleContentSizeChange = () => {
    if (!initialScrollDone.current) {
      if (isHe) {
        scrollRef.current?.scrollToEnd({ animated: false });
      } else {
        scrollRef.current?.scrollTo({ x: 0, animated: false });
      }
      initialScrollDone.current = true;
    }
  };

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
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onContentSizeChange={handleContentSizeChange}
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
        {sortedOrphans.map((orphan) => {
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
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    marginBottom: 12,
    paddingVertical: 12,
    backgroundColor: '#FAF6EE',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#EDE6DA',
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
    fontFamily: 'Assistant_700Bold',
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1610',
  },
  badge: {
    backgroundColor: '#FBF2E9',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  badgeText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#9E5A38',
  },
  scrollContent: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
  },
  allCard: {
    width: 74,
    height: 82,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#EDE6DA',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  allCardSelected: {
    borderColor: '#9E5A38',
    backgroundColor: '#FBF2E9',
  },
  allIconWrapper: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF2E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  allIconWrapperSelected: {
    backgroundColor: '#9E5A38',
  },
  allCardTitle: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1E1610',
    textAlign: 'center',
  },
  allCardTitleSelected: {
    color: '#9E5A38',
    fontFamily: 'Assistant_700Bold',
    fontWeight: '700',
  },
  orphanCard: {
    width: 74,
    height: 82,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#EDE6DA',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  orphanCardSelected: {
    borderColor: '#9E5A38',
    backgroundColor: '#FBF2E9',
  },
  selectedCheckmark: {
    position: 'absolute',
    top: 4,
    zIndex: 10,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#9E5A38',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrapper: {
    width: 64,
    height: 72,
    borderRadius: 8,
    backgroundColor: '#FAF7F2',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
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
    paddingHorizontal: 5,
    borderRadius: 4,
  },
  statusPillWarn: {
    backgroundColor: 'rgba(217, 119, 6, 0.92)',
  },
  statusPillText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700',
  },
});
