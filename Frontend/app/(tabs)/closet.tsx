import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { colors } from '@/constants/colors';
import {
  ClothingItem,
  fetchClothingItems,
} from '@/services/clothesApi';
import { useLanguage } from '@/context/LanguageContext';
import { ItemDetailModal } from '@/components/ItemDetailModal';

const CATEGORY_KEYS = [
  'all',
  'tops',
  'bottoms',
  'one_piece',
  'outerwear',
  'shoes',
  'accessories',
] as const;

type CategoryKey = typeof CATEGORY_KEYS[number];
type StatusTabKey = 'all' | 'in_wardrobe' | 'in_laundry';

export default function ClosetScreen() {
  const router = useRouter();
  const { t, isRTL, textAlign, flexDirection } = useLanguage();

  const [items, setItems] = useState<ClothingItem[]>([]);
  const [selectedStatusTab, setSelectedStatusTab] = useState<StatusTabKey>('all');
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<CategoryKey>('all');
  const [selectedDetailItem, setSelectedDetailItem] = useState<ClothingItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const categoryScrollRef = useRef<ScrollView>(null);
  const hasInitialScrolled = useRef<boolean>(false);

  useEffect(() => {
    hasInitialScrolled.current = false;
    const timer = setTimeout(() => {
      if (isRTL) {
        categoryScrollRef.current?.scrollToEnd({ animated: false });
      } else {
        categoryScrollRef.current?.scrollTo({ x: 0, animated: false });
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [isRTL]);

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  const lastLocalUpdate = useRef<number>(0);

  const handleDetailStatusUpdated = (updatedItem: ClothingItem) => {
    lastLocalUpdate.current = Date.now();
    setItems((prevItems) =>
      prevItems.map((it) => (it.id === updatedItem.id ? { ...it, ...updatedItem } : it))
    );
    // Only update detail item if the modal is actively open for this item; keep current state otherwise
    setSelectedDetailItem((prev) => (prev && prev.id === updatedItem.id ? { ...prev, ...updatedItem } : prev));
  };

  const handleDetailItemDeleted = (deletedId: string) => {
    lastLocalUpdate.current = Date.now();
    setItems((prevItems) => prevItems.filter((it) => it.id !== deletedId));
    setSelectedDetailItem((prev) => (prev && prev.id === deletedId ? null : prev));
  };

  /**
   * Load all items from the backend database
   */
  const loadItems = useCallback(async (isPullToRefresh = false) => {
    // Guard against overwriting recent local updates on modal close focus triggers
    if (!isPullToRefresh && Date.now() - lastLocalUpdate.current < 5000) {
      return;
    }

    if (isPullToRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading((prev) => (items.length === 0 ? true : prev));
    }
    setErrorMessage(null);

    try {
      const data = await fetchClothingItems(undefined);
      if (Date.now() - lastLocalUpdate.current >= 5000) {
        setItems(data || []);
        const urls = (data || []).map((it) => it.image_url).filter(Boolean);
        if (urls.length > 0) {
          Image.prefetch(urls);
        }
      }
      if (isPullToRefresh) {
        triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.common.error;
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [t.common.error, items.length]);

  const silentSyncItems = useCallback(async () => {
    // Avoid overwriting fresh optimistic updates with in-flight stale server data
    if (Date.now() - lastLocalUpdate.current < 5000) return;

    try {
      const data = await fetchClothingItems(undefined);
      if (Date.now() - lastLocalUpdate.current < 5000) return;

      setItems((prev) => {
        if (JSON.stringify(prev) !== JSON.stringify(data)) {
          return data || [];
        }
        return prev;
      });
      setSelectedDetailItem((currentDetail) => {
        if (!currentDetail) return null;
        const matching = data?.find((d) => d.id === currentDetail.id);
        if (matching && JSON.stringify(matching) !== JSON.stringify(currentDetail)) {
          return matching;
        }
        return currentDetail;
      });
    } catch {
      // Ignore background network hiccups
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadItems();

      // Live 3-second background sync for hardware wardrobe scan events
      const syncInterval = setInterval(() => {
        silentSyncItems();
      }, 3000);

      return () => {
        clearInterval(syncInterval);
      };
    }, [loadItems, silentSyncItems])
  );

  const normalizeCategory = (cat?: string): CategoryKey => {
    if (!cat) return 'all';
    const c = cat.toLowerCase().trim();
    if (c.includes('top') || c.includes('shirt')) return 'tops';
    if (c.includes('bottom') || c.includes('pant') || c.includes('skirt') || c.includes('trouser')) return 'bottoms';
    if (c.includes('dress') || c.includes('jumpsuit') || c.includes('one_piece') || c.includes('onepiece')) return 'one_piece';
    if (c.includes('outer') || c.includes('jacket') || c.includes('coat')) return 'outerwear';
    if (c.includes('shoe') || c.includes('footwear')) return 'shoes';
    if (c.includes('access') || c.includes('bag') || c.includes('hat') || c.includes('belt')) return 'accessories';
    return 'all';
  };

  // Compute status counts dynamically
  const wardrobeCount = items.filter(
    (item) => item.is_in_closet !== false && item.status !== 'in_laundry'
  ).length;

  const laundryCount = items.filter(
    (item) => item.is_in_closet === false || item.status === 'in_laundry'
  ).length;

  const totalCount = items.length;

  // Compute filtered items instantly in-memory
  const filteredItems = items.filter((item) => {
    const isLaundry = item.is_in_closet === false || item.status === 'in_laundry';

    // 1. Filter by status tab
    if (selectedStatusTab === 'in_wardrobe' && isLaundry) return false;
    if (selectedStatusTab === 'in_laundry' && !isLaundry) return false;

    // 2. Filter by category
    if (selectedCategoryKey === 'all') return true;
    return normalizeCategory(item.category) === selectedCategoryKey;
  });

  /**
   * Render single minimalist clothing catalog card
   */
  const renderClothingCard = ({ item }: { item: ClothingItem }) => {
    const isLaundry = item.is_in_closet === false || item.status === 'in_laundry';

    return (
      <TouchableOpacity
        style={[styles.card, isLaundry && styles.cardLaundry]}
        onPress={() => {
          triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
          setSelectedDetailItem(item);
        }}
        activeOpacity={0.88}
      >
        {/* Garment Cutout Image Container */}
        <View style={[styles.imageWrapper, isLaundry && styles.imageWrapperLaundry]}>
          <Image
            source={{ uri: item.image_url }}
            style={[styles.itemImage, isLaundry && styles.itemImageLaundry]}
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            transition={150}
          />

          {/* Sleek Minimalist Floating Pill for In Laundry Items */}
          {isLaundry ? (
            <View style={[styles.laundryOverlayBadge, isRTL ? styles.laundryBadgeRTL : styles.laundryBadgeLTR, { flexDirection }]}>
              <Ionicons
                name="water"
                size={11}
                color="#9E5A38"
                style={isRTL ? { marginLeft: 3 } : { marginRight: 3 }}
              />
              <Text style={styles.laundryOverlayBadgeText}>
                {t.closet.itemCard.laundryBadge}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Clean Single-Line Info Row (Title + Color Swatch Dot) */}
        <View style={[styles.cardInfoRow, { flexDirection }]}>
          {item.color_hex ? (
            <View
              style={[
                styles.colorDot,
                { backgroundColor: item.color_hex },
              ]}
            />
          ) : null}
          <Text
            style={[
              styles.itemName,
              { textAlign },
              isLaundry && styles.itemNameLaundry,
            ]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {item.name}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  /**
   * Render Empty State based on active filters
   */
  const renderEmptyState = () => {
    if (isLoading) return null;

    if (selectedStatusTab === 'in_laundry') {
      return (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconCircle, { backgroundColor: '#FBF2E9' }]}>
            <Ionicons name="sparkles-outline" size={44} color="#9E5A38" />
          </View>
          <Text style={[styles.emptyTitle, { textAlign: 'center' }]}>
            {t.closet.emptyLaundryTitle}
          </Text>
          <Text style={[styles.emptySubtitle, { textAlign: 'center' }]}>
            {t.closet.emptyLaundrySubtitle}
          </Text>
        </View>
      );
    }

    if (selectedStatusTab === 'in_wardrobe' && wardrobeCount === 0) {
      return (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="shirt-outline" size={44} color="#786F66" />
          </View>
          <Text style={[styles.emptyTitle, { textAlign: 'center' }]}>
            {t.closet.emptyInClosetTitle}
          </Text>
          <Text style={[styles.emptySubtitle, { textAlign: 'center' }]}>
            {t.closet.emptyInClosetSubtitle}
          </Text>
          <TouchableOpacity
            style={[styles.emptyButton, { flexDirection }]}
            onPress={() => router.push('/add-item')}
            activeOpacity={0.85}
          >
            <Ionicons
              name="add-outline"
              size={18}
              color="#FAF6EE"
              style={isRTL ? styles.buttonIconRTL : styles.buttonIconLTR}
            />
            <Text style={styles.emptyButtonText}>{t.closet.emptyAddBtn}</Text>
          </TouchableOpacity>
        </View>
      );
    }

    const selectedCategoryLabel = t.closet.categories[selectedCategoryKey];

    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}>
          <Ionicons name="shirt-outline" size={44} color="#786F66" />
        </View>
        <Text style={[styles.emptyTitle, { textAlign: 'center' }]}>
          {selectedCategoryKey === 'all'
            ? t.closet.emptyTitle
            : `${selectedCategoryLabel} - ${t.closet.emptyTitle}`}
        </Text>
        <Text style={[styles.emptySubtitle, { textAlign: 'center' }]}>
          {t.closet.emptySubtitle}
        </Text>
        <TouchableOpacity
          style={[styles.emptyButton, { flexDirection }]}
          onPress={() => router.push('/add-item')}
          activeOpacity={0.85}
        >
          <Ionicons
            name="add-outline"
            size={18}
            color="#FAF6EE"
            style={isRTL ? styles.buttonIconRTL : styles.buttonIconLTR}
          />
          <Text style={styles.emptyButtonText}>{t.closet.emptyAddBtn}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        {/* 1. Streamlined Status Tabs with Built-in Counts */}
        <View style={styles.statusSegmentWrapper}>
          <View style={[styles.statusSegmentContainer, { flexDirection }]}>
            <TouchableOpacity
              style={[
                styles.statusTab,
                selectedStatusTab === 'all' && styles.statusTabActive,
              ]}
              onPress={() => {
                triggerHaptic();
                setSelectedStatusTab('all');
              }}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.statusTabText,
                  selectedStatusTab === 'all' && styles.statusTabTextActive,
                ]}
                numberOfLines={1}
              >
                {t.closet.statusAll} ({totalCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.statusTab,
                selectedStatusTab === 'in_wardrobe' && styles.statusTabActive,
              ]}
              onPress={() => {
                triggerHaptic();
                setSelectedStatusTab('in_wardrobe');
              }}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.statusTabText,
                  selectedStatusTab === 'in_wardrobe' && styles.statusTabTextActive,
                ]}
                numberOfLines={1}
              >
                {t.closet.statusInCloset} ({wardrobeCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.statusTab,
                selectedStatusTab === 'in_laundry' && styles.statusTabActive,
              ]}
              onPress={() => {
                triggerHaptic();
                setSelectedStatusTab('in_laundry');
              }}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.statusTabText,
                  selectedStatusTab === 'in_laundry' && styles.statusTabTextActive,
                ]}
                numberOfLines={1}
              >
                {t.closet.statusLaundry} ({laundryCount})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. Category Horizontal Scroll Filter Bar */}
        <View style={styles.filterSection}>
          <ScrollView
            ref={categoryScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.filterScrollContent, { flexDirection }]}
            onContentSizeChange={() => {
              if (isRTL && !hasInitialScrolled.current) {
                categoryScrollRef.current?.scrollToEnd({ animated: false });
                hasInitialScrolled.current = true;
              }
            }}
          >
            {CATEGORY_KEYS.map((catKey) => {
              const isSelected = selectedCategoryKey === catKey;
              const label = t.closet.categories[catKey];
              return (
                <TouchableOpacity
                  key={catKey}
                  style={[
                    styles.filterPill,
                    isSelected ? styles.filterPillActive : styles.filterPillInactive,
                  ]}
                  onPress={() => {
                    triggerHaptic();
                    setSelectedCategoryKey(catKey);
                  }}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      isSelected ? styles.filterPillTextActive : styles.filterPillTextInactive,
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Error Banner */}
        {errorMessage && (
          <View style={[styles.errorBanner, { flexDirection }]}>
            <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
            <Text style={[styles.errorText, { textAlign }]} numberOfLines={2}>
              {errorMessage}
            </Text>
            <TouchableOpacity onPress={() => loadItems()} style={styles.retryButton}>
              <Text style={styles.retryButtonText}>{t.common.retry}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Loading Spinner or Grid Content */}
        {isLoading && items.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#9E5A38" />
            <Text style={styles.loadingText}>{t.common.loading}</Text>
          </View>
        ) : (
          <FlatList
            data={filteredItems}
            extraData={[items, selectedStatusTab, selectedCategoryKey]}
            keyExtractor={(item) => item.id}
            renderItem={renderClothingCard}
            numColumns={2}
            columnWrapperStyle={styles.gridRow}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={renderEmptyState}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => loadItems(true)}
                tintColor="#9E5A38"
                colors={['#9E5A38']}
              />
            }
          />
        )}

        {/* Item Detail Modal (for detail view, status toggle, delete, wear logging, NFC) */}
        <ItemDetailModal
          visible={!!selectedDetailItem}
          item={selectedDetailItem}
          onClose={() => setSelectedDetailItem(null)}
          onStatusUpdated={handleDetailStatusUpdated}
          onItemDeleted={handleDetailItemDeleted}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  safeArea: {
    flex: 1,
  },

  // Status Segment Tabs
  statusSegmentWrapper: {
    paddingHorizontal: 16,
    paddingTop: 20,
    marginBottom: 14,
  },
  statusSegmentContainer: {
    backgroundColor: '#F7F1E7',
    borderRadius: 14,
    padding: 3,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    gap: 4,
  },
  statusTab: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },
  statusTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  statusTabText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12.5,
    fontWeight: '600',
    color: '#786F66',
  },
  statusTabTextActive: {
    fontFamily: 'Assistant_800ExtraBold',
    fontWeight: '800',
    color: '#9E5A38',
  },

  // 3. Category Filter Chips
  filterSection: {
    marginBottom: 12,
  },
  filterScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  filterPillActive: {
    backgroundColor: '#9E5A38',
    borderColor: '#9E5A38',
  },
  filterPillInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#EDE6DA',
  },
  filterPillText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12.5,
    fontWeight: '600',
  },
  filterPillTextActive: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontWeight: '700',
  },
  filterPillTextInactive: {
    color: '#786F66',
  },

  // 4. Garment Grid & Minimalist Catalog Card
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    flexGrow: 1,
  },
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  card: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardLaundry: {
    borderColor: '#E8D5C4',
    backgroundColor: '#FAF7F2',
  },
  imageWrapper: {
    height: 150,
    backgroundColor: '#FAF6EE',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  imageWrapperLaundry: {
    backgroundColor: '#F5EFE6',
    opacity: 0.45,
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  itemImageLaundry: {
    opacity: 0.8,
  },
  laundryOverlayBadge: {
    position: 'absolute',
    top: 8,
    backgroundColor: '#FBF2E9',
    borderWidth: 1,
    borderColor: '#E8D5C4',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    zIndex: 2,
  },
  laundryBadgeLTR: {
    left: 8,
  },
  laundryBadgeRTL: {
    right: 8,
  },
  laundryOverlayBadgeText: {
    fontFamily: 'Assistant_700Bold',
    color: '#9E5A38',
    fontSize: 10.5,
    fontWeight: '700',
  },
  cardInfoRow: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    gap: 6,
  },
  colorDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  itemName: {
    flex: 1,
    fontFamily: 'Assistant_700Bold',
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E1610',
  },
  itemNameLaundry: {
    color: '#786F66',
  },

  // 5. Empty State & Errors
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F7F1E7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  emptyTitle: {
    fontFamily: 'Assistant_800ExtraBold',
    fontSize: 18,
    fontWeight: '800',
    color: '#1E1610',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 13.5,
    color: '#786F66',
    marginBottom: 20,
    lineHeight: 18,
  },
  emptyButton: {
    backgroundColor: '#9E5A38',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  emptyButtonText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonIconLTR: {
    marginRight: 6,
  },
  buttonIconRTL: {
    marginLeft: 6,
  },
  errorBanner: {
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontFamily: 'Assistant_500Medium',
    fontSize: 12,
    color: colors.danger,
  },
  retryButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: colors.danger,
    borderRadius: 6,
  },
  retryButtonText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FFFFFF',
    fontSize: 11,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 12,
  },
  loadingText: {
    fontFamily: 'Assistant_500Medium',
    fontSize: 14,
    color: '#786F66',
  },
});
