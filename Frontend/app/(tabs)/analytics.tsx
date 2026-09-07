import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import { useGapAnalysis } from '@/hooks/useGapAnalysis';
import { SmartShoppingCard } from '@/components/gap-analysis/SmartShoppingCard';
import { OutfitPreviewModal } from '@/components/gap-analysis/OutfitPreviewModal';
import { OrphanSelectorCarousel } from '@/components/gap-analysis/OrphanSelectorCarousel';
import { RecommendedAdditionOut } from '@/services/gapAnalysisApi';

const CATEGORY_TABS = [
  { id: 'all', label: 'הכל', value: undefined },
  { id: 'tops', label: 'חולצות וטופים', value: 'tops' },
  { id: 'bottoms', label: 'מכנסיים וחצאיות', value: 'bottoms' },
  { id: 'shoes', label: 'נעליים', value: 'shoes' },
  { id: 'outerwear', label: 'עליוניות ומעילים', value: 'outerwear' },
];

const SORT_OPTIONS: Array<{ id: 'gap_score' | 'delta_cliques' | 'rescued_orphans'; label: string; icon: any }> = [
  { id: 'gap_score', label: 'התאמה מרבית', icon: 'sparkles-outline' },
  { id: 'delta_cliques', label: 'לוקים חדשים', icon: 'trending-up-outline' },
  { id: 'rescued_orphans', label: 'הצלת פריטים', icon: 'heart-outline' },
];

export default function AnalyticsScreen() {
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

  const handleCategoryPress = (tab: typeof CATEGORY_TABS[0]) => {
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

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Main Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>המלצות קנייה חכמות</Text>
          <Text style={styles.headerSubtitle}>
            השלמת פריטים חסרים, שחרור פריטים בודדים ויצירת לוקים חדשים
          </Text>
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
          {/* Section 1: Wardrobe Gaps & Orphan Carousel (Option 1) */}
          {data?.orphan_items && data.orphan_items.length > 0 && (
            <OrphanSelectorCarousel
              orphans={data.orphan_items}
              selectedOrphanId={params.target_orphan_id}
              onSelectOrphan={updateOrphanFilter}
            />
          )}

          {/* Category Filter Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryScroll}
          >
            {CATEGORY_TABS.map((tab) => {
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

          {/* Sort By Filter Bar */}
          <View style={styles.sortContainer}>
            <Text style={styles.sortLabel}>מיין לפי:</Text>
            <View style={styles.sortOptionsRow}>
              {SORT_OPTIONS.map((opt) => {
                const isActive = (params.sort_by || 'gap_score') === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.sortChip, isActive && styles.sortChipActive]}
                    onPress={() => handleSortPress(opt.id)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={13}
                      color={isActive ? '#FFF' : colors.textSecondary}
                      style={{ marginLeft: 4 }}
                    />
                    <Text style={[styles.sortChipText, isActive && styles.sortChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Loading Indicator */}
          {loading && !refreshing ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>מנתח את גרף המלתחה ומחשב המלצות...</Text>
            </View>
          ) : null}

          {/* Error Message */}
          {error && !loading ? (
            <View style={styles.errorCard}>
              <Ionicons name="alert-circle-outline" size={24} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={() => onRefresh()}>
                <Text style={styles.retryText}>נסה שוב</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Recommendations Feed */}
          {!loading && data && data.recommendations.length > 0 ? (
            <View style={styles.feedContainer}>
              <View style={styles.feedHeader}>
                {selectedOrphanItem ? (
                  <View style={styles.targetedHeaderContainer}>
                    <View style={styles.targetedHeaderPill}>
                      <Ionicons name="filter" size={13} color={colors.primary} />
                      <Text style={styles.targetedHeaderText}>
                        5 פריטים משלימים מובילים עבור: {selectedOrphanItem.name}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.clearTargetedButton}
                      onPress={() => updateOrphanFilter(undefined)}
                    >
                      <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
                      <Text style={styles.clearTargetedText}>איפוס סינון</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <>
                    <Text style={styles.feedCountText}>
                      נמצאו {data.total_candidates} פריטים מומלצים
                    </Text>
                    <Text style={styles.feedTitle}>הפריטים בעלי התשואה הגבוהה ביותר</Text>
                  </>
                )}
              </View>

              {data.recommendations.map((item) => (
                <SmartShoppingCard
                  key={item.candidate_id}
                  item={item}
                  onPressPreview={handleOpenPreview}
                />
              ))}
            </View>
          ) : null}

          {/* Empty State */}
          {!loading && data && data.recommendations.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="checkmark-done" size={48} color={colors.success} />
              </View>
              <Text style={styles.emptyTitle}>המלתחה שלך מחוברת מעולה!</Text>
              <Text style={styles.emptySubtitle}>
                לא נמצאו צווארי בקבוק בקטגוריה זו. כל הפריטים שלך משתלבים בלוקים מלאים.
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Before & After Preview Modal */}
        <OutfitPreviewModal
          visible={Boolean(activePreviewItem)}
          item={activePreviewItem}
          onClose={handleClosePreview}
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
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'right',
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'right',
    marginTop: 4,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  categoryScroll: {
    flexDirection: 'row-reverse',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  categoryTab: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryTabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  categoryTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  sortContainer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 8,
  },
  sortLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  sortOptionsRow: {
    flexDirection: 'row-reverse',
    gap: 6,
  },
  sortChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: colors.card,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sortChipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  sortChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  sortChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 12,
    fontWeight: '500',
  },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginTop: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorText: {
    fontSize: 14,
    color: colors.danger,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 14,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: colors.danger,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  retryText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  feedContainer: {
    marginTop: 4,
  },
  feedHeader: {
    paddingHorizontal: 20,
    marginBottom: 12,
    alignItems: 'flex-end',
  },
  targetedHeaderContainer: {
    width: '100%',
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  targetedHeaderPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  targetedHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'right',
  },
  clearTargetedButton: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  clearTargetedText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  feedTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
  },
  feedCountText: {
    fontSize: 12,
    color: colors.secondary,
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'right',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 60,
  },
  emptyIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: colors.successLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});
