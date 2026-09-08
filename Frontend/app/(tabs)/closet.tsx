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
  updateClothingItem,
  deleteClothingItem,
} from '@/services/clothesApi';
import { logSingleItemWear } from '@/services/personalizationApi';
import { useLanguage } from '@/context/LanguageContext';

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

export default function ClosetScreen() {
  const router = useRouter();
  const { t, isRTL, textAlign, flexDirection } = useLanguage();

  const [items, setItems] = useState<ClothingItem[]>([]);
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<CategoryKey>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());
  const [loggedWearIds, setLoggedWearIds] = useState<Set<string>>(new Set());
  const [loggingWearId, setLoggingWearId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.common.error;
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [t.common.error]);

  useFocusEffect(
    useCallback(() => {
      loadItems();
    }, [loadItems])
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

  // Compute filtered items instantly in-memory
  const filteredItems = items.filter((item) => {
    if (selectedCategoryKey === 'all') return true;
    return normalizeCategory(item.category) === selectedCategoryKey;
  });

  /**
   * Toggle between 'In Closet' and 'Laundry' status
   */
  const handleToggleClosetStatus = async (item: ClothingItem) => {
    if (updatingIds.has(item.id)) return;

    const previousStatus = item.is_in_closet;
    const newStatus = !previousStatus;

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);

    // Optimistic UI update
    setItems((prevItems) =>
      prevItems.map((it) =>
        it.id === item.id ? { ...it, is_in_closet: newStatus } : it
      )
    );

    setUpdatingIds((prev) => new Set(prev).add(item.id));

    try {
      await updateClothingItem(item.id, { is_in_closet: newStatus });
    } catch {
      // Revert on error
      setItems((prevItems) =>
        prevItems.map((it) =>
          it.id === item.id ? { ...it, is_in_closet: previousStatus } : it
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

    return (
      <View style={styles.card}>
        {/* Image Container */}
        <View style={styles.imageWrapper}>
          <Image
            source={{ uri: item.image_url }}
            style={styles.itemImage}
            contentFit="contain"
            transition={200}
          />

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
          <Text style={[styles.itemName, { textAlign }]} numberOfLines={1} ellipsizeMode="tail">
            {item.name}
          </Text>

          <View style={[styles.badgeRow, { flexDirection }]}>
            {/* Category Tag */}
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>{displayCategory}</Text>
            </View>
          </View>

          <View style={[styles.cardActionsRow, { flexDirection }]}>
            {/* Status Toggle Pill Button */}
            <TouchableOpacity
              style={[
                styles.statusToggle,
                { flexDirection },
                item.is_in_closet ? styles.statusInCloset : styles.statusLaundry,
                isUpdating && { opacity: 0.8 },
              ]}
              onPress={() => handleToggleClosetStatus(item)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={item.is_in_closet ? 'checkmark-circle' : 'refresh-circle'}
                size={13}
                color={item.is_in_closet ? colors.success : colors.warning}
                style={isRTL ? styles.statusIconRTL : styles.statusIconLTR}
              />
              <Text
                style={[
                  styles.statusToggleText,
                  item.is_in_closet
                    ? styles.statusTextInCloset
                    : styles.statusTextLaundry,
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {item.is_in_closet ? t.closet.itemCard.inClosetBadge : t.closet.itemCard.laundryBadge}
              </Text>
            </TouchableOpacity>

            {/* Log Wear Today Button */}
            <TouchableOpacity
              style={[
                styles.wearTodayButton,
                { flexDirection },
                loggedWearIds.has(item.id) && styles.wearTodayButtonActive,
              ]}
              onPress={() => handleLogItemWear(item)}
              disabled={loggedWearIds.has(item.id) || loggingWearId === item.id}
              activeOpacity={0.75}
            >
              {loggingWearId === item.id ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name={loggedWearIds.has(item.id) ? 'checkmark-circle' : 'shirt'}
                    size={11}
                    color={loggedWearIds.has(item.id) ? '#FFFFFF' : colors.primary}
                    style={isRTL ? { marginLeft: 3 } : { marginRight: 3 }}
                  />
                  <Text
                    style={[
                      styles.wearTodayButtonText,
                      loggedWearIds.has(item.id) && styles.wearTodayButtonTextActive,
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
      </View>
    );
  };

  /**
   * Render Empty State
   */
  const renderEmptyState = () => {
    if (isLoading) return null;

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
    paddingBottom: 16,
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
  filterSection: {
    marginBottom: 12,
  },
  filterScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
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
    fontSize: 13,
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
  imageWrapper: {
    height: 140,
    backgroundColor: '#F8FAFC',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  colorDot: {
    position: 'absolute',
    top: 8,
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
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  seasonBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  seasonBadgeText: {
    fontSize: 10,
    fontWeight: '600',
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
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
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
  wearTodayButtonText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },
  wearTodayButtonTextActive: {
    color: '#FFFFFF',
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
