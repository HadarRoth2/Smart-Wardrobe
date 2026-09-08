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
import { RecommendedAdditionOut, Language } from '@/services/gapAnalysisApi';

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

const SORT_OPTIONS: Record<Language, Array<{ id: 'gap_score' | 'delta_cliques' | 'rescued_orphans'; label: string; icon: any }>> = {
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
  const [lang, setLang] = useState<Language>('en');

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

  const isHe = lang === 'he';

  const toggleLanguage = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLang((prev) => (prev === 'en' ? 'he' : 'en'));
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
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Main Clean Header with Language Switcher */}
        <View style={[styles.header, isHe && styles.rowReverse]}>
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

          {/* Language Switcher Toggle Button */}
          <TouchableOpacity
            style={[styles.langButton, isHe && styles.rowReverse]}
            onPress={toggleLanguage}
            activeOpacity={0.7}
          >
            <Ionicons name="globe-outline" size={15} color={colors.primary} />
            <Text style={[styles.langButtonText, isHe ? { marginRight: 4 } : { marginLeft: 4 }]}>
              {isHe ? 'English' : 'עברית'}
            </Text>
          </TouchableOpacity>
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
              horizontal
              showsHorizontalScrollIndicator={false}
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

          {/* Loading Indicator */}
          {loading && !refreshing ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>
                {isHe ? 'מחשב המלצות אופטימליות...' : 'Analyzing closet and finding best matches...'}
              </Text>
            </View>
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

          {/* Recommendations Feed */}
          {!loading && data && data.recommendations.length > 0 ? (
            <View style={styles.feedContainer}>
              {selectedOrphanItem ? (
                <View style={[styles.targetedBanner, isHe && styles.rowReverse]}>
                  <Text style={[styles.targetedBannerText, isHe ? styles.textRight : styles.textLeft]} numberOfLines={1}>
                    {isHe
                      ? `השלמות עבור: ${selectedOrphanItem.name}`
                      : `Complements for: ${selectedOrphanItem.name}`}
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
            </View>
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
    backgroundColor: '#F9FAFB',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 6,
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
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    marginLeft: 12,
  },
  langButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  filtersSection: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 6,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderColor: '#F3F4F6',
  },
  categoryScroll: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 6,
  },
  categoryTab: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
  },
  categoryTabActive: {
    backgroundColor: colors.primary,
  },
  categoryTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  categoryTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 16,
    paddingTop: 6,
    gap: 8,
  },
  sortLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  sortOptionsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sortChipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  sortChipText: {
    fontSize: 10,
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
    fontSize: 13,
    color: colors.textSecondary,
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
    marginBottom: 8,
    gap: 6,
  },
  feedTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  feedCountText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  targetedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EEF2FF',
    marginHorizontal: 16,
    marginBottom: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  targetedBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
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
