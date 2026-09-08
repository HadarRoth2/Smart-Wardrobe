import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  ScrollView,
  Alert,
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
  updateClothingStatus,
  deleteClothingItem,
} from '@/services/clothesApi';
import { logSingleItemWear } from '@/services/personalizationApi';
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
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());
  const [loggedWearIds, setLoggedWearIds] = useState<Set<string>>(new Set());
  const [loggingWearId, setLoggingWearId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleDetailStatusUpdated = (updatedItem: ClothingItem) => {
    setItems((prevItems) =>
      prevItems.map((it) => (it.id === updatedItem.id ? updatedItem : it))
    );
    setSelectedDetailItem(updatedItem);
  };

  const handleDetailItemDeleted = (deletedId: string) => {
    setItems((prevItems) => prevItems.filter((it) => it.id !== deletedId));
    setSelectedDetailItem(null);
  };

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(style).catch(() => {});
    }
  };

  /**
   * Load all items from the backend database
   */
  const loadItems = useCallback(async (isPullToRefresh = false) => {
    if (isPullToRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage(null);

    try {
      const data = await fetchClothingItems(undefined);
      setItems(data);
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
  }, [t.common.error]);

  const silentSyncItems = useCallback(async () => {
    try {
      const data = await fetchClothingItems(undefined);
      setItems((prev) => {
        if (JSON.stringify(prev) !== JSON.stringify(data)) {
          return data;
        }
        return prev;
      });
      setSelectedDetailItem((currentDetail) => {
        if (!currentDetail) return null;
        const matching = data.find((d) => d.id === currentDetail.id);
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

      // Live 2-second background sync for hardware wardrobe scan events
      const syncInterval = setInterval(() => {
        silentSyncItems();
      }, 2000);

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
   * Toggle between 'in_wardrobe' and 'in_laundry' status
   */
  const handleToggleClosetStatus = async (item: ClothingItem) => {
    if (updatingIds.has(item.id)) return;

    const previousInCloset = item.is_in_closet;
    const newInCloset = !previousInCloset;
    const newStatus = newInCloset ? 'in_wardrobe' : 'in_laundry';

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);

    // Optimistic UI update
    setItems((prevItems) =>
      prevItems.map((it) =>
        it.id === item.id
          ? { ...it, is_in_closet: newInCloset, status: newStatus }
          : it
      )
    );

    setUpdatingIds((prev) => new Set(prev).add(item.id));

    try {
      await updateClothingStatus(item.id, newStatus, false);
    } catch {
      // Revert on error
      setItems((prevItems) =>
        prevItems.map((it) =>
          it.id === item.id
            ? { ...it, is_in_closet: previousInCloset, status: item.status }
            : it
        )
      );
      Alert.alert(t.common.error, t.common.retry);
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  /**
   * Delete item with confirmation
   */
  const handleDeleteItem = (item: ClothingItem) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);

    Alert.alert(
      t.modals.clothingPreview.deleteConfirm,
      `${t.modals.clothingPreview.deleteConfirmDesc} (${item.name})`,
      [
        {
          text: t.common.cancel,
          style: 'cancel',
        },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: async () => {
            const backupItems = [...items];
            setItems((prev) => prev.filter((it) => it.id !== item.id));

            try {
              await deleteClothingItem(item.id);
            } catch {
              setItems(backupItems);
              Alert.alert(t.common.error, t.common.retry);
            }
          },
        },
      ]
    );
  };

  /**
   * Log wear event for single item
   */
  const handleLogItemWear = async (item: ClothingItem) => {
    if (loggedWearIds.has(item.id) || loggingWearId === item.id) return;

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setLoggingWearId(item.id);

    try {
      await logSingleItemWear(item.id);
      setLoggedWearIds((prev) => new Set(prev).add(item.id));

      if (Platform.OS === 'web') {
        window.alert(t.closet.itemCard.wornSuccess);
      } else {
        Alert.alert('✨', t.closet.itemCard.wornSuccess);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.common.error;
      Alert.alert(t.common.error, msg);
    } finally {
      setLoggingWearId(null);
    }
  };

  /**
   * Render single clothing item card
   */
  const renderClothingCard = ({ item }: { item: ClothingItem }) => {
    const isUpdating = updatingIds.has(item.id);
    const catKey = normalizeCategory(item.category);
    const displayCategory = t.closet.categories[catKey] ?? item.category;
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
        {/* Image Container */}
        <View style={[styles.imageWrapper, isLaundry && styles.imageWrapperLaundry]}>
          <Image
            source={{ uri: item.image_url }}
            style={[styles.itemImage, isLaundry && styles.itemImageLaundry]}
            contentFit="contain"
            transition={200}
          />

          {/* Distinctive Status Overlay Badge for In Laundry Items */}
          {isLaundry ? (
            <View style={[styles.laundryOverlayBadge, { flexDirection }]}>
              <Ionicons
                name="water"
                size={11}
                color="#FFFFFF"
                style={isRTL ? { marginLeft: 3 } : { marginRight: 3 }}
              />
              <Text style={styles.laundryOverlayBadgeText}>
                {t.closet.itemCard.laundryBadge}
              </Text>
            </View>
          ) : null}

          {/* Color Dot Swatch */}
          {item.color_hex ? (
            <View
              style={[
                styles.colorDot,
                { backgroundColor: item.color_hex },
              ]}
            />
          ) : null}

          {/* Delete Action Button */}
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDeleteItem(item)}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
          </TouchableOpacity>
        </View>

        {/* Card Info Section */}
        <View style={styles.cardContent}>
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

          <View style={[styles.badgeRow, { flexDirection }]}>
            {/* Category Tag */}
            <View style={[styles.categoryBadge, isLaundry && styles.categoryBadgeLaundry]}>
              <Text
                style={[
                  styles.categoryBadgeText,
                  isLaundry && styles.categoryBadgeTextLaundry,
                ]}
              >
                {displayCategory}
              </Text>
            </View>
          </View>

          <View style={[styles.cardActionsRow, { flexDirection }]}>
            {/* Status Toggle Pill Button */}
            <TouchableOpacity
              style={[
                styles.statusToggle,
                { flexDirection },
                !isLaundry ? styles.statusInCloset : styles.statusLaundry,
                isUpdating && { opacity: 0.8 },
              ]}
              onPress={() => handleToggleClosetStatus(item)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={!isLaundry ? 'checkmark-circle' : 'refresh-circle'}
                size={13}
                color={!isLaundry ? colors.success : colors.warning}
                style={isRTL ? styles.statusIconRTL : styles.statusIconLTR}
              />
              <Text
                style={[
                  styles.statusToggleText,
                  !isLaundry
                    ? styles.statusTextInCloset
                    : styles.statusTextLaundry,
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {!isLaundry ? t.closet.itemCard.inClosetBadge : t.closet.itemCard.laundryBadge}
              </Text>
            </TouchableOpacity>

            {/* Log Wear Today Button */}
            <TouchableOpacity
              style={[
                styles.wearTodayButton,
                { flexDirection },
                loggedWearIds.has(item.id) && styles.wearTodayButtonActive,
                isLaundry && styles.wearTodayButtonDisabled,
              ]}
              onPress={() => handleLogItemWear(item)}
              disabled={loggedWearIds.has(item.id) || loggingWearId === item.id || isLaundry}
              activeOpacity={0.75}
            >
              {loggingWearId === item.id ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name={loggedWearIds.has(item.id) ? 'checkmark-circle' : 'shirt'}
                    size={11}
                    color={
                      loggedWearIds.has(item.id)
                        ? '#FFFFFF'
                        : isLaundry
                        ? colors.textSecondary
                        : colors.primary
                    }
                    style={isRTL ? { marginLeft: 3 } : { marginRight: 3 }}
                  />
                  <Text
                    style={[
                      styles.wearTodayButtonText,
                      loggedWearIds.has(item.id) && styles.wearTodayButtonTextActive,
                      isLaundry && styles.wearTodayButtonTextDisabled,
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {loggedWearIds.has(item.id) ? t.closet.itemCard.woreToday : t.closet.itemCard.markWorn}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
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
          <View style={[styles.emptyIconCircle, { backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}>
            <Ionicons name="sparkles-outline" size={50} color={colors.warning} />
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
            <Ionicons name="shirt-outline" size={56} color={colors.textSecondary} />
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
            activeOpacity={0.8}
          >
            <Ionicons
              name="add-outline"
              size={20}
              color="#FFFFFF"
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
          <Ionicons name="shirt-outline" size={56} color={colors.textSecondary} />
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
          activeOpacity={0.8}
        >
          <Ionicons
            name="add-outline"
            size={20}
            color="#FFFFFF"
            style={isRTL ? styles.buttonIconRTL : styles.buttonIconLTR}
          />
          <Text style={styles.emptyButtonText}>{t.closet.emptyAddBtn}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {/* Top Header */}
        <View style={[styles.header, { flexDirection }]}>
          <View>
            <Text style={[styles.headerTitle, { textAlign }]}>{t.closet.title}</Text>
            <Text style={[styles.headerSubtitle, { textAlign }]}>
              {items.length} {t.closet.itemsCount}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.headerAddButton}
            onPress={() => router.push('/add-item')}
            activeOpacity={0.8}
            accessibilityLabel={t.addItem.title}
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Status Segmented Control Tabs */}
        <View style={styles.statusSegmentWrapper}>
          <View style={[styles.statusSegmentContainer, { flexDirection }]}>
            <TouchableOpacity
              style={[
                styles.statusSegmentTab,
                selectedStatusTab === 'all' && styles.statusSegmentTabActive,
              ]}
              onPress={() => {
                triggerHaptic();
                setSelectedStatusTab('all');
              }}
              activeOpacity={0.7}
            >
              <Ionicons
                name="grid-outline"
                size={13}
                color={selectedStatusTab === 'all' ? colors.primary : colors.textSecondary}
                style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
              />
              <Text
                style={[
                  styles.statusSegmentText,
                  selectedStatusTab === 'all' && styles.statusSegmentTextActive,
                ]}
                numberOfLines={1}
              >
                {t.closet.statusAll} ({totalCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.statusSegmentTab,
                selectedStatusTab === 'in_wardrobe' && styles.statusSegmentTabActive,
              ]}
              onPress={() => {
                triggerHaptic();
                setSelectedStatusTab('in_wardrobe');
              }}
              activeOpacity={0.7}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={13}
                color={selectedStatusTab === 'in_wardrobe' ? colors.success : colors.textSecondary}
                style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
              />
              <Text
                style={[
                  styles.statusSegmentText,
                  selectedStatusTab === 'in_wardrobe' && styles.statusSegmentTextActive,
                ]}
                numberOfLines={1}
              >
                {t.closet.statusInCloset} ({wardrobeCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.statusSegmentTab,
                selectedStatusTab === 'in_laundry' && styles.statusSegmentTabActiveLaundry,
              ]}
              onPress={() => {
                triggerHaptic();
                setSelectedStatusTab('in_laundry');
              }}
              activeOpacity={0.7}
            >
              <Ionicons
                name="water-outline"
                size={13}
                color={selectedStatusTab === 'in_laundry' ? colors.warning : colors.textSecondary}
                style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }}
              />
              <Text
                style={[
                  styles.statusSegmentText,
                  selectedStatusTab === 'in_laundry' && styles.statusSegmentTextActiveLaundry,
                ]}
                numberOfLines={1}
              >
                {t.closet.statusLaundry} ({laundryCount})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Category Horizontal Filter Bar */}
        <View style={styles.filterSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.filterScrollContent, { flexDirection }]}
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
                  activeOpacity={0.7}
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
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>{t.common.loading}</Text>
          </View>
        ) : (
          <FlatList
            data={filteredItems}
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
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
          />
        )}

        {/* Item Detail Modal with Manual Override & Details */}
        <ItemDetailModal
          visible={!!selectedDetailItem}
          item={selectedDetailItem}
          onClose={() => setSelectedDetailItem(null)}
          onStatusUpdated={handleDetailStatusUpdated}
          onItemDeleted={handleDetailItemDeleted}
          onLogWear={handleLogItemWear}
          isLoggedWear={selectedDetailItem ? loggedWearIds.has(selectedDetailItem.id) : false}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 2,
  },
  headerAddButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  statusSegmentWrapper: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  statusSegmentContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.04)',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  statusSegmentTab: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    flexDirection: 'row',
  },
  statusSegmentTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  statusSegmentTabActiveLaundry: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  statusSegmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  statusSegmentTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  statusSegmentTextActiveLaundry: {
    color: colors.warning,
    fontWeight: '700',
  },
  filterSection: {
    marginBottom: 12,
  },
  filterScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  filterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterPillInactive: {
    backgroundColor: colors.card,
    borderColor: colors.border,
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  filterPillTextInactive: {
    color: colors.textSecondary,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    flexGrow: 1,
  },
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  card: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardLaundry: {
    borderColor: 'rgba(245, 158, 11, 0.3)',
    backgroundColor: '#FAFAFA',
  },
  imageWrapper: {
    height: 140,
    backgroundColor: '#F8FAFC',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrapperLaundry: {
    backgroundColor: '#F1F5F9',
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  itemImageLaundry: {
    opacity: 0.55,
  },
  laundryOverlayBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: colors.warning,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
    zIndex: 2,
  },
  laundryOverlayBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  colorDot: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 1,
  },
  deleteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
    zIndex: 2,
  },
  cardContent: {
    padding: 10,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  itemNameLaundry: {
    color: '#64748B',
  },
  badgeRow: {
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 8,
  },
  categoryBadge: {
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryBadgeLaundry: {
    backgroundColor: 'rgba(100, 116, 139, 0.08)',
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  categoryBadgeTextLaundry: {
    color: '#64748B',
  },
  cardActionsRow: {
    gap: 4,
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 2,
  },
  statusToggle: {
    flex: 1,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 0,
    paddingHorizontal: 3,
    borderRadius: 8,
  },
  statusInCloset: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  statusLaundry: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  statusIconLTR: {
    marginRight: 2,
  },
  statusIconRTL: {
    marginLeft: 2,
  },
  statusToggleText: {
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusTextInCloset: {
    color: colors.success,
  },
  statusTextLaundry: {
    color: colors.warning,
  },
  wearTodayButton: {
    flex: 1,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 0,
    paddingHorizontal: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(124, 62, 237, 0.3)',
    backgroundColor: 'rgba(124, 62, 237, 0.05)',
  },
  wearTodayButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  wearTodayButtonDisabled: {
    borderColor: 'rgba(100, 116, 139, 0.2)',
    backgroundColor: 'rgba(100, 116, 139, 0.05)',
    opacity: 0.5,
  },
  wearTodayButtonText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },
  wearTodayButtonTextActive: {
    color: '#FFFFFF',
  },
  wearTodayButtonTextDisabled: {
    color: '#94A3B8',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(100, 116, 139, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 24,
    lineHeight: 18,
  },
  emptyButton: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  emptyButtonText: {
    color: '#FFFFFF',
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
    fontSize: 12,
    color: colors.danger,
    fontWeight: '500',
  },
  retryButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: colors.danger,
    borderRadius: 6,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
});
