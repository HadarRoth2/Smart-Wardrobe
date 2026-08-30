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
import { colors } from '@/constants/colors';
import { apiClient } from '@/services/apiClient';
import { WeatherWidget } from '@/components/WeatherWidget';
import { getCurrentCoordinates, getCityFromCoordinates } from '@/services/locationService';
import {
  generateRecommendations,
  OutfitRecommendation,
  shuffleOutfitSlot,
  toggleFavoriteOutfit,
  getFavoriteOutfits,
} from '@/services/recommendationApi';
import { OutfitCollageCanvas } from '@/components/outfits/OutfitCollageCanvas';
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
  occasion: string;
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
  const [toastText, setToastText] = useState<string | null>(null);
  const [requireOuterwear, setRequireOuterwear] = useState(false);
  const [shufflingCategory, setShufflingCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'recommended' | 'saved'>('recommended');
  const [dbFavorites, setDbFavorites] = useState<any[]>([]);
  const [selectedSavedOutfit, setSelectedSavedOutfit] = useState<OutfitRecommendation | null>(null);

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
        setOutfits(recData.outfits);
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
          setOutfits(data.outfits);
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

  const handleLogWearingToday = () => {
    if (wearingTodayIndex === activeOutfitIndex) {
      setWearingTodayIndex(null);
      showToast('הסרת את הבחירה להיום');
    } else {
      setWearingTodayIndex(activeOutfitIndex);
      showToast('נרשם: הלוק נבחר להיום! 👕');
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

  const translateLayer = (layer: string) => {
    switch (layer) {
      case 'single_layer':
        return 'שכבה בודדת (חם בחוץ)';
      case 'light_layer':
        return 'שכבות קלות (נעים / קריר)';
      case 'heavy_layer':
        return 'שכבות כבדות (קר / גשום)';
      default:
        return layer;
    }
  };

  const renderFormalityStars = (level: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Ionicons
          key={i}
          name={i <= level ? 'star' : 'star-outline'}
          size={16}
          color="#D97706"
          style={{ marginHorizontal: 2 }}
        />
      );
    }
    return <View style={styles.starsRow}>{stars}</View>;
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
          // INPUT STYLING FORM SCREEN (Epic 1)
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.keyboardAvoid}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                <View style={styles.card}>
                  <View style={styles.header}>
                    <Text style={styles.title}>סטייליסט אישי חכם 🪄</Text>
                    <Text style={styles.subtitle}>
                      הקלידי מה בא לך ללבוש או לאיזה אירוע את הולכת, ואנו נתאים לך את הלוק המושלם לפי סגנון ומזג האוויר בחוץ.
                    </Text>
                  </View>

                  {/* Weather Status Widget */}
                  <WeatherWidget
                    status={locationStatus}
                    cityName={cityName}
                    temp={temp}
                    weatherCode={weatherCode}
                  />

                  {/* Quick-Suggestion Chips */}
                  <Text style={styles.sectionLabel}>הצעות מהירות:</Text>
                  <View style={styles.chipsContainer}>
                    {SUGGESTIONS.map((item, idx) => (
                      <TouchableOpacity
                        key={idx}
                        activeOpacity={0.7}
                        onPress={() => handleChipPress(idx, item.text)}
                        style={[
                          styles.chip,
                          selectedChipIndex === idx && styles.chipActive,
                        ]}
                      >
                        <Text style={styles.chipText}>
                          {item.icon} {item.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Multiline Text Prompt Input */}
                  <View style={styles.inputContainer}>
                    <TextInput
                      multiline
                      numberOfLines={4}
                      value={prompt}
                      onChangeText={handleInputChange}
                      placeholder="מה בא לך ללבוש היום? למשל: הולכת לפגישה חשובה וקצת קריר בחוץ..."
                      placeholderTextColor={colors.textSecondary}
                      style={styles.textInput}
                    />
                    {prompt.length > 0 && (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={handleClear}
                        style={styles.clearButton}
                      >
                        <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Primary Submit Action Control */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleSubmit}
                    disabled={prompt.trim().length < 2 || loading}
                    style={[
                      styles.submitButton,
                      (prompt.trim().length < 2 || loading) && styles.submitButtonDisabled,
                    ]}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="sparkles" size={18} color="#FFFFFF" style={styles.submitIcon} />
                        <Text style={styles.submitButtonText}>התאם לי לוק</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        ) : (
          // RESULTS SCREEN (Epic 2 results UI + Epic 1 weather overlays)
          <View style={{ flex: 1 }}>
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
                value={prompt}
                onChangeText={setPrompt}
                onSubmitEditing={() => triggerPipelineForPrompt(prompt)}
                returnKeyType="search"
              />
              {prompt ? (
                <TouchableOpacity
                  onPress={() => {
                    setPrompt('');
                    handleReset();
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
                  const isActive = prompt === shortcut;
                  return (
                    <TouchableOpacity
                      key={shortcut}
                      style={[styles.pillButton, isActive && styles.activePillButton]}
                      onPress={() => triggerPipelineForPrompt(shortcut)}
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
                /* Outfit Recommendation Cards & Carousel */
                <View style={styles.resultsInner}>
                  
                  {/* Local Weather Details Overlay (Epic 1) */}
                  {(result.weather || result.styling_context.weather_source_applied === 'user_explicit_override') && (
                    <View style={styles.weatherCard}>
                      {result.styling_context.weather_source_applied === 'user_explicit_override' ? (
                        // Case A: User Explicit Override (Irrelevant local GPS details are hidden)
                        <View style={styles.weatherCardOverride}>
                          <View style={styles.weatherOverrideHeader}>
                            <Ionicons 
                              name={
                                result.styling_context.inferred_temperature_feeling === 'freezing' || 
                                result.styling_context.inferred_temperature_feeling === 'cold'
                                  ? 'snow-outline'
                                  : result.styling_context.inferred_temperature_feeling === 'hot' || 
                                    result.styling_context.inferred_temperature_feeling === 'warm'
                                    ? 'sunny-outline'
                                    : 'partly-sunny-outline'
                              } 
                              size={24} 
                              color="#D97706" 
                              style={{ marginLeft: 8 }}
                            />
                            <Text style={styles.weatherCardTitle}>התאמה אישית למזג אוויר מבוקש</Text>
                          </View>
                          <Text style={styles.weatherCardText}>
                            {result.weather_display_note_he}
                          </Text>
                          <Text style={styles.weatherCardSubText}>
                            הלוק הותאם לפי תנאי מזג האוויר שציינת בבקשה ולא לפי מיקומך הנוכחי.
                          </Text>
                        </View>
                      ) : (
                        // Case B: GPS Weather (Live or Forecast)
                        <View>
                          <Text style={styles.weatherCardTitle}>
                            {result.styling_context.weather_source_applied === 'gps_forecast_weather' 
                              ? '☀️ נתוני תחזית מזג האוויר:' 
                              : '☀️ נתוני מזג האוויר במיקומך:'}
                          </Text>
                          <View style={styles.weatherDetails}>
                            {result.weather && (
                              <Text style={styles.weatherTemp}>{Math.round(result.weather.temperature)}°C</Text>
                            )}
                            <View style={styles.weatherMetrics}>
                              {result.weather && (
                                <>
                                  <Text style={styles.weatherMetricText}>טמפ' מורגשת: {Math.round(result.weather.apparent_temperature)}°C</Text>
                                  <Text style={styles.weatherMetricText}>גשם: {result.weather.is_rainy ? 'כן 🌧️' : 'לא ☀️'}</Text>
                                </>
                              )}
                              <Text style={[styles.weatherMetricText, { color: '#B45309', marginTop: 4, fontWeight: '700' }]}>
                                {result.weather_display_note_he}
                              </Text>
                            </View>
                          </View>
                        </View>
                      )}
                    </View>
                  )}

                  {/* Summary Text (Hebrew translation by LLM - Epic 1) */}
                  <View style={styles.summaryCard}>
                    <View style={styles.summaryHeader}>
                      <Text style={styles.summaryLabel}>כוונת הסטיילינג שנמצאה:</Text>
                    </View>
                    <Text style={styles.summaryText}>
                      {result.styling_context.extracted_summary_he}
                    </Text>

                    <View style={styles.divider} />

                    {/* Extracted Context Elements */}
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>🧥 שכבת לבוש:</Text>
                      <Text style={styles.detailValue}>{translateLayer(result.styling_context.layer_constraints)}</Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>👔 רמת רשמיות:</Text>
                      <View style={styles.starAlign}>
                        {renderFormalityStars(result.styling_context.formality_level)}
                      </View>
                    </View>

                    {/* Preferred and Avoided Colors */}
                    <View style={styles.colorSection}>
                      <Text style={styles.colorSectionLabel}>🎨 צבעים מועדפים:</Text>
                      <View style={styles.tagsRow}>
                        {result.styling_context.preferred_colors.length > 0 ? (
                          result.styling_context.preferred_colors.map((color, idx) => (
                            <View key={idx} style={styles.tag}>
                              <Text style={styles.tagText}>{color}</Text>
                            </View>
                          ))
                        ) : (
                          <Text style={styles.emptyText}>ללא העדפה מוגדרת</Text>
                        )}
                      </View>
                    </View>

                    <View style={styles.colorSection}>
                      <Text style={styles.colorSectionLabel}>🚫 צבעים להימנעות:</Text>
                      <View style={styles.tagsRow}>
                        {result.styling_context.avoid_colors.length > 0 ? (
                          result.styling_context.avoid_colors.map((color, idx) => (
                            <View key={idx} style={[styles.tag, styles.tagAvoid]}>
                              <Text style={[styles.tagText, styles.tagTextAvoid]}>{color}</Text>
                            </View>
                          ))
                        ) : (
                          <Text style={styles.emptyText}>ללא מגבלת צבע</Text>
                        )}
                      </View>
                    </View>
                  </View>

                  {/* Pagination Dots Header */}
                  {outfits.length > 1 ? (
                    <View style={styles.paginationRow}>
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
                      shufflingCategory={shufflingCategory}
                    />
                  ) : null}

                  {/* 3. Action Toolbar */}
                  <OutfitActionToolbar
                    isFavorite={isCurrentOutfitFavorited()}
                    isWearingToday={wearingTodayIndex === activeOutfitIndex}
                    onShuffleAll={handleShuffleAll}
                    onToggleFavorite={handleToggleFavorite}
                    onLogWearingToday={handleLogWearingToday}
                  />

                  {/* Start Over / Reset Control */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleReset}
                    style={styles.resetButton}
                  >
                    <Ionicons name="refresh-outline" size={18} color={colors.textPrimary} style={styles.submitIcon} />
                    <Text style={styles.resetButtonText}>התחל מחדש</Text>
                  </TouchableOpacity>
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
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: 10,
  },
  chipsContainer: {
    flexDirection: 'row-reverse', // RTL alignment
    flexWrap: 'wrap',
    marginBottom: 20,
    gap: 8,
  },
  chip: {
    backgroundColor: '#F3F4F6',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chipActive: {
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
    borderColor: colors.secondary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  inputContainer: {
    position: 'relative',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: '#FAFAFA',
    marginBottom: 20,
  },
  textInput: {
    fontSize: 14,
    color: colors.textPrimary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    paddingLeft: 36, // leave room for clear button
    textAlign: 'right', // RTL text entry
    minHeight: 100,
    textAlignVertical: 'top',
  },
  clearButton: {
    position: 'absolute',
    left: 10,
    top: 10,
  },
  submitButton: {
    backgroundColor: colors.secondary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    width: '100%',
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonDisabled: {
    backgroundColor: '#D1D5DB',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitIcon: {
    marginRight: 6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  starsRow: {
    flexDirection: 'row-reverse',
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
  resultsInner: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  weatherCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 6,
    elevation: 1,
  },
  weatherCardOverride: {
    alignItems: 'flex-end',
  },
  weatherOverrideHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: 8,
  },
  weatherCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    textAlign: 'right',
  },
  weatherCardText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#B45309',
    textAlign: 'right',
    marginBottom: 4,
  },
  weatherCardSubText: {
    fontSize: 12,
    color: '#D97706',
    textAlign: 'right',
    lineHeight: 16,
  },
  weatherDetails: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  weatherTemp: {
    fontSize: 32,
    fontWeight: '800',
    color: '#B45309',
  },
  weatherMetrics: {
    alignItems: 'flex-end',
  },
  weatherMetricText: {
    fontSize: 12,
    color: '#D97706',
    marginBottom: 2,
  },
  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 16,
  },
  summaryHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
  },
  summaryText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'right',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 14,
  },
  detailRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  starAlign: {
    alignItems: 'flex-end',
  },
  colorSection: {
    marginTop: 12,
    alignItems: 'flex-end',
  },
  colorSectionLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  tagsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.2)',
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  tagAvoid: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
  },
  tagTextAvoid: {
    color: '#DC2626',
  },
  emptyText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  resetButton: {
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    width: '100%',
    marginTop: 16,
  },
  resetButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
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
});
