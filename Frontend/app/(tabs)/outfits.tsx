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
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import { apiClient } from '@/services/apiClient';
import { WeatherWidget } from '@/components/WeatherWidget';
import { getCurrentCoordinates, getCityFromCoordinates } from '@/services/locationService';
import {
  generateRecommendations,
  OutfitRecommendation,
  OutfitItem,
  shuffleOutfitSlot,
  toggleFavoriteOutfit,
  getFavoriteOutfits,
} from '@/services/recommendationApi';
import { logOutfitWear, logSingleItemWear, sendInteraction } from '@/services/personalizationApi';
import { OutfitCollageCanvas, getCategoryHebrew } from '@/components/outfits/OutfitCollageCanvas';
import { StylistRationaleCard } from '@/components/outfits/StylistRationaleCard';
import { OutfitActionToolbar } from '@/components/outfits/OutfitActionToolbar';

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

const SUGGESTIONS = [
  { label: 'דייט בערב', icon: '🌌', text: 'הולכת לדייט בערב, משהו אלגנטי ורומנטי' },
  { label: 'ראיון עבודה', icon: '💼', text: 'מיועד לראיון עבודה רשמי ומרשים' },
  { label: 'יום גשום', icon: '🌧️', text: 'לבוש מתאים ליום גשום וקר בחוץ' },
  { label: 'אירוע חגיגי', icon: '✨', text: 'הולכת לאירוע חגיגי, מראה פורמלי ויוקרתי' },
  { label: 'קפה קליל', icon: '☕', text: 'יוצאת לבית קפה, מראה קז׳ואל יומיומי ונוח' },
  { label: 'ספורט בחוץ', icon: '🏃‍♀️', text: 'אימון כושר ספורטיבי בחוץ' },
];

export default function OutfitsScreen() {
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
  const [favorites, setFavorites] = useState<Set<number>>(new Set());
  const [wearingTodayIndex, setWearingTodayIndex] = useState<number | null>(null);
  const [outfitReactions, setOutfitReactions] = useState<Record<number, 'like' | 'dislike'>>({});
  const [isLoggingWear, setIsLoggingWear] = useState(false);
  const [loggedGarmentIds, setLoggedGarmentIds] = useState<Set<string>>(new Set());
  const [loggingGarmentId, setLoggingGarmentId] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [requireOuterwear, setRequireOuterwear] = useState(false);
  const [shufflingCategory, setShufflingCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'recommended' | 'saved'>('recommended');
  const [dbFavorites, setDbFavorites] = useState<any[]>([]);
  const [selectedSavedOutfit, setSelectedSavedOutfit] = useState<OutfitRecommendation | null>(null);
  const [selectedGarment, setSelectedGarment] = useState<OutfitItem | null>(null);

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
      showToast('מסיר מהמועדפים...');
      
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
      showToast('הלוק הוסר מהמועדפים');
    } catch (err: any) {
      console.warn('handleDeleteSavedOutfit failed:', err);
      showToast('מחיקה נכשלה ❌');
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
    setActiveTab(tab);
    
    if (tab === 'saved') {
      // 1. Instant 0ms render from memory cache if available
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

      // 2. Refresh from server in background (stale-while-revalidate)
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
          showToast('טעינת מועדפים נכשלה ❌');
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

          // 1. Resolve city name using reverse geocoding
          const city = await getCityFromCoordinates(resolvedCoords.latitude, resolvedCoords.longitude);
          setCityName(city);

          // 2. Fetch live temperature and weather code from Open-Meteo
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
      // 1. Call context parsing endpoint (Epic 1)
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
        throw new Error('שגיאה בניתוח ההקשר ומזג האוויר');
      }

      const parseResult: ParseContextResponse = await contextResponse.json();
      setResult(parseResult);

      const isHeavy = parseResult.styling_context.layer_constraints === 'heavy_layer';
      setRequireOuterwear(isHeavy);

      // 2. Call recommendation engine endpoint (Epic 2)
      const recData = await generateRecommendations({
        prompt: cleanPrompt,
        require_outerwear: isHeavy,
        top_k: 4,
        styling_context: parseResult.styling_context,
        shuffle: false,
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
      Alert.alert('שגיאה ❌', error.message || 'שגיאה בחיבור לשרת או בניתוח הנתונים. אנא נסי שוב.');
      setResult(null);
      setOutfits([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleChipPress = (index: number, text: string) => {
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
    if (selectedChipIndex !== null && text !== SUGGESTIONS[selectedChipIndex].text) {
      setSelectedChipIndex(null);
    }
  };

  const handleClear = () => {
    setPrompt('');
    setSelectedChipIndex(null);
  };

  const handleSubmit = () => {
    triggerPipelineForPrompt(prompt);
  };

  const handleReset = () => {
    setResult(null);
    setOutfits([]);
    setPrompt('');
    setSelectedChipIndex(null);
  };

  const showToast = (msg: string) => {
    setToastText(msg);
    setTimeout(() => {
      setToastText(null);
    }, 2500);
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
    const nextOuterwear = !requireOuterwear;
    setRequireOuterwear(nextOuterwear);
    loadRecommendations(prompt.trim() || undefined, nextOuterwear, false);
  };

  const handleToggleFavorite = async () => {
    if (!currentOutfit) return;
    try {
      const currentItemIds = currentOutfit.items.map(item => item.id);
      const isFav = isCurrentOutfitFavorited();
      
      showToast(isFav ? 'מסיר מהמועדפים...' : 'שומר במועדפים... ❤️');
      
      const response = await toggleFavoriteOutfit({
        item_ids: currentItemIds,
        total_score: currentOutfit.total_score,
        rationale: currentOutfit.rationale,
      });

      const favList = await getFavoriteOutfits();
      setDbFavorites(favList);
      
      if (response.status === 'added') {
        showToast('הלוק נשמר במועדפים! ❤️');
      } else {
        showToast('הלוק הוסר מהמועדפים');
        if (activeTab === 'saved') {
          const updatedOutfits = favList.map(fav => ({
            items: fav.items,
            template_type: fav.items.length === 2 ? 'one_piece' : 'standard',
            total_score: fav.total_score,
            edge_score: fav.total_score,
            relevance_score: fav.total_score,
            rationale: fav.rationale
          }));
          setOutfits(updatedOutfits);
          if (activeOutfitIndex >= updatedOutfits.length) {
            setActiveOutfitIndex(Math.max(0, updatedOutfits.length - 1));
          }
        }
      }
    } catch (err: any) {
      console.warn('handleToggleFavorite failed:', err);
      showToast('פעולה נכשלה ❌');
    }
  };

  const handleLogWearingToday = async () => {
    if (!currentOutfit || isLoggingWear) return;
    const itemIds = currentOutfit.items.map(item => item.id);
    if (itemIds.length === 0) return;

    setIsLoggingWear(true);
    try {
      await logOutfitWear(itemIds);
      setWearingTodayIndex(activeOutfitIndex);
      showToast('הלוק נרשם כנלבש היום! 🎉');
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } catch (err: any) {
      console.warn('handleLogWearingToday failed:', err);
      showToast('שגיאה ברישום הלבישה ❌');
    } finally {
      setIsLoggingWear(false);
    }
  };

  const handleLikeOutfit = async () => {
    if (!currentOutfit) return;
    const currentReaction = outfitReactions[activeOutfitIndex];
    const newReaction = currentReaction === 'like' ? null : 'like';

    setOutfitReactions((prev) => {
      const next = { ...prev };
      if (newReaction) next[activeOutfitIndex] = newReaction;
      else delete next[activeOutfitIndex];
      return next;
    });

    if (newReaction === 'like') {
      showToast('שמחנו שאהבת! פרופיל הטעם שלך עודכן ✨');
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      try {
        const styleCat = result?.styling_context?.occasion || 'casual';
        await sendInteraction({
          interaction_type: 'like',
          style_category: styleCat,
        });
      } catch (err) {
        console.warn('Failed to send like interaction:', err);
      }
    }
  };

  const handleDislikeOutfit = async () => {
    if (!currentOutfit) return;
    const currentReaction = outfitReactions[activeOutfitIndex];
    const newReaction = currentReaction === 'dislike' ? null : 'dislike';

    setOutfitReactions((prev) => {
      const next = { ...prev };
      if (newReaction) next[activeOutfitIndex] = newReaction;
      else delete next[activeOutfitIndex];
      return next;
    });

    if (newReaction === 'dislike') {
      showToast('רשמנו לפנינו. נמנע משילובים כאלה בעתיד 🔄');
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      try {
        const styleCat = result?.styling_context?.occasion || 'casual';
        await sendInteraction({
          interaction_type: 'dislike',
          style_category: styleCat,
        });
      } catch (err) {
        console.warn('Failed to send dislike interaction:', err);
      }
    }
  };

  const handleLogSingleGarmentWear = async (garment: OutfitItem) => {
    if (loggingGarmentId === garment.id || loggedGarmentIds.has(garment.id)) return;
    setLoggingGarmentId(garment.id);
    try {
      await logSingleItemWear(garment.id);
      setLoggedGarmentIds((prev) => new Set(prev).add(garment.id));
      showToast('הפריט נרשם כנלבש היום! ✓');
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } catch (err: any) {
      console.warn('handleLogSingleGarmentWear failed:', err);
      showToast('שגיאה ברישום לבישת הפריט ❌');
    } finally {
      setLoggingGarmentId(null);
    }
  };

  const handleShuffleItemSlot = async (category: string, currentItemId: string) => {
    if (!currentOutfit) return;
    try {
      setShufflingCategory(category);
      showToast('מחפש פריט חלופי מתאים בארון... 🔄');
      const currentItemIds = currentOutfit.items.map(item => item.id);
      
      const response = await shuffleOutfitSlot({
        current_item_ids: currentItemIds,
        shuffle_category: category,
        prompt: prompt.trim() || undefined,
        styling_context: result?.styling_context || null,
      });

      // Update the active outfit state by replacing ONLY the shuffled item
      const updatedItems = currentOutfit.items.map(item =>
        item.id === currentItemId ? response.replacement_item : item
      );

      // Mutate outfits list with new items list, overall scores, and AI rationale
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
      showToast('הפריט הוחלף בהצלחה! 🔄');

      // Background telemetry: log swap_out and swap_in to update style centroids
      try {
        const styleCat = result?.styling_context?.occasion || 'casual';
        sendInteraction({
          clothing_item_id: currentItemId,
          interaction_type: 'swap_out',
          style_category: styleCat,
        }).catch(() => {});
        if (response.replacement_item?.id) {
          sendInteraction({
            clothing_item_id: response.replacement_item.id,
            interaction_type: 'swap_in',
            style_category: styleCat,
          }).catch(() => {});
        }
      } catch {
        // ignore background interaction error
      }
    } catch (err: any) {
      console.warn('handleShuffleItemSlot failed:', err);
      showToast(err.message || 'לא נמצא פריט חלופי מתאים בארון ❌');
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
        {/* Tab Segment Selector */}
        <View style={styles.segmentContainer}>
          <TouchableOpacity
            style={[styles.segmentButton, activeTab === 'recommended' && styles.activeSegmentButton]}
            onPress={() => handleTabChange('recommended')}
            activeOpacity={0.8}
          >
            <Text style={[styles.segmentText, activeTab === 'recommended' && styles.activeSegmentText]}>
              התאמת לוקים 🪄
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentButton, activeTab === 'saved' && styles.activeSegmentButton]}
            onPress={() => handleTabChange('saved')}
            activeOpacity={0.8}
          >
            <Text style={[styles.segmentText, activeTab === 'saved' && styles.activeSegmentText]}>
              לוקים שמורים ❤️
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'saved' ? (
          // SAVED OUTFITS GRID SCREEN
          <ScrollView
            style={styles.mainScrollView}
            contentContainerStyle={styles.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => handleTabChange('saved')} colors={[colors.secondary]} />}
          >
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.secondary} />
                <Text style={styles.loadingText}>טוען לוקים שמורים...</Text>
              </View>
            ) : outfits.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons name="heart-outline" size={48} color={colors.primary} />
                </View>
                <Text style={styles.emptyTitle}>אין לוקים שמורים עדיין</Text>
                <Text style={styles.emptySubtitle}>
                  לחצי על הלב ❤️ בלוקים המומלצים כדי שמור אותם ישירות לבסיס הנתונים שלך.
                </Text>
              </View>
            ) : (
              <View style={styles.resultsInner}>
                <View style={styles.titleContainer}>
                  <Text style={styles.screenTitle}>הלוקים השמורים שלך</Text>
                  <Text style={styles.screenSubtitle}>שילובי הבגדים ששמרת בבסיס הנתונים</Text>
                </View>

                {/* Grid container with 2 columns */}
                <View style={styles.gridContainer}>
                  {outfits.map((outfit, index) => {
                    const mappedPercentage = getMappedScorePercentage(outfit.total_score);
                    return (
                      <TouchableOpacity
                        key={index}
                        style={styles.gridCard}
                        activeOpacity={0.85}
                        onPress={() => setSelectedSavedOutfit(outfit)}
                      >
                        {/* Mini Collage Grid (2x2) */}
                        <View style={styles.miniCollage}>
                          {outfit.items.slice(0, 4).map((item) => (
                            <Image
                              key={item.id}
                              source={{ uri: item.image_url }}
                              style={[
                                styles.miniItemImage,
                                outfit.items.length === 2 && styles.miniItemImageHalf
                              ]}
                              resizeMode="cover"
                            />
                          ))}
                        </View>

                        {/* Card Info Overlay */}
                        <View style={styles.gridCardFooter}>
                          <Text style={styles.gridScoreLabel}>{mappedPercentage}% התאמה</Text>
                          
                          {/* Trash Delete Button */}
                          <TouchableOpacity
                            style={styles.gridTrashButton}
                            activeOpacity={0.7}
                            onPress={(e) => {
                              e.stopPropagation(); // prevent modal opening
                              handleDeleteSavedOutfit(outfit);
                            }}
                          >
                            <Ionicons name="trash-outline" size={16} color={colors.danger} />
                          </TouchableOpacity>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </ScrollView>
        ) : !result ? (
          // INPUT STYLING FORM SCREEN (Clean Minimalist Redesign)
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.keyboardAvoid}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                
                {/* 1. Compact Minimalist Weather Pill */}
                <View style={styles.compactWeatherPill}>
                  <Ionicons name="location-sharp" size={14} color={colors.primary} />
                  <Text style={styles.compactWeatherText}>
                    {cityName ? `${cityName} • ` : ''}
                    {temp !== null ? `${Math.round(temp)}°C` : 'מתחבר למזג אוויר...'}
                  </Text>
                  <Text style={styles.compactWeatherEmoji}>
                    {weatherCode !== null && weatherCode > 50 ? '🌧️' : '☀️'}
                  </Text>
                </View>

                {/* 2. Clean Hero Header */}
                <View style={styles.cleanHeader}>
                  <Text style={styles.cleanMainTitle}>מה נלבש היום? ✨</Text>
                  <Text style={styles.cleanSubtitle}>
                    ספרי לנו לאיזה אירוע את מתארגנת, וה-AI ירכיב עבורך לוק מושלם
                  </Text>
                </View>

                {/* 3. Quick Suggestion Pills */}
                <Text style={styles.cleanSectionLabel}>השראה מהירה:</Text>
                <View style={styles.cleanChipsContainer}>
                  {SUGGESTIONS.map((item, idx) => (
                    <TouchableOpacity
                      key={idx}
                      activeOpacity={0.75}
                      onPress={() => handleChipPress(idx, item.text)}
                      style={[
                        styles.cleanChip,
                        selectedChipIndex === idx && styles.cleanChipActive,
                      ]}
                    >
                      <Text style={styles.cleanChipIcon}>{item.icon}</Text>
                      <Text style={[
                        styles.cleanChipText,
                        selectedChipIndex === idx && styles.cleanChipTextActive,
                      ]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* 4. Text Input Box */}
                <View style={styles.cleanInputContainer}>
                  <TextInput
                    multiline
                    numberOfLines={3}
                    value={prompt}
                    onChangeText={handleInputChange}
                    placeholder="לדוגמה: יום עבודה עם פגישה חשובה בצהריים, וקצת קריר בערב..."
                    placeholderTextColor={colors.textSecondary}
                    style={styles.cleanTextInput}
                  />
                  {prompt.length > 0 && (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={handleClear}
                      style={styles.cleanClearButton}
                    >
                      <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  )}
                </View>

                {/* 5. Outerwear Toggle Pill */}
                <TouchableOpacity
                  style={[styles.cleanOuterwearToggle, requireOuterwear && styles.cleanOuterwearToggleActive]}
                  onPress={handleToggleOuterwear}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={requireOuterwear ? 'checkbox' : 'square-outline'}
                    size={18}
                    color={requireOuterwear ? colors.primary : colors.textSecondary}
                  />
                  <Text style={[styles.cleanOuterwearText, requireOuterwear && styles.cleanOuterwearTextActive]}>
                    חייב לכלול עליונית / ז'קט 🧥
                  </Text>
                </TouchableOpacity>

                {/* 6. Primary Action Submit Button */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleSubmit}
                  disabled={prompt.trim().length < 2 || loading}
                  style={[
                    styles.cleanSubmitButton,
                    (prompt.trim().length < 2 || loading) && styles.cleanSubmitButtonDisabled,
                  ]}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
                      <Text style={styles.cleanSubmitButtonText}>התאם לי לוק</Text>
                    </>
                  )}
                </TouchableOpacity>

              </ScrollView>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        ) : (
          // RESULTS SCREEN - Ultra-Clean, Garment-Focused
          <View style={{ flex: 1 }}>
            
            {/* Top Navigation Bar: Back / Edit Prompt */}
            <View style={styles.resultsNavBar}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={handleReset}
                activeOpacity={0.75}
              >
                <Ionicons name="arrow-forward" size={18} color={colors.textPrimary} />
                <Text style={styles.backButtonText}>שינוי בקשה</Text>
              </TouchableOpacity>

              <View style={styles.resultsBadgeContainer}>
                <Text style={styles.resultsTitleText}>הלוק המומלץ שלך ✨</Text>
              </View>

              <TouchableOpacity
                style={styles.refreshIconButton}
                onPress={handleShuffleAll}
                activeOpacity={0.75}
              >
                <Ionicons name="refresh" size={18} color={colors.primary} />
              </TouchableOpacity>
            </View>

            {/* Main Content Scroll View */}
            <ScrollView
              style={styles.mainScrollView}
              contentContainerStyle={styles.cleanResultsScrollContent}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.secondary]} />}
            >
              {loading ? (
                /* Loading State */
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={colors.secondary} />
                  <Text style={styles.loadingText}>בונה לוקים מותאמים אישית...</Text>
                </View>
              ) : outfits.length === 0 ? (
                /* Empty State */
                <View style={styles.emptyContainer}>
                  <View style={styles.emptyIconCircle}>
                    <Ionicons name="shirt-outline" size={48} color={colors.secondary} />
                  </View>
                  <Text style={styles.emptyTitle}>אין מספיק פריטים בארון</Text>
                  <Text style={styles.emptySubtitle}>
                    כדי לחשב המלצות לוקים, יש לוודא שיש לפחות 2 פריטים זמינים בארון.
                  </Text>
                  <TouchableOpacity
                    style={styles.reloadButton}
                    onPress={() => triggerPipelineForPrompt(prompt)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="refresh" size={16} color="#FFFFFF" />
                    <Text style={styles.reloadButtonText}>נסה שוב</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                /* Outfit Recommendation Showcase */
                <View style={styles.cleanResultsContainer}>
                  
                  {/* 1. Top Pagination Dots */}
                  {outfits.length > 1 ? (
                    <View style={styles.cleanPaginationRow}>
                      {outfits.map((_, idx) => (
                        <TouchableOpacity
                          key={idx}
                          onPress={() => setActiveOutfitIndex(idx)}
                          style={[styles.dot, idx === activeOutfitIndex && styles.activeDot]}
                          hitSlop={{ top: 20, bottom: 20, left: 15, right: 15 }}
                        />
                      ))}
                    </View>
                  ) : null}

                  {/* 2. Hero Magazine Collage Canvas (Bigger, cleaner focus on clothes) */}
                  {currentOutfit ? (
                    <OutfitCollageCanvas
                      items={currentOutfit.items}
                      templateType={currentOutfit.template_type}
                      onShuffleItem={handleShuffleItemSlot}
                      onPressItem={(item) => setSelectedGarment(item)}
                      shufflingCategory={shufflingCategory}
                    />
                  ) : null}

                  {/* 3. Action Toolbar (Directly under the outfit collage) */}
                  <OutfitActionToolbar
                    isFavorite={isCurrentOutfitFavorited()}
                    isWearingToday={wearingTodayIndex === activeOutfitIndex}
                    isLoggingWear={isLoggingWear}
                    userReaction={outfitReactions[activeOutfitIndex] || null}
                    onShuffleAll={handleShuffleAll}
                    onToggleFavorite={handleToggleFavorite}
                    onLogWearingToday={handleLogWearingToday}
                    onLike={handleLikeOutfit}
                    onDislike={handleDislikeOutfit}
                  />

                  {/* 4. Clean Stylist Rationale Card */}
                  <StylistRationaleCard
                    rationale={currentOutfit?.rationale}
                    matchScore={currentOutfit?.total_score || 0.85}
                  />
                </View>
              )}
            </ScrollView>
          </View>
        )}

        {/* Saved Outfit Detail Modal */}
        <Modal
          visible={selectedSavedOutfit !== null}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setSelectedSavedOutfit(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <TouchableOpacity
                  style={styles.modalCloseButton}
                  onPress={() => setSelectedSavedOutfit(null)}
                >
                  <Ionicons name="close" size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.modalTitle}>
                  {selectedSavedOutfit ? `${getMappedScorePercentage(selectedSavedOutfit.total_score)}% התאמה` : ''}
                </Text>
              </View>

              <ScrollView contentContainerStyle={styles.modalScroll}>
                {selectedSavedOutfit ? (
                  <>
                    {/* Full Styling Advice */}
                    <StylistRationaleCard
                      rationale={selectedSavedOutfit.rationale}
                      matchScore={selectedSavedOutfit.total_score}
                    />

                    {/* Outfit Collage */}
                    <OutfitCollageCanvas
                      items={selectedSavedOutfit.items}
                      templateType={selectedSavedOutfit.template_type}
                      onShuffleItem={undefined}
                      onPressItem={(item) => setSelectedGarment(item)}
                    />

                    {/* Remove Action Button in Modal */}
                    <TouchableOpacity
                      style={[styles.removeFavoriteButton, { marginTop: 24 }]}
                      activeOpacity={0.8}
                      onPress={() => {
                        if (selectedSavedOutfit) {
                          handleDeleteSavedOutfit(selectedSavedOutfit);
                          setSelectedSavedOutfit(null);
                        }
                      }}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.danger} style={{ marginLeft: 6 }} />
                      <Text style={styles.removeFavoriteText}>הסר מהמועדפים</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Garment ID Card Modal (תעודת זהות של פריט) */}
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
                style={styles.garmentModalClose}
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
                        resizeMode="contain"
                      />
                    ) : (
                      <View style={[styles.garmentColorPlaceholder, { backgroundColor: selectedGarment.color_hex || colors.border }]}>
                        <Ionicons name="shirt" size={44} color="#FFFFFF" />
                      </View>
                    )}
                  </View>

                  {/* Garment Name / Title */}
                  <Text style={styles.garmentModalName}>{selectedGarment.name}</Text>
                  
                  {/* Category Pill */}
                  <View style={styles.garmentCategoryBadge}>
                    <Text style={styles.garmentCategoryText}>
                      {getCategoryHebrew(selectedGarment.category)}
                    </Text>
                  </View>

                  {/* Details Grid */}
                  <View style={styles.garmentDetailsList}>
                    {/* Color Swatch */}
                    {selectedGarment.color_hex ? (
                      <View style={styles.garmentDetailRow}>
                        <Text style={styles.garmentDetailLabel}>צבע דומיננטי:</Text>
                        <View style={styles.garmentColorRow}>
                          <View style={[styles.garmentColorCircle, { backgroundColor: selectedGarment.color_hex }]} />
                          <Text style={styles.garmentDetailValue}>{selectedGarment.color_hex}</Text>
                        </View>
                      </View>
                    ) : null}

                    {/* Style Tags */}
                    {selectedGarment.style_tags && selectedGarment.style_tags.length > 0 ? (
                      <View style={styles.garmentDetailColumn}>
                        <Text style={styles.garmentDetailLabel}>תגיות וסגנון:</Text>
                        <View style={styles.garmentTagsRow}>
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
                      loggedGarmentIds.has(selectedGarment.id) && styles.garmentLogWearButtonActive,
                    ]}
                    activeOpacity={0.8}
                    disabled={loggedGarmentIds.has(selectedGarment.id) || loggingGarmentId === selectedGarment.id}
                    onPress={() => handleLogSingleGarmentWear(selectedGarment)}
                  >
                    {loggingGarmentId === selectedGarment.id ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons
                          name={loggedGarmentIds.has(selectedGarment.id) ? 'checkmark-circle' : 'shirt-outline'}
                          size={16}
                          color="#FFFFFF"
                          style={{ marginLeft: 6 }}
                        />
                        <Text style={styles.garmentLogWearButtonText}>
                          {loggedGarmentIds.has(selectedGarment.id) ? 'נלבש היום ✓' : 'סמן כנלבש היום'}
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
    backgroundColor: colors.background,
  },
  safeArea: {
    flex: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  header: {
    marginBottom: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  // Clean Minimalist Redesign Styles
  compactWeatherPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
    marginBottom: 16,
    gap: 6,
  },
  compactWeatherText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  compactWeatherEmoji: {
    fontSize: 14,
  },
  cleanHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  cleanMainTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  cleanSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
  },
  cleanSectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: 10,
  },
  cleanChipsContainer: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  cleanChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  cleanChipActive: {
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    borderColor: colors.primary,
  },
  cleanChipIcon: {
    fontSize: 14,
  },
  cleanChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  cleanChipTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  cleanInputContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
    position: 'relative',
  },
  cleanTextInput: {
    fontSize: 15,
    color: colors.textPrimary,
    textAlign: 'right',
    writingDirection: 'rtl',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  cleanClearButton: {
    position: 'absolute',
    left: 10,
    top: 10,
    padding: 4,
  },
  cleanOuterwearToggle: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#F9FAFB',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 8,
    marginBottom: 20,
  },
  cleanOuterwearToggleActive: {
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    borderColor: colors.primary,
  },
  cleanOuterwearText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  cleanOuterwearTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  cleanSubmitButton: {
    backgroundColor: colors.primary,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 14,
    width: '100%',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  cleanSubmitButtonDisabled: {
    backgroundColor: '#E5E7EB',
    shadowOpacity: 0,
    elevation: 0,
  },
  cleanSubmitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  resultsNavBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
    backgroundColor: colors.background,
  },
  backButton: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  resultsBadgeContainer: {
    alignItems: 'center',
  },
  resultsTitleText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  refreshIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cleanResultsScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
  },
  cleanResultsContainer: {
    width: '100%',
    alignItems: 'center',
  },
  cleanPaginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D1D5DB',
  },
  activeDot: {
    width: 22,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  mainScrollView: {
    flex: 1,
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
  resultsInner: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  titleContainer: {
    alignItems: 'flex-start',
    marginBottom: 14,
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
  segmentContainer: {
    flexDirection: 'row-reverse',
    backgroundColor: 'rgba(124, 62, 237, 0.05)',
    borderRadius: 12,
    padding: 4,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(124, 62, 237, 0.1)',
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeSegmentButton: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  activeSegmentText: {
    color: '#FFFFFF',
  },
  removeFavoriteButton: {
    backgroundColor: '#FFF5F5',
    borderColor: 'rgba(239, 68, 68, 0.2)',
    borderWidth: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 22,
    width: '100%',
    marginVertical: 16,
  },
  removeFavoriteText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
  },
  gridContainer: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 24,
  },
  gridCard: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  gridCardFooter: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  gridScoreLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  gridTrashButton: {
    padding: 6,
    backgroundColor: '#FFF5F5',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.1)',
  },
  miniCollage: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F9FAFB',
    gap: 2,
    padding: 2,
    justifyContent: 'center',
    alignContent: 'center',
  },
  miniItemImage: {
    width: '48%',
    height: '48%',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  miniItemImageHalf: {
    width: '100%',
    height: '48%',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  modalCloseButton: {
    padding: 4,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  modalScroll: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  // Garment ID Card Modal Styles (תעודת זהות של פריט)
  garmentModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    position: 'relative',
  },
  garmentModalClose: {
    position: 'absolute',
    top: 14,
    left: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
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
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    overflow: 'hidden',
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
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  garmentCategoryBadge: {
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  garmentCategoryText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  garmentDetailsList: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  garmentDetailRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  garmentDetailColumn: {
    alignItems: 'flex-end',
    width: '100%',
  },
  garmentDetailLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  garmentColorRow: {
    flexDirection: 'row-reverse',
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
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  garmentTagsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
    width: '100%',
  },
  garmentTagPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  garmentTagText: {
    fontSize: 11,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  garmentLogWearButton: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 40,
    width: '100%',
    marginTop: 14,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  garmentLogWearButtonActive: {
    backgroundColor: colors.success,
    shadowColor: colors.success,
  },
  garmentLogWearButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
