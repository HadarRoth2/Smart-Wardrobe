import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Keyboard,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
  Alert,
  RefreshControl,
  Modal,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import { apiClient } from '@/services/apiClient';
import { getCurrentCoordinates, getCityFromCoordinates } from '@/services/locationService';
import {
  generateRecommendations,
  OutfitRecommendation,
  OutfitItem,
  shuffleOutfitSlot,
  toggleFavoriteOutfit,
  getFavoriteOutfits,
} from '@/services/recommendationApi';
import { usePersonalization } from '@/hooks/usePersonalization';
import { OutfitCollageCanvas, getLocalizedCategory } from '@/components/outfits/OutfitCollageCanvas';
import { StylistRationaleCard } from '@/components/outfits/StylistRationaleCard';
import { OutfitActionToolbar } from '@/components/outfits/OutfitActionToolbar';
import { useLanguage } from '@/context/LanguageContext';

interface WeatherData {
  temperature: number;
  apparent_temperature: number;
  precipitation: number;
  weather_code: number;
  is_rainy: boolean;
  outerwear_tier: string;
}

interface StylingContext {
  occasion?: string;
  style_vibe: string[];
  formality_level: number;
  layer_constraints: string;
  preferred_colors: string[];
  avoid_colors: string[];
  extracted_summary_he: string;
  target_time_of_day?: string;
  weather_source_applied: string;
  inferred_temperature_feeling: string;
}

interface ParseContextResponse {
  weather: WeatherData | null;
  styling_context: StylingContext;
  weather_display_note_he: string | null;
  timestamp: string;
}

export default function OutfitsScreen() {
  const { t, textAlign, flexDirection, isRTL, language } = useLanguage();
  const [prompt, setPrompt] = useState('');
  const [selectedChipIndex, setSelectedChipIndex] = useState<number | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<'loading' | 'resolved' | 'denied' | 'error'>('loading');
  const [cityName, setCityName] = useState<string | null>(null);
  const [temp, setTemp] = useState<number | null>(null);
  const [weatherCode, setWeatherCode] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [result, setResult] = useState<ParseContextResponse | null>(null);

  // Recommendations state
  const [outfits, setOutfits] = useState<OutfitRecommendation[]>([]);
  const [activeOutfitIndex, setActiveOutfitIndex] = useState(0);
  const [toastText, setToastText] = useState<string | null>(null);
  const [requireOuterwear, setRequireOuterwear] = useState(false);
  const [shufflingCategory, setShufflingCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'recommended' | 'saved'>('recommended');
  const [dbFavorites, setDbFavorites] = useState<any[]>([]);
  const [selectedSavedOutfit, setSelectedSavedOutfit] = useState<OutfitRecommendation | null>(null);
  const [selectedGarment, setSelectedGarment] = useState<OutfitItem | null>(null);

  const showToast = (text: string) => {
    setToastText(text);
    setTimeout(() => setToastText(null), 3000);
  };

  const {
    reactions,
    wornOutfitKeys,
    wornItemIds,
    isLoggingWear,
    loggingItemId,
    getOutfitKey,
    toggleLikeOutfit,
    toggleDislikeOutfit,
    logWornOutfit,
    logWornItem,
    recordSwap,
  } = usePersonalization({ onShowToast: showToast });

  const prefetchOutfitImages = (outfitList: OutfitRecommendation[]) => {
    try {
      const urls: string[] = [];
      outfitList.forEach((outfit) => {
        outfit.items.forEach((it) => {
          if (it.image_url) {
            urls.push(it.image_url);
          }
        });
      });
      if (urls.length > 0) {
        Image.prefetch(urls);
      }
    } catch {
      // Non-blocking background prefetch
    }
  };

  const deduplicateOutfits = (rawOutfits: OutfitRecommendation[]): OutfitRecommendation[] => {
    const seen = new Set<string>();
    const unique: OutfitRecommendation[] = [];
    for (const o of rawOutfits) {
      const key = o.items.map(it => it.id).sort().join('-');
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(o);
      }
    }
    prefetchOutfitImages(unique);
    return unique;
  };

  const getMappedScorePercentage = (score: number) => {
    if (score >= 0.70) {
      return Math.min(99, Math.round(90 + (score - 0.70) * 30));
    }
    if (score >= 0.50) {
      return Math.round(75 + (score - 0.50) * 75);
    }
    if (score >= 0.35) {
      return Math.round(55 + (score - 0.35) * 133.3);
    }
    return Math.max(10, Math.round(score * 157));
  };

  const handleDeleteSavedOutfit = async (outfit: OutfitRecommendation) => {
    try {
      const currentItemIds = outfit.items.map(item => item.id);
      showToast(t.common.loading);
      
      await toggleFavoriteOutfit({
        item_ids: currentItemIds,
        total_score: outfit.total_score,
        rationale: outfit.rationale,
      });

      const favList = await getFavoriteOutfits();
      setDbFavorites(favList);
      
      const updatedOutfits = favList.map(fav => ({
        items: fav.items,
        template_type: fav.items.length === 2 ? 'one_piece' : 'standard',
        total_score: fav.total_score,
        edge_score: fav.total_score,
        relevance_score: fav.total_score,
        rationale: fav.rationale
      }));
      setOutfits(updatedOutfits);
      showToast(t.common.success);
    } catch (err: any) {
      console.warn('handleDeleteSavedOutfit failed:', err);
      showToast(`${t.common.error} ❌`);
    }
  };

  useEffect(() => {
    async function loadFavorites() {
      try {
        const favList = await getFavoriteOutfits();
        setDbFavorites(favList);
      } catch (err) {
        console.warn('Failed to load favorites on mount:', err);
      }
    }
    loadFavorites();
  }, []);

  const isCurrentOutfitFavorited = () => {
    if (!currentOutfit) return false;
    const currentItemIds = currentOutfit.items.map(item => item.id).sort().join(',');
    return dbFavorites.some(fav => 
      fav.items.map((item: any) => item.id).sort().join(',') === currentItemIds
    );
  };

  const handleTabChange = async (tab: 'recommended' | 'saved') => {
    if (tab === activeTab) return;
    Haptics.selectionAsync().catch(() => {});
    setActiveTab(tab);
    
    if (tab === 'saved') {
      // Instant render from memory cache if available
      if (dbFavorites.length > 0) {
        const cachedOutfits = dbFavorites.map(fav => ({
          items: fav.items,
          template_type: fav.items.length === 2 ? 'one_piece' : 'standard',
          total_score: fav.total_score,
          edge_score: fav.total_score,
          relevance_score: fav.total_score,
          rationale: fav.rationale
        }));
        setOutfits(cachedOutfits);
        setActiveOutfitIndex(0);
      } else {
        setLoading(true);
      }

      // Background refresh
      try {
        const favList = await getFavoriteOutfits();
        setDbFavorites(favList);
        
        const mappedOutfits = favList.map(fav => ({
          items: fav.items,
          template_type: fav.items.length === 2 ? 'one_piece' : 'standard',
          total_score: fav.total_score,
          edge_score: fav.total_score,
          relevance_score: fav.total_score,
          rationale: fav.rationale
        }));
        setOutfits(mappedOutfits);
      } catch (err) {
        console.warn('Failed to refresh saved outfits:', err);
        if (dbFavorites.length === 0) {
          showToast(`${t.common.error} ❌`);
        }
      } finally {
        setLoading(false);
      }
    } else {
      handleReset();
    }
  };

  // Fetch location and weather details once on screen mount
  useEffect(() => {
    async function resolveLocation() {
      try {
        const resolvedCoords = await getCurrentCoordinates();
        if (resolvedCoords) {
          setCoords(resolvedCoords);

          const city = await getCityFromCoordinates(resolvedCoords.latitude, resolvedCoords.longitude);
          setCityName(city);

          try {
            const response = await fetch(
              `http://api.open-meteo.com/v1/forecast?latitude=${resolvedCoords.latitude}&longitude=${resolvedCoords.longitude}&current=temperature_2m,weather_code`
            );
            if (response.ok) {
              const data = await response.json();
              if (data.current) {
                setTemp(Math.round(data.current.temperature_2m));
                setWeatherCode(data.current.weather_code);
              }
            }
          } catch (weatherErr) {
            console.warn('OutfitsScreen: Failed to fetch live weather code on mount:', weatherErr);
          }

          setLocationStatus('resolved');
        } else {
          setLocationStatus('denied');
        }
      } catch (err) {
        console.error('OutfitsScreen: Failed to resolve location on mount:', err);
        setLocationStatus('error');
      }
    }

    resolveLocation();
  }, []);

  const triggerPipelineForPrompt = async (promptText: string) => {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt) return;

    setLoading(true);
    try {
      const contextResponse = await apiClient('/api/recommendations/parse-context', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: cleanPrompt,
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
        }),
      });

      if (!contextResponse.ok) {
        throw new Error(t.common.error);
      }

      const parseResult: ParseContextResponse = await contextResponse.json();
      setResult(parseResult);

      const isHeavy = parseResult.styling_context.layer_constraints === 'heavy_layer';
      setRequireOuterwear(isHeavy);

      const recData = await generateRecommendations({
        prompt: cleanPrompt,
        require_outerwear: isHeavy,
        top_k: 4,
        styling_context: parseResult.styling_context,
        shuffle: false,
        language: language,
      });

      if (recData.outfits && recData.outfits.length > 0) {
        const uniqueList = deduplicateOutfits(recData.outfits);
        setOutfits(uniqueList);
        setActiveOutfitIndex(0);
      } else {
        setOutfits([]);
      }
    } catch (error: any) {
      console.error('triggerPipelineForPrompt failed:', error);
      Alert.alert(t.common.error, error.message || t.common.error);
      setResult(null);
      setOutfits([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleChipPress = (index: number, text: string) => {
    Haptics.selectionAsync().catch(() => {});
    if (selectedChipIndex === index) {
      setSelectedChipIndex(null);
      setPrompt('');
    } else {
      setSelectedChipIndex(index);
      setPrompt(text);
    }
  };

  const handleInputChange = (text: string) => {
    setPrompt(text);
    if (selectedChipIndex !== null && text !== t.outfits.suggestions[selectedChipIndex]?.text) {
      setSelectedChipIndex(null);
    }
  };

  const handleClear = () => {
    setPrompt('');
    setSelectedChipIndex(null);
  };

  const handleSubmit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    triggerPipelineForPrompt(prompt);
  };

  const handleReset = () => {
    setResult(null);
    setOutfits([]);
    setPrompt('');
    setSelectedChipIndex(null);
  };

  const loadRecommendations = useCallback(
    async (promptQuery?: string, forceOuterwear?: boolean, isShuffle?: boolean) => {
      try {
        setLoading(true);
        const data = await generateRecommendations({
          prompt: promptQuery,
          require_outerwear: forceOuterwear ?? requireOuterwear,
          top_k: 4,
          styling_context: result?.styling_context || null,
          shuffle: isShuffle ?? false,
          language: language,
        });

        if (data.outfits && data.outfits.length > 0) {
          const uniqueList = deduplicateOutfits(data.outfits);
          setOutfits(uniqueList);
          setActiveOutfitIndex(0);
        } else {
          setOutfits([]);
        }
      } catch (err: any) {
        console.warn('loadRecommendations failed:', err);
        setOutfits([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [requireOuterwear, result]
  );

  const handleRefresh = () => {
    setRefreshing(true);
    triggerPipelineForPrompt(prompt);
  };

  const handleToggleOuterwear = () => {
    Haptics.selectionAsync().catch(() => {});
    const nextOuterwear = !requireOuterwear;
    setRequireOuterwear(nextOuterwear);
    loadRecommendations(prompt.trim() || undefined, nextOuterwear, false);
  };

  const handleToggleFavorite = async () => {
    if (!currentOutfit) return;

    const currentItemIds = currentOutfit.items.map((item) => item.id);
    const sortedCurrentKey = [...currentItemIds].sort().join(',');
    const isFav = isCurrentOutfitFavorited();

    // 1. Instant Haptic & Toast Feedback (0ms)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    showToast(!isFav ? `${t.outfits.toolbar.favorited} ❤️` : `${t.common.success}`);

    // 2. Optimistic State Update for Instant Heart Color Toggle
    const previousFavorites = [...dbFavorites];
    if (!isFav) {
      // Optimistically add to dbFavorites so heart turns red immediately
      const newFavEntry = {
        id: `temp-${Date.now()}`,
        items: currentOutfit.items,
        total_score: currentOutfit.total_score,
        rationale: currentOutfit.rationale,
      };
      setDbFavorites((prev) => [newFavEntry, ...prev]);
    } else {
      // Optimistically remove from dbFavorites so heart turns gray immediately
      setDbFavorites((prev) =>
        prev.filter((fav) => fav.items.map((it: any) => it.id).sort().join(',') !== sortedCurrentKey)
      );
      if (activeTab === 'saved') {
        const updatedOutfits = outfits.filter(
          (o) => o.items.map((it: any) => it.id).sort().join(',') !== sortedCurrentKey
        );
        setOutfits(updatedOutfits);
        if (activeOutfitIndex >= updatedOutfits.length) {
          setActiveOutfitIndex(Math.max(0, updatedOutfits.length - 1));
        }
      }
    }

    // 3. Background server synchronization
    try {
      await toggleFavoriteOutfit({
        item_ids: currentItemIds,
        total_score: currentOutfit.total_score,
        rationale: currentOutfit.rationale,
      });

      // Silent sync with backend IDs
      const favList = await getFavoriteOutfits();
      setDbFavorites(favList);
    } catch (err: any) {
      console.warn('handleToggleFavorite failed:', err);
      // Rollback state on error
      setDbFavorites(previousFavorites);
      showToast(`${t.common.error} ❌`);
    }
  };

  const handleShuffleItemSlot = async (category: string, currentItemId: string) => {
    if (!currentOutfit) return;
    try {
      setShufflingCategory(category);
      showToast(t.common.loading);
      const currentItemIds = currentOutfit.items.map(item => item.id);
      
      const response = await shuffleOutfitSlot({
        current_item_ids: currentItemIds,
        shuffle_category: category,
        prompt: prompt.trim() || undefined,
        styling_context: result?.styling_context || null,
        language: language,
      });

      const updatedItems = currentOutfit.items.map(item =>
        item.id === currentItemId ? response.replacement_item : item
      );

      const updatedOutfits = [...outfits];
      updatedOutfits[activeOutfitIndex] = {
        ...currentOutfit,
        items: updatedItems,
        total_score: response.total_score,
        edge_score: response.edge_score,
        relevance_score: response.relevance_score,
        rationale: response.rationale,
      };

      setOutfits(updatedOutfits);
      showToast(t.common.success);

      if (response.replacement_item?.id) {
        recordSwap(
          currentItemId,
          response.replacement_item.id,
          result?.styling_context?.occasion || 'casual'
        );
      }
    } catch (err: any) {
      console.warn('handleShuffleItemSlot failed:', err);
      showToast(err.message || `${t.common.error} ❌`);
    } finally {
      setShufflingCategory(null);
    }
  };

  const handleShuffleAll = () => {
    loadRecommendations(prompt.trim() || undefined, requireOuterwear, true);
  };

  const currentOutfit = outfits[activeOutfitIndex];

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        
        {/* 1. Apple-Style Segmented Tab Switcher */}
        <View style={[styles.segmentedWrapper, { flexDirection }]}>
          <TouchableOpacity
            style={[
              styles.segmentedTab,
              activeTab === 'recommended' && styles.segmentedTabActive,
            ]}
            onPress={() => handleTabChange('recommended')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.segmentedTabText,
                activeTab === 'recommended' && styles.segmentedTabTextActive,
              ]}
            >
              {t.outfits.tabRecommended}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentedTab,
              activeTab === 'saved' && styles.segmentedTabActive,
            ]}
            onPress={() => handleTabChange('saved')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.segmentedTabText,
                activeTab === 'saved' && styles.segmentedTabTextActive,
              ]}
            >
              {t.outfits.tabSaved}
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'saved' ? (
          // 2. SAVED LOOKS GRID SCREEN (Editorial Collage Grid)
          <ScrollView
            style={styles.mainScrollView}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => handleTabChange('saved')}
                colors={[colors.primary]}
              />
            }
          >
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.loadingText}>{t.outfits.loadingSaved}</Text>
              </View>
            ) : outfits.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons name="heart-outline" size={38} color={colors.primary} />
                </View>
                <Text style={styles.emptyTitle}>{t.outfits.emptySavedTitle}</Text>
                <Text style={styles.emptySubtitle}>
                  {t.outfits.emptySavedSubtitle}
                </Text>
              </View>
            ) : (
              <View style={styles.savedSectionInner}>
                <View style={[styles.savedTitleBox, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                  <Text style={[styles.savedMainTitle, { textAlign }]}>{t.outfits.savedTitle}</Text>
                  <Text style={[styles.savedSubTitle, { textAlign }]}>{t.outfits.savedSubtitle}</Text>
                </View>

                {/* 2-Column Editorial Collage Grid */}
                <View style={[styles.savedGridContainer, { flexDirection }]}>
                  {outfits.map((outfit, index) => {
                    return (
                      <TouchableOpacity
                        key={index}
                        style={styles.savedGridCard}
                        activeOpacity={0.88}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setSelectedSavedOutfit(outfit);
                        }}
                      >
                        {/* Mini Collage Grid (2x2) */}
                        <View style={[styles.savedCollageWrapper, { flexDirection }]}>
                          {outfit.items.slice(0, 4).map((item) => (
                            <Image
                              key={item.id}
                              source={{ uri: item.image_url }}
                              style={[
                                styles.savedCollageItem,
                                outfit.items.length === 2 && styles.savedCollageItemHalf
                              ]}
                              contentFit="contain"
                              cachePolicy="memory-disk"
                              priority="high"
                              transition={100}
                            />
                          ))}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </ScrollView>
        ) : !result ? (
          // 3. EDITORIAL AI CONCIERGE INPUT FORM
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.keyboardAvoid}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* Weather Context Chip */}
                <View style={[styles.conciergeWeatherChip, { flexDirection }]}>
                  <Text style={styles.conciergeWeatherEmoji}>
                    {weatherCode !== null && weatherCode > 50 ? '🌧️' : '☀️'}
                  </Text>
                  <Text style={styles.conciergeWeatherText}>
                    {temp !== null ? `${Math.round(temp)}°C` : '24°C'}
                    {cityName ? ` • ${cityName}` : ' • תל אביב'}
                  </Text>
                </View>

                {/* Mini Explanation / Subtitle */}
                <Text style={styles.vibeSubtitle}>
                  {t.outfits.headerSubtitle}
                </Text>

                {/* Quick Inspiration Horizontal Carousel */}
                <View style={styles.inspirationContainer}>
                  <Text style={[styles.inspirationHeading, { textAlign }]}>
                    {t.outfits.quickInspiration}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={[
                      styles.inspirationScroll,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' }
                    ]}
                  >
                    {t.outfits.suggestions.map((item, idx) => (
                      <TouchableOpacity
                        key={idx}
                        activeOpacity={0.75}
                        onPress={() => handleChipPress(idx, item.text)}
                        style={[
                          styles.inspirationPill,
                          { flexDirection },
                          selectedChipIndex === idx && styles.inspirationPillActive,
                        ]}
                      >
                        <Text style={styles.inspirationPillEmoji}>{item.icon}</Text>
                        <Text
                          style={[
                            styles.inspirationPillText,
                            selectedChipIndex === idx && styles.inspirationPillTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>

                {/* AI Prompt Box (Sleek Floating Card) */}
                <View style={styles.promptCard}>
                  <TextInput
                    multiline
                    numberOfLines={3}
                    value={prompt}
                    onChangeText={handleInputChange}
                    placeholder={t.outfits.promptPlaceholder}
                    placeholderTextColor="#9CA3AF"
                    style={[styles.promptTextInput, { textAlign }]}
                  />

                  {prompt.length > 0 && (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={handleClear}
                      style={[styles.promptClearButton, isRTL ? { left: 12 } : { right: 12 }]}
                    >
                      <Ionicons name="close-circle" size={19} color="#9CA3AF" />
                    </TouchableOpacity>
                  )}

                  {/* Divider line */}
                  <View style={styles.promptCardDivider} />

                  {/* Outerwear Switch / Modern Pill Toggle */}
                  <TouchableOpacity
                    style={[styles.outerwearToggleRow, { flexDirection }]}
                    onPress={handleToggleOuterwear}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.outerwearLabelGroup, { flexDirection }]}>
                      <Ionicons
                        name="layers-outline"
                        size={17}
                        color={requireOuterwear ? colors.textPrimary : '#6B7280'}
                      />
                      <Text style={[styles.outerwearLabelText, requireOuterwear && styles.outerwearLabelTextActive]}>
                        {t.outfits.requireOuterwear}
                      </Text>
                    </View>

                    {/* Apple-style Switch indicator */}
                    <View style={[styles.switchTrack, requireOuterwear && styles.switchTrackActive]}>
                      <View style={[styles.switchThumb, requireOuterwear && styles.switchThumbActive]} />
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Primary Action Button (Warm Cinnamon Gradient) */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleSubmit}
                  disabled={prompt.trim().length < 2 || loading}
                  style={[
                    styles.primaryGenerateButtonWrapper,
                    (prompt.trim().length < 2 || loading) && styles.primaryGenerateButtonDisabled,
                  ]}
                >
                  <LinearGradient
                    colors={
                      prompt.trim().length < 2 || loading
                        ? ['#D8CFC4', '#D8CFC4']
                        : ['#9E5A38', '#7D4123']
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.primaryGenerateButtonGradient, { flexDirection }]}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#FAF6EE" />
                    ) : (
                      <>
                        <Ionicons
                          name="sparkles"
                          size={17}
                          color="#FAF6EE"
                          style={{ marginHorizontal: 6 }}
                        />
                        <Text style={styles.primaryGenerateButtonText}>
                          {t.outfits.generateButton}
                        </Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

              </ScrollView>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        ) : (
          // 4. RESULTS SCREEN - Ultra-Clean Recommendations Showcase
          <View style={{ flex: 1 }}>
            {/* Top Navigation Bar: Clean Minimal Back / Edit Prompt */}
            <View style={[styles.resultsNavBar, { flexDirection }]}>
              <TouchableOpacity
                style={[styles.backButton, { flexDirection }]}
                onPress={handleReset}
                activeOpacity={0.75}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons
                  name={isRTL ? 'arrow-forward' : 'arrow-back'}
                  size={16}
                  color="#786F66"
                />
                <Text style={styles.backButtonText}>{t.outfits.editPrompt}</Text>
              </TouchableOpacity>
            </View>

            {/* Main Content Scroll View */}
            <ScrollView
              style={styles.mainScrollView}
              contentContainerStyle={styles.cleanResultsScrollContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  colors={[colors.primary]}
                />
              }
            >
              {loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={styles.loadingText}>{t.outfits.generating}</Text>
                </View>
              ) : outfits.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <View style={styles.emptyIconCircle}>
                    <Ionicons name="shirt-outline" size={44} color={colors.primary} />
                  </View>
                  <Text style={styles.emptyTitle}>{t.outfits.emptyClosetTitle}</Text>
                  <Text style={styles.emptySubtitle}>
                    {t.outfits.emptyClosetSubtitle}
                  </Text>
                  <TouchableOpacity
                    style={[styles.reloadButton, { flexDirection }]}
                    onPress={() => triggerPipelineForPrompt(prompt)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="refresh" size={16} color="#FFFFFF" />
                    <Text style={styles.reloadButtonText}>{t.common.retry}</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.cleanResultsContainer}>
                  {/* Apple-style Ergonomic Pagination Dots Pill */}
                  {outfits.length > 1 ? (
                    <View style={styles.topPaginationContainer}>
                      <View style={[styles.stepperDotsCapsule, { flexDirection }]}>
                        {outfits.map((_, idx) => {
                          const isActive = idx === activeOutfitIndex;
                          return (
                            <TouchableOpacity
                              key={idx}
                              activeOpacity={0.7}
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                setActiveOutfitIndex(idx);
                              }}
                              style={styles.dotTouchWrapper}
                              hitSlop={{ top: 15, bottom: 15, left: 10, right: 10 }}
                            >
                              <View
                                style={[
                                  styles.stepperDot,
                                  isActive && styles.stepperDotActive,
                                ]}
                              />
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  {/* Hero Magazine Collage Canvas */}
                  {currentOutfit ? (
                    <View style={styles.collageFullWrapper}>
                      <OutfitCollageCanvas
                        items={currentOutfit.items}
                        templateType={currentOutfit.template_type}
                        onShuffleItem={handleShuffleItemSlot}
                        onPressItem={(item) => setSelectedGarment(item)}
                        shufflingCategory={shufflingCategory}
                      />
                    </View>
                  ) : null}

                  {/* Action Toolbar */}
                  <OutfitActionToolbar
                    isFavorite={isCurrentOutfitFavorited()}
                    isWearingToday={currentOutfit ? wornOutfitKeys.has(getOutfitKey(currentOutfit)) : false}
                    isLoggingWear={isLoggingWear}
                    userReaction={currentOutfit ? reactions[getOutfitKey(currentOutfit)] || null : null}
                    onShuffleAll={handleShuffleAll}
                    onToggleFavorite={handleToggleFavorite}
                    onLogWearingToday={() =>
                      currentOutfit &&
                      logWornOutfit(currentOutfit, result?.styling_context?.occasion || 'casual')
                    }
                    onLike={() =>
                      currentOutfit &&
                      toggleLikeOutfit(currentOutfit, result?.styling_context?.occasion || 'casual')
                    }
                    onDislike={() =>
                      currentOutfit &&
                      toggleDislikeOutfit(currentOutfit, result?.styling_context?.occasion || 'casual')
                    }
                  />

                  {/* Stylist Rationale Card */}
                  <StylistRationaleCard
                    rationale={currentOutfit?.rationale}
                    matchScore={currentOutfit?.total_score || 0.85}
                  />
                </View>
              )}
            </ScrollView>
          </View>
        )}

        {/* 5. SAVED OUTFIT DETAIL MODAL (Editorial Detail Modal) */}
        <Modal
          visible={selectedSavedOutfit !== null}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setSelectedSavedOutfit(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              {/* Modal Header */}
              <View style={[styles.modalHeader, { flexDirection }]}>
                <TouchableOpacity
                  style={styles.modalCloseButton}
                  onPress={() => setSelectedSavedOutfit(null)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <Ionicons name="close" size={22} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.modalHeaderTitle}>
                  {selectedSavedOutfit
                    ? `${getMappedScorePercentage(selectedSavedOutfit.total_score)}% ${t.outfits.matchScore.compatibility}`
                    : ''}
                </Text>
              </View>

              <ScrollView contentContainerStyle={styles.modalScroll} showsVerticalScrollIndicator={false}>
                {selectedSavedOutfit ? (
                  <>
                    {/* 1. Outfit Collage Breakdown (Look Visuals) */}
                    <OutfitCollageCanvas
                      items={selectedSavedOutfit.items}
                      templateType={selectedSavedOutfit.template_type}
                      onShuffleItem={undefined}
                      onPressItem={(item) => setSelectedGarment(item)}
                      containerStyle={{ marginBottom: 14 }}
                    />

                    {/* 2. Stylist Rationale Card (Underneath the Look) */}
                    <StylistRationaleCard
                      rationale={selectedSavedOutfit.rationale}
                      matchScore={selectedSavedOutfit.total_score || 0.85}
                    />

                    {/* 3. Streamlined Quiet Secondary Action Button */}
                    <TouchableOpacity
                      style={[styles.removeFavoriteQuietButton, { flexDirection }]}
                      activeOpacity={0.7}
                      onPress={() => {
                        if (selectedSavedOutfit) {
                          handleDeleteSavedOutfit(selectedSavedOutfit);
                          setSelectedSavedOutfit(null);
                        }
                      }}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color="#DC2626"
                        style={{ marginHorizontal: 6 }}
                      />
                      <Text style={styles.removeFavoriteQuietText}>
                        {t.outfits.favoritesModal.removeBtn}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* 6. Garment ID Card Modal (Garment Details) */}
        <Modal
          visible={Boolean(selectedGarment)}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setSelectedGarment(null)}
          statusBarTranslucent={true}
        >
          <TouchableOpacity
            style={styles.garmentModalOverlay}
            activeOpacity={1}
            onPress={() => setSelectedGarment(null)}
          >
            <TouchableOpacity
              style={styles.garmentModalCard}
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <TouchableOpacity
                style={[styles.garmentModalClose, isRTL ? { left: 14 } : { right: 14 }]}
                onPress={() => setSelectedGarment(null)}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
              >
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </TouchableOpacity>

              {selectedGarment ? (
                <View style={styles.garmentModalBody}>
                  {/* Large High-Quality Image */}
                  <View style={styles.garmentImageContainer}>
                    {selectedGarment.image_url ? (
                      <Image
                        source={{ uri: selectedGarment.image_url }}
                        style={styles.garmentModalImage}
                        contentFit="contain"
                        cachePolicy="memory-disk"
                        priority="high"
                        transition={120}
                      />
                    ) : (
                      <View
                        style={[
                          styles.garmentColorPlaceholder,
                          { backgroundColor: selectedGarment.color_hex || colors.border },
                        ]}
                      >
                        <Ionicons name="shirt" size={44} color="#FFFFFF" />
                      </View>
                    )}
                  </View>

                  {/* Garment Name / Title */}
                  <Text style={styles.garmentModalName}>{selectedGarment.name}</Text>

                  {/* Category Pill */}
                  <View style={styles.garmentCategoryBadge}>
                    <Text style={styles.garmentCategoryText}>
                      {getLocalizedCategory(selectedGarment.category, t)}
                    </Text>
                  </View>

                  {/* Details Grid */}
                  <View style={styles.garmentDetailsList}>
                    {/* Color Swatch */}
                    {selectedGarment.color_hex ? (
                      <View style={[styles.garmentDetailRow, { flexDirection }]}>
                        <Text style={styles.garmentDetailLabel}>
                          {t.outfits.garmentIdModal.color}
                        </Text>
                        <View style={[styles.garmentColorRow, { flexDirection }]}>
                          <View
                            style={[
                              styles.garmentColorCircle,
                              { backgroundColor: selectedGarment.color_hex },
                            ]}
                          />
                          <Text style={styles.garmentDetailValue}>
                            {selectedGarment.color_hex}
                          </Text>
                        </View>
                      </View>
                    ) : null}

                    {/* Style Tags */}
                    {selectedGarment.style_tags && selectedGarment.style_tags.length > 0 ? (
                      <View
                        style={[
                          styles.garmentDetailColumn,
                          { alignItems: isRTL ? 'flex-end' : 'flex-start' },
                        ]}
                      >
                        <Text style={styles.garmentDetailLabel}>
                          {t.outfits.garmentIdModal.tags}
                        </Text>
                        <View style={[styles.garmentTagsRow, { flexDirection }]}>
                          {selectedGarment.style_tags.map((tag, idx) => (
                            <View key={idx} style={styles.garmentTagPill}>
                              <Text style={styles.garmentTagText}>{tag}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    ) : null}
                  </View>

                  {/* Log Garment Wear Action Button */}
                  <TouchableOpacity
                    style={[
                      styles.garmentLogWearButton,
                      { flexDirection },
                      wornItemIds.has(selectedGarment.id) && styles.garmentLogWearButtonActive,
                    ]}
                    activeOpacity={0.8}
                    disabled={
                      wornItemIds.has(selectedGarment.id) || loggingItemId === selectedGarment.id
                    }
                    onPress={() =>
                      logWornItem(selectedGarment, result?.styling_context?.occasion || 'casual')
                    }
                  >
                    {loggingItemId === selectedGarment.id ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons
                          name={
                            wornItemIds.has(selectedGarment.id)
                              ? 'checkmark-circle'
                              : 'shirt-outline'
                          }
                          size={16}
                          color="#FFFFFF"
                          style={{ marginHorizontal: 6 }}
                        />
                        <Text style={styles.garmentLogWearButtonText}>
                          {wornItemIds.has(selectedGarment.id)
                            ? t.outfits.garmentIdModal.woreToday
                            : t.outfits.garmentIdModal.markWorn}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              ) : null}
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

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
    backgroundColor: '#FAF6EE',
  },
  safeArea: {
    flex: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 40,
  },
  mainScrollView: {
    flex: 1,
  },

  // 1. Warm Segmented Tab Switcher (Matching Closet Screen)
  segmentedWrapper: {
    flexDirection: 'row',
    backgroundColor: '#F7F1E7',
    borderRadius: 16,
    padding: 4,
    marginHorizontal: 18,
    marginTop: 2,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    gap: 6,
  },
  segmentedTab: {
    flex: 1,
    paddingVertical: 10.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  segmentedTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentedTabText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 14.5,
    color: '#786F66',
    fontWeight: '600',
  },
  segmentedTabTextActive: {
    fontFamily: 'Assistant_700Bold',
    color: '#9E5A38',
    fontWeight: '700',
  },

  // 2. Stylist Screen Header & Weather
  conciergeWeatherChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    marginBottom: 10,
    gap: 6,
  },
  conciergeWeatherEmoji: {
    fontSize: 14,
  },
  conciergeWeatherText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13,
    color: '#1E1610',
    fontWeight: '600',
  },
  vibeSubtitle: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 15,
    fontWeight: '600',
    color: '#786F66',
    textAlign: 'center',
    marginBottom: 24,
    marginTop: 2,
  },

  // 3. Quick Inspiration Chips Carousel
  inspirationContainer: {
    marginBottom: 22,
  },
  inspirationHeading: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 14,
    fontWeight: '700',
    color: '#1E1610',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  inspirationScroll: {
    gap: 10,
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  inspirationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 9,
    paddingHorizontal: 15,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    gap: 7,
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  inspirationPillActive: {
    backgroundColor: '#9E5A38',
    borderColor: '#9E5A38',
  },
  inspirationPillEmoji: {
    fontSize: 15,
  },
  inspirationPillText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13.5,
    color: '#1E1610',
    fontWeight: '600',
  },
  inspirationPillTextActive: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontWeight: '700',
  },

  // 4. AI Prompt Floating Card
  promptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    padding: 18,
    marginBottom: 24,
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    position: 'relative',
  },
  promptTextInput: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 15.5,
    color: '#1E1610',
    minHeight: 95,
    textAlignVertical: 'top',
    lineHeight: 23,
  },
  promptClearButton: {
    position: 'absolute',
    top: 16,
    padding: 4,
    zIndex: 10,
  },
  promptCardDivider: {
    height: 1,
    backgroundColor: '#F5EFE6',
    marginVertical: 14,
  },
  outerwearToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  outerwearLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  outerwearLabelText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13.5,
    color: '#786F66',
    fontWeight: '600',
  },
  outerwearLabelTextActive: {
    fontFamily: 'Assistant_700Bold',
    color: '#9E5A38',
    fontWeight: '700',
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E8DEC8',
    padding: 2,
    justifyContent: 'center',
  },
  switchTrackActive: {
    backgroundColor: '#9E5A38',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 1,
  },
  switchThumbActive: {
    alignSelf: 'flex-end',
  },

  // 5. Primary Warm Cinnamon Button
  primaryGenerateButtonWrapper: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
    marginTop: 4,
  },
  primaryGenerateButtonGradient: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 17,
    borderRadius: 16,
    width: '100%',
  },
  primaryGenerateButtonDisabled: {
    opacity: 0.6,
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryGenerateButtonText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontSize: 16,
    fontWeight: '700',
  },

  // 6. Saved Looks Grid Section
  savedSectionInner: {
    paddingBottom: 24,
  },
  savedTitleBox: {
    marginBottom: 14,
  },
  savedMainTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1610',
  },
  savedSubTitle: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 13,
    color: '#786F66',
    marginTop: 2,
  },
  savedGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  savedGridCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    padding: 8,
    marginBottom: 16,
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    position: 'relative',
  },
  savedCollageWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FAF7F2',
    gap: 3,
    padding: 3,
    justifyContent: 'center',
    alignContent: 'center',
  },
  savedCollageItem: {
    width: '48%',
    height: '48%',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  savedCollageItemHalf: {
    width: '100%',
    height: '48%',
  },
  savedMatchBadge: {
    position: 'absolute',
    top: 12,
    backgroundColor: '#EEF4F0',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(74, 107, 83, 0.25)',
  },
  savedMatchBadgeText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 11,
    fontWeight: '700',
    color: '#4A6B53',
  },
  savedCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  savedCardItemCount: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    color: '#786F66',
  },

  // 7. Results Screen Elements
  resultsNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: '#FAF6EE',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#F7F1E7',
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  backButtonText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E1610',
  },
  cleanResultsScrollContent: {
    paddingHorizontal: 12,
    paddingTop: 2,
    paddingBottom: 16,
  },
  cleanResultsContainer: {
    width: '100%',
    alignItems: 'center',
  },
  topPaginationContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    marginBottom: 6,
  },
  stepperDotsCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F1E7',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  dotTouchWrapper: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D4C9BC',
  },
  stepperDotActive: {
    width: 26,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#9E5A38',
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 2,
  },
  collageFullWrapper: {
    width: '94%',
    alignSelf: 'center',
    marginBottom: 6,
  },

  // 8. Saved Outfit Detail Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(30, 22, 16, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FAF6EE',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: '#EDE6DA',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalHeaderTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1610',
  },
  modalScroll: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 32,
  },
  modalQuoteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    padding: 16,
    marginBottom: 16,
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  modalQuoteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalQuoteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F7EFE4',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5DACB',
  },
  modalQuoteBadgeText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#9E5A38',
  },
  modalScoreChip: {
    backgroundColor: '#EEF4F0',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(74, 107, 83, 0.25)',
  },
  modalScoreChipText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#4A6B53',
  },
  modalQuoteText: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 14,
    lineHeight: 22,
    color: '#1E1610',
    fontStyle: 'italic',
  },
  removeFavoriteQuietButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    paddingVertical: 12,
    borderRadius: 16,
    width: '100%',
    marginTop: 20,
  },
  removeFavoriteQuietText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },

  // 9. Garment ID Card Modal (תעודת זהות של פריט)
  garmentModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(30, 22, 16, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  garmentModalCard: {
    width: '92%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    position: 'relative',
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  garmentModalClose: {
    position: 'absolute',
    top: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F7F1E7',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  garmentModalBody: {
    width: '100%',
    alignItems: 'center',
  },
  garmentImageContainer: {
    width: '100%',
    height: 180,
    backgroundColor: '#FAF7F2',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  garmentModalImage: {
    width: '90%',
    height: '90%',
  },
  garmentColorPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  garmentModalName: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 18,
    fontWeight: '800',
    color: '#1E1610',
    textAlign: 'center',
    marginBottom: 6,
  },
  garmentCategoryBadge: {
    backgroundColor: '#F7EFE4',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5DACB',
    marginBottom: 14,
  },
  garmentCategoryText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#9E5A38',
  },
  garmentDetailsList: {
    width: '100%',
    backgroundColor: '#FAF7F2',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  garmentDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  garmentDetailColumn: {
    alignItems: 'flex-start',
    width: '100%',
  },
  garmentDetailLabel: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#786F66',
    marginBottom: 4,
  },
  garmentColorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  garmentColorCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  garmentDetailValue: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13,
    fontWeight: '600',
    color: '#1E1610',
  },
  garmentTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    width: '100%',
  },
  garmentTagPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  garmentTagText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 11,
    color: '#1E1610',
    fontWeight: '600',
  },
  garmentLogWearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#9E5A38',
    borderRadius: 14,
    height: 44,
    width: '100%',
    marginTop: 14,
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 2,
  },
  garmentLogWearButtonActive: {
    backgroundColor: '#4A6B53',
    shadowColor: '#4A6B53',
  },
  garmentLogWearButtonText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13,
    fontWeight: '700',
    color: '#FAF6EE',
  },

  // 10. General Loading / Empty / Toast Styles
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 14,
    color: '#786F66',
    fontWeight: '600',
  },
  emptyContainer: {
    paddingVertical: 50,
    paddingHorizontal: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  emptyTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1610',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 14,
    color: '#786F66',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  reloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#9E5A38',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  reloadButtonText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 14,
    fontWeight: '700',
    color: '#FAF6EE',
  },
  toastContainer: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(30, 22, 16, 0.94)',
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
    fontFamily: 'Assistant_600SemiBold',
    color: '#FAF6EE',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
