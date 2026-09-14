import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import { useLanguage } from '@/context/LanguageContext';
import { SmartShoppingCard } from '@/components/gap-analysis/SmartShoppingCard';
import { SmartShoppingSkeleton } from '@/components/gap-analysis/SmartShoppingSkeleton';
import { OutfitPreviewModal } from '@/components/gap-analysis/OutfitPreviewModal';
import { OrphanSelectorCarousel } from '@/components/gap-analysis/OrphanSelectorCarousel';
import { useGapAnalysis } from '@/hooks/useGapAnalysis';
import { RecommendedAdditionOut, Language, formatItemName } from '@/services/gapAnalysisApi';

const CATEGORY_TABS: Record<Language, Array<{ id: string; label: string; value: string | undefined }>> = {
  en: [
    { id: 'all', label: 'All', value: undefined },
    { id: 'tops', label: 'Tops', value: 'tops' },
    { id: 'bottoms', label: 'Bottoms', value: 'bottoms' },
    { id: 'shoes', label: 'Shoes', value: 'shoes' },
    { id: 'outerwear', label: 'Outerwear', value: 'outerwear' },
  ],
  he: [
    { id: 'all', label: 'הכל', value: undefined },
    { id: 'tops', label: 'חולצות', value: 'tops' },
    { id: 'bottoms', label: 'מכנסיים', value: 'bottoms' },
    { id: 'shoes', label: 'נעליים', value: 'shoes' },
    { id: 'outerwear', label: 'עליוניות', value: 'outerwear' },
  ],
};

const SORT_OPTIONS: Record<Language, Array<{ id: 'gap_score' | 'delta_cliques' | 'rescued_orphans'; label: string; icon: keyof typeof Ionicons.glyphMap }>> = {
  en: [
    { id: 'gap_score', label: 'Max Match', icon: 'sparkles-outline' },
    { id: 'delta_cliques', label: 'New Outfits', icon: 'trending-up-outline' },
    { id: 'rescued_orphans', label: 'Rescues', icon: 'heart-outline' },
  ],
  he: [
    { id: 'gap_score', label: 'התאמה', icon: 'sparkles-outline' },
    { id: 'delta_cliques', label: 'לוקים', icon: 'trending-up-outline' },
    { id: 'rescued_orphans', label: 'הצלה', icon: 'heart-outline' },
  ],
};

export default function AnalyticsScreen() {
  const { lang, isHe } = useLanguage();

  const {
    data,
    loading,
    refreshing,
    error,
    params,
    updateCategoryFilter,
    updateOrphanFilter,
    updateSorting,
    onRefresh,
  } = useGapAnalysis({ sort_by: 'gap_score', page_size: 10 });

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activePreviewItem, setActivePreviewItem] = useState<RecommendedAdditionOut | null>(null);

  const categoryScrollRef = useRef<ScrollView>(null);
  const categoryInitialScrollDone = useRef<boolean>(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  // Trigger smooth fade transition whenever filters or data change
  useEffect(() => {
    fadeAnim.setValue(0.35);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [params.target_category, params.target_orphan_id, params.sort_by, data?.recommendations, fadeAnim]);

  useEffect(() => {
    categoryInitialScrollDone.current = false;
    const timer = setTimeout(() => {
      if (isHe) {
        categoryScrollRef.current?.scrollToEnd({ animated: false });
      } else {
        categoryScrollRef.current?.scrollTo({ x: 0, animated: false });
      }
      categoryInitialScrollDone.current = true;
    }, 50);
    return () => clearTimeout(timer);
  }, [lang, isHe]);

  const handleCategoryContentSizeChange = () => {
    if (!categoryInitialScrollDone.current) {
      if (isHe) {
        categoryScrollRef.current?.scrollToEnd({ animated: false });
      } else {
        categoryScrollRef.current?.scrollTo({ x: 0, animated: false });
      }
      categoryInitialScrollDone.current = true;
    }
  };

  const handleCategoryPress = (tab: { id: string; value: string | undefined }) => {
    Haptics.selectionAsync();
    setSelectedCategory(tab.id);
    updateCategoryFilter(tab.value);
  };

  const handleSortPress = (sortId: 'gap_score' | 'delta_cliques' | 'rescued_orphans') => {
    Haptics.selectionAsync();
    updateSorting(sortId);
  };

  const handleOpenPreview = (item: RecommendedAdditionOut) => {
    setActivePreviewItem(item);
  };

  const handleClosePreview = () => {
    setActivePreviewItem(null);
  };

  const selectedOrphanItem = data?.orphan_items?.find(
    (o) => o.item_id === params.target_orphan_id
  );

  const categoryTabs = CATEGORY_TABS[lang];
  const sortOptions = SORT_OPTIONS[lang];

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        {/* Main Clean Header */}
        <View style={styles.header}>
          <View style={[styles.headerTextContainer, isHe ? styles.alignRight : styles.alignLeft]}>
            <Text style={styles.headerTitle}>
              {isHe ? 'המלצות קנייה' : 'Smart Shopping'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {isHe
                ? 'פריטים משלימים לפתיחת לוקים חדשים'
                : 'Curated additions to unlock maximum new outfits'}
            </Text>
          </View>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          {/* Section 1: Wardrobe Gaps & Orphan Carousel */}
          {data?.orphan_items && data.orphan_items.length > 0 && (
            <OrphanSelectorCarousel
              orphans={data.orphan_items}
              selectedOrphanId={params.target_orphan_id}
              onSelectOrphan={updateOrphanFilter}
              lang={lang}
            />
          )}

          {/* Combined Filter Controls Bar */}
          <View style={styles.filtersSection}>
            {/* Category Filter Tabs */}
            <ScrollView
              ref={categoryScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              onContentSizeChange={handleCategoryContentSizeChange}
              contentContainerStyle={[styles.categoryScroll, isHe && styles.rowReverse]}
            >
              {categoryTabs.map((tab) => {
                const isSelected = selectedCategory === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.categoryTab, isSelected && styles.categoryTabActive]}
                    onPress={() => handleCategoryPress(tab)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.categoryTabText, isSelected && styles.categoryTabTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Sort Bar */}
            <View style={[styles.sortContainer, isHe && styles.rowReverse]}>
              <Text style={styles.sortLabel}>{isHe ? 'מיון:' : 'Sort:'}</Text>
              <View style={[styles.sortOptionsRow, isHe && styles.rowReverse]}>
                {sortOptions.map((opt) => {
                  const isActive = (params.sort_by || 'gap_score') === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[styles.sortChip, isActive && styles.sortChipActive, isHe && styles.rowReverse]}
                      onPress={() => handleSortPress(opt.id)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={12}
                        color={isActive ? '#FFF' : colors.textSecondary}
                        style={isHe ? { marginLeft: 3 } : { marginRight: 3 }}
                      />
                      <Text style={[styles.sortChipText, isActive && styles.sortChipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Luxury Skeleton Loading State */}
          {loading && !refreshing ? (
            <SmartShoppingSkeleton lang={lang} />
          ) : null}

          {/* Error Message */}
          {error && !loading ? (
            <View style={styles.errorCard}>
              <Ionicons name="alert-circle-outline" size={24} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={() => onRefresh()}>
                <Text style={styles.retryText}>{isHe ? 'נסה שוב' : 'Retry'}</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Recommendations Feed with Smooth Fade Transition */}
          {!loading && data && data.recommendations.length > 0 ? (
            <Animated.View style={[styles.feedContainer, { opacity: fadeAnim }]}>
              {selectedOrphanItem ? (
                <View style={[styles.targetedBanner, isHe && styles.rowReverse]}>
                  <Text style={[styles.targetedBannerText, isHe ? styles.textRight : styles.textLeft]} numberOfLines={1}>
                    {isHe
                      ? `השלמות עבור: ${selectedOrphanItem.name}`
                      : `Complements for: ${formatItemName(selectedOrphanItem.name, 'en', selectedOrphanItem.category)}`}
                  </Text>
                  <TouchableOpacity
                    style={styles.clearTargetedButton}
                    onPress={() => updateOrphanFilter(undefined)}
                  >
                    <Ionicons name="close-circle" size={16} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={[styles.feedHeaderRow, isHe && styles.rowReverse]}>
                  <Text style={styles.feedTitle}>
                    {isHe ? 'הצעות מובילות' : 'Top Recommendations'}
                  </Text>
                  <Text style={styles.feedCountText}>({data.recommendations.length})</Text>
                </View>
              )}

              {data.recommendations.map((item) => (
                <SmartShoppingCard
                  key={item.candidate_id}
                  item={item}
                  onPressPreview={handleOpenPreview}
                  lang={lang}
                />
              ))}
            </Animated.View>
          ) : null}

          {/* Empty State */}
          {!loading && data && data.recommendations.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="checkmark-done" size={40} color={colors.success} />
              </View>
              <Text style={styles.emptyTitle}>
                {isHe ? 'המלתחה שלך מחוברת מעולה!' : 'Your wardrobe is well-connected!'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {isHe
                  ? 'לא נמצאו צווארי בקבוק בקטגוריה זו.'
                  : 'No missing gaps found for this category.'}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Before & After Preview Modal */}
        <OutfitPreviewModal
          visible={Boolean(activePreviewItem)}
          item={activePreviewItem}
          onClose={handleClosePreview}
          lang={lang}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headerTextContainer: {
    flex: 1,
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
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  headerTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1610',
  },
  headerSubtitle: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 14,
    color: '#786F66',
    marginTop: 3,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  filtersSection: {
    backgroundColor: '#FAF6EE',
    paddingVertical: 8,
    marginTop: 6,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderColor: '#EDE6DA',
  },
  categoryScroll: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 7,
  },
  categoryTab: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  categoryTabActive: {
    backgroundColor: '#9E5A38',
    borderColor: '#9E5A38',
  },
  categoryTabText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13,
    fontWeight: '600',
    color: '#786F66',
  },
  categoryTabTextActive: {
    color: '#FAF6EE',
    fontWeight: '700',
  },
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 8,
  },
  sortLabel: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13,
    fontWeight: '700',
    color: '#786F66',
  },
  sortOptionsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 4.5,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  sortChipActive: {
    backgroundColor: '#9E5A38',
    borderColor: '#9E5A38',
  },
  sortChipText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    color: '#786F66',
  },
  sortChipTextActive: {
    color: '#FAF6EE',
    fontWeight: '700',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 14,
    color: '#786F66',
    marginTop: 10,
    fontWeight: '500',
  },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13,
    color: colors.danger,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 12,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: colors.danger,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  feedContainer: {
    marginTop: 2,
  },
  feedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 10,
    marginTop: 4,
    gap: 6,
  },
  feedTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 18.5,
    fontWeight: '800',
    color: '#1E1610',
  },
  feedCountText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 14,
    color: '#786F66',
    fontWeight: '600',
  },
  targetedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FBF2E9',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  targetedBannerText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 14,
    fontWeight: '700',
    color: '#9E5A38',
    flex: 1,
  },
  clearTargetedButton: {
    padding: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 50,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.successLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
