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

const CATEGORIES = [
  'All',
  'Tops',
  'Bottoms',
  'Dresses',
  'Outerwear',
  'Shoes',
  'Accessories',
];

export default function ClosetScreen() {
  const router = useRouter();

  const [items, setItems] = useState<ClothingItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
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
   * Load all items from the backend database (no filters on API side to enable local, instant filters)
   */
  const loadItems = useCallback(async (isPullToRefresh = false) => {
    if (isPullToRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage(null);

    try {
      // Fetch all items at once to perform super fast client-side filtering
      const data = await fetchClothingItems(undefined);
      setItems(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load clothing items';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Reload closet items automatically whenever the user navigates/switches back to this tab
  useFocusEffect(
    useCallback(() => {
      loadItems();
    }, [loadItems])
  );

  // Compute filtered items instantly in-memory (0ms) and case-insensitive to match AI lower-cased tags
  const filteredItems = items.filter((item) => {
    if (selectedCategory === 'All') return true;
    return item.category?.toLowerCase() === selectedCategory.toLowerCase();
  });


  /**
   * Toggle between 'In Closet' and 'Laundry' status (Instant 0ms Optimistic UI)
   */
  const handleToggleClosetStatus = async (item: ClothingItem) => {
    // Avoid double-tap while request is inflight
    if (updatingIds.has(item.id)) return;

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);

    const newStatus = !item.is_in_closet;
    const itemId = item.id;

    // 1. Instant 0ms optimistic update
    setItems((prevItems) =>
      prevItems.map((it) => (it.id === itemId ? { ...it, is_in_closet: newStatus } : it))
    );
    setUpdatingIds((prev) => new Set(prev).add(itemId));

    try {
      const updated = await updateClothingItem(itemId, { is_in_closet: newStatus });
      setItems((prevItems) =>
        prevItems.map((it) => (it.id === itemId ? { ...it, ...updated } : it))
      );
    } catch (err) {
      // Rollback on error
      setItems((prevItems) =>
        prevItems.map((it) => (it.id === itemId ? { ...it, is_in_closet: !newStatus } : it))
      );
      const msg = err instanceof Error ? err.message : 'Failed to update status';
      if (Platform.OS === 'web') {
        window.alert(`Error: ${msg}`);
      } else {
        Alert.alert('Update Failed', msg);
      }
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  };

  /**
   * Confirm and delete item
   */
  const handleDeleteItem = (item: ClothingItem) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);

    const performDelete = async () => {
      // Optimistic delete
      const previousItems = [...items];
      setItems((prev) => prev.filter((it) => it.id !== item.id));

      try {
        await deleteClothingItem(item.id);
      } catch (err) {
        // Rollback
        setItems(previousItems);
        const msg = err instanceof Error ? err.message : 'Failed to delete item';
        if (Platform.OS === 'web') {
          window.alert(`Error: ${msg}`);
        } else {
          Alert.alert('Delete Failed', msg);
        }
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Are you sure you want to delete "${item.name}" from your wardrobe?`)) {
        performDelete();
      }
    } else {
      Alert.alert(
        'Delete Item',
        `Are you sure you want to delete "${item.name}" from your wardrobe?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: performDelete,
          },
        ]
      );
    }
  };

  /**
   * Log wear event for single garment
   */
  const handleLogItemWear = async (item: ClothingItem) => {
    if (loggingWearId === item.id || loggedWearIds.has(item.id)) return;
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setLoggingWearId(item.id);
    try {
      await logSingleItemWear(item.id);
      setLoggedWearIds((prev) => new Set(prev).add(item.id));
      triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
      if (Platform.OS === 'web') {
        window.alert(`"${item.name}" נרשם כנלבש היום ✓`);
      } else {
        Alert.alert('נלבש היום ✓', `"${item.name}" נרשם בלוג הלבישות היומי שלך בהצלחה.`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'רישום הלבישה נכשל';
      if (Platform.OS === 'web') {
        window.alert(`שגיאה: ${msg}`);
      } else {
        Alert.alert('שגיאה ברישום', msg);
      }
    } finally {
      setLoggingWearId(null);
    }
  };

  /**
   * Render single clothing item card
   */
  const renderClothingCard = ({ item }: { item: ClothingItem }) => {
    const isUpdating = updatingIds.has(item.id);

    return (
      <View style={styles.card}>
        {/* Image Container with cutout preview */}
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
          <Text style={styles.itemName} numberOfLines={1} ellipsizeMode="tail">
            {item.name}
          </Text>

          <View style={styles.badgeRow}>
            {/* Category Tag */}
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>{item.category}</Text>
            </View>

            {/* Season Tag */}
            {item.season ? (
              <View style={styles.seasonBadge}>
                <Text style={styles.seasonBadgeText}>{item.season}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.cardActionsRow}>
            {/* Status Toggle Pill Button */}
            <TouchableOpacity
              style={[
                styles.statusToggle,
                item.is_in_closet ? styles.statusInCloset : styles.statusLaundry,
                isUpdating && { opacity: 0.8 },
              ]}
              onPress={() => handleToggleClosetStatus(item)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={item.is_in_closet ? 'checkmark-circle' : 'refresh-circle'}
                size={14}
                color={item.is_in_closet ? colors.success : colors.warning}
                style={styles.statusIcon}
              />
              <Text
                style={[
                  styles.statusToggleText,
                  item.is_in_closet
                    ? styles.statusTextInCloset
                    : styles.statusTextLaundry,
                ]}
              >
                {item.is_in_closet ? 'בארון' : 'בכביסה'}
              </Text>
            </TouchableOpacity>

            {/* Log Wear Today Button */}
            <TouchableOpacity
              style={[
                styles.wearTodayButton,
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
                    size={12}
                    color={loggedWearIds.has(item.id) ? '#FFFFFF' : colors.primary}
                  />
                  <Text
                    style={[
                      styles.wearTodayButtonText,
                      loggedWearIds.has(item.id) && styles.wearTodayButtonTextActive,
                    ]}
                  >
                    {loggedWearIds.has(item.id) ? 'נלבש' : 'לבשתי'}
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

    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}>
          <Ionicons name="shirt-outline" size={56} color={colors.textSecondary} />
        </View>
        <Text style={styles.emptyTitle}>
          {selectedCategory === 'All'
            ? 'Your Closet is Empty'
            : `No ${selectedCategory} Found`}
        </Text>
        <Text style={styles.emptySubtitle}>
          {selectedCategory === 'All'
            ? 'Start digitizing your wardrobe by adding your first clothing item.'
            : `You haven't added any items under "${selectedCategory}" yet.`}
        </Text>
        <TouchableOpacity
          style={styles.emptyButton}
          onPress={() => router.push('/add-item')}
          activeOpacity={0.8}
        >
          <Ionicons name="add-outline" size={20} color="#FFFFFF" style={styles.buttonIcon} />
          <Text style={styles.emptyButtonText}>Add New Item</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {/* Top Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>My Closet</Text>
            <Text style={styles.headerSubtitle}>
              {items.length} {items.length === 1 ? 'item' : 'items'} in wardrobe
            </Text>
          </View>
          <TouchableOpacity
            style={styles.headerAddButton}
            onPress={() => router.push('/add-item')}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Category Horizontal Filter Bar */}
        <View style={styles.filterSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScrollContent}
          >
            {CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <TouchableOpacity
                  key={category}
                  style={[
                    styles.filterPill,
                    isSelected ? styles.filterPillActive : styles.filterPillInactive,
                  ]}
                  onPress={() => {
                    triggerHaptic();
                    setSelectedCategory(category);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      isSelected ? styles.filterPillTextActive : styles.filterPillTextInactive,
                    ]}
                  >
                    {category}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Error Banner */}
        {errorMessage && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
            <Text style={styles.errorText} numberOfLines={2}>
              {errorMessage}
            </Text>
            <TouchableOpacity onPress={() => loadItems()} style={styles.retryButton}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Loading Spinner or Grid Content */}
        {isLoading && items.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading your wardrobe...</Text>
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
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => loadItems(true)}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
            ListEmptyComponent={renderEmptyState}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 2,
  },
  headerAddButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  filterSection: {
    marginVertical: 10,
  },
  filterScrollContent: {
    paddingHorizontal: 20,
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
    fontSize: 14,
    fontWeight: '600',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  filterPillTextInactive: {
    color: colors.textSecondary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.dangerLight,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: 10,
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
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
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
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
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  imageWrapper: {
    width: '100%',
    height: 160,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  itemImage: {
    width: '90%',
    height: '90%',
  },
  colorDot: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  deleteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  cardContent: {
    padding: 12,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  seasonBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#F3F4F6',
  },
  seasonBadgeText: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusToggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusInCloset: {
    backgroundColor: colors.successLight,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  statusLaundry: {
    backgroundColor: colors.warningLight,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  statusIcon: {
    marginRight: 4,
  },
  statusToggleText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusTextInCloset: {
    color: colors.success,
  },
  statusTextLaundry: {
    color: colors.warning,
  },
  wearTodayButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(124, 62, 237, 0.3)',
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    gap: 3,
  },
  wearTodayButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  wearTodayButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  wearTodayButtonTextActive: {
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 64,
  },
  emptyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  buttonIcon: {
    marginRight: 6,
  },
});
