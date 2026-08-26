import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  I18nManager,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
import {
  generateRecommendations,
  OutfitRecommendation,
} from '@/services/recommendationApi';
import { OutfitCollageCanvas } from '@/components/outfits/OutfitCollageCanvas';
import { StylistRationaleCard } from '@/components/outfits/StylistRationaleCard';
import { OutfitActionToolbar } from '@/components/outfits/OutfitActionToolbar';

export default function OutfitsScreen() {
  const [promptText, setPromptText] = useState('');
  const [activePrompt, setActivePrompt] = useState<string | undefined>(undefined);
  const [requireOuterwear, setRequireOuterwear] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [outfits, setOutfits] = useState<OutfitRecommendation[]>([]);
  const [activeOutfitIndex, setActiveOutfitIndex] = useState(0);

  const [favorites, setFavorites] = useState<Set<number>>(new Set());
  const [wearingTodayIndex, setWearingTodayIndex] = useState<number | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);

  // Fetch recommendations from API
  const loadRecommendations = useCallback(
    async (promptQuery?: string, forceOuterwear?: boolean) => {
      try {
        setLoading(true);
        setErrorMessage(null);
        const data = await generateRecommendations({
          prompt: promptQuery,
          require_outerwear: forceOuterwear ?? requireOuterwear,
          top_k: 4,
        });

        if (data.outfits && data.outfits.length > 0) {
          setOutfits(data.outfits);
          setActiveOutfitIndex(0);
        } else {
          setOutfits([]);
        }
      } catch (err: any) {
        console.warn('loadRecommendations failed:', err);
        setErrorMessage(err.message || 'לא ניתן לטעון המלצות תלבושת כעת.');
        setOutfits([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [requireOuterwear]
  );

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadRecommendations(activePrompt, requireOuterwear);
  };

  const handleSearchSubmit = () => {
    const cleanPrompt = promptText.trim();
    setActivePrompt(cleanPrompt || undefined);
    loadRecommendations(cleanPrompt || undefined, requireOuterwear);
  };

  const handleToggleOuterwear = () => {
    const nextOuterwear = !requireOuterwear;
    setRequireOuterwear(nextOuterwear);
    loadRecommendations(activePrompt, nextOuterwear);
  };

  const handleQuickPromptSelect = (tagPrompt: string) => {
    if (activePrompt === tagPrompt) {
      setActivePrompt(undefined);
      setPromptText('');
      loadRecommendations(undefined, requireOuterwear);
    } else {
      setActivePrompt(tagPrompt);
      setPromptText(tagPrompt);
      loadRecommendations(tagPrompt, requireOuterwear);
    }
  };

  const showToast = (msg: string) => {
    setToastText(msg);
    setTimeout(() => {
      setToastText(null);
    }, 2500);
  };

  const handleToggleFavorite = () => {
    const nextFavs = new Set(favorites);
    if (nextFavs.has(activeOutfitIndex)) {
      nextFavs.delete(activeOutfitIndex);
      showToast('הלוק הוסר מהמועדפים');
    } else {
      nextFavs.add(activeOutfitIndex);
      showToast('הלוק נשמר במועדפים! ❤️');
    }
    setFavorites(nextFavs);
  };

  const handleLogWearingToday = () => {
    if (wearingTodayIndex === activeOutfitIndex) {
      setWearingTodayIndex(null);
      showToast('הסרת את הבחירה להיום');
    } else {
      setWearingTodayIndex(activeOutfitIndex);
      showToast('נרשם: הלוק נבחר להיום! 👕');
    }
  };

  const handleShuffleItemSlot = (category: string, currentItemId: string) => {
    showToast(`מערבב פריט בקטגוריה: ${category}`);
    // Regenerate recommendations with slight context variation
    loadRecommendations(activePrompt, requireOuterwear);
  };

  const currentOutfit = outfits[activeOutfitIndex];

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Header Bar */}
        <View style={styles.headerRow}>
          <View style={styles.titleContainer}>
            <Text style={styles.screenTitle}>המלצות סטיילינג AI</Text>
            <Text style={styles.screenSubtitle}>שילובי לוקים חכמים מהארון שלך</Text>
          </View>
          <View style={styles.aiHeaderBadge}>
            <Ionicons name="sparkles" size={20} color={colors.secondary} />
          </View>
        </View>

        {/* Prompt Search Input Bar */}
        <View style={styles.searchBarContainer}>
          <Ionicons name="search" size={18} color={colors.textSecondary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="איזה לוק תרצי היום? (למשל: יציאה בערב, פגישה)"
            placeholderTextColor={colors.textSecondary}
            value={promptText}
            onChangeText={setPromptText}
            onSubmitEditing={handleSearchSubmit}
            returnKeyType="search"
          />
          {promptText ? (
            <TouchableOpacity
              onPress={() => {
                setPromptText('');
                setActivePrompt(undefined);
                loadRecommendations(undefined, requireOuterwear);
              }}
            >
              <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Filter Pills Row */}
        <View style={styles.filterPillsRow}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsScroll}>
            {/* Outerwear Filter Toggle Pill */}
            <TouchableOpacity
              style={[styles.pillButton, requireOuterwear && styles.activePillButton]}
              onPress={handleToggleOuterwear}
              activeOpacity={0.7}
            >
              <Ionicons
                name={requireOuterwear ? 'checkbox' : 'square-outline'}
                size={16}
                color={requireOuterwear ? '#FFFFFF' : colors.textSecondary}
              />
              <Text style={[styles.pillText, requireOuterwear && styles.activePillText]}>
                כלול מעיל / עליונית
              </Text>
            </TouchableOpacity>

            {/* Preset Prompt Shortcuts */}
            {['יומיומי', 'אירוע חגיגי', 'פגישת עסקים', 'קליל לקיץ'].map((shortcut) => {
              const isActive = activePrompt === shortcut;
              return (
                <TouchableOpacity
                  key={shortcut}
                  style={[styles.pillButton, isActive && styles.activePillButton]}
                  onPress={() => handleQuickPromptSelect(shortcut)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.pillText, isActive && styles.activePillText]}>
                    {shortcut}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Main Content Scroll View */}
        <ScrollView
          style={styles.mainScrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.secondary]} />}
        >
          {loading ? (
            /* Loading Shimmer / Skeleton State */
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.secondary} />
              <Text style={styles.loadingText}>בונה לוקים מותאמים אישית...</Text>
            </View>
          ) : errorMessage || outfits.length === 0 ? (
            /* Empty State */
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="shirt-outline" size={48} color={colors.secondary} />
              </View>
              <Text style={styles.emptyTitle}>אין מספיק פריטים בארון</Text>
              <Text style={styles.emptySubtitle}>
                {errorMessage || 'כדי לחשב המלצות לוקים, יש לוודא שיש לפחות 2 פריטים זמינים בארון.'}
              </Text>
              <TouchableOpacity
                style={styles.reloadButton}
                onPress={() => loadRecommendations(activePrompt, requireOuterwear)}
                activeOpacity={0.8}
              >
                <Ionicons name="refresh" size={16} color="#FFFFFF" />
                <Text style={styles.reloadButtonText}>נסה שוב</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Outfit Recommendation Cards & Carousel */
            <View>
              {/* Pagination Dots Header */}
              {outfits.length > 1 ? (
                <View style={styles.paginationRow}>
                  {outfits.map((_, idx) => (
                    <TouchableOpacity
                      key={idx}
                      onPress={() => setActiveOutfitIndex(idx)}
                      style={[styles.dot, idx === activeOutfitIndex && styles.activeDot]}
                    />
                  ))}
                </View>
              ) : null}

              {/* 1. Rationale Card */}
              <StylistRationaleCard
                rationale={currentOutfit?.rationale}
                matchScore={currentOutfit?.total_score || 0.85}
              />

              {/* 2. Magazine Collage Canvas */}
              {currentOutfit ? (
                <OutfitCollageCanvas
                  items={currentOutfit.items}
                  templateType={currentOutfit.template_type}
                  onShuffleItem={handleShuffleItemSlot}
                />
              ) : null}

              {/* 3. Action Toolbar */}
              <OutfitActionToolbar
                isFavorite={favorites.has(activeOutfitIndex)}
                isWearingToday={wearingTodayIndex === activeOutfitIndex}
                onShuffleAll={() => loadRecommendations(activePrompt, requireOuterwear)}
                onToggleFavorite={handleToggleFavorite}
                onLogWearingToday={handleLogWearingToday}
              />
            </View>
          )}
        </ScrollView>

        {/* Toast Notification Popup */}
        {toastText ? (
          <View style={styles.toastContainer}>
            <Text style={styles.toastText}>{toastText}</Text>
          </View>
        ) : null}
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
  headerRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  titleContainer: {
    alignItems: 'flex-start',
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'right',
  },
  screenSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: 'right',
  },
  aiHeaderBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(124, 62, 237, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarContainer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    marginHorizontal: 16,
    marginVertical: 10,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginLeft: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  filterPillsRow: {
    marginBottom: 8,
  },
  pillsScroll: {
    paddingHorizontal: 16,
    gap: 8,
    flexDirection: 'row-reverse',
  },
  pillButton: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  activePillButton: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  activePillText: {
    color: '#FFFFFF',
  },
  mainScrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  emptyContainer: {
    paddingVertical: 50,
    paddingHorizontal: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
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
  reloadButton: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  reloadButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginVertical: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  activeDot: {
    width: 24,
    backgroundColor: colors.secondary,
  },
  toastContainer: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(17, 24, 39, 0.92)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
