import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
import { apiClient } from '@/services/apiClient';
import { WeatherWidget } from '@/components/WeatherWidget';
import { getCurrentCoordinates, getCityFromCoordinates } from '@/services/locationService';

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
  const [result, setResult] = useState<ParseContextResponse | null>(null);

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
    setSelectedChipIndex(null);
  };

  const handleClear = () => {
    setPrompt('');
    setSelectedChipIndex(null);
  };

  const handleSubmit = async () => {
    if (prompt.trim().length < 2) return;

    setLoading(true);
    Keyboard.dismiss();

    try {
      const response = await apiClient('/api/recommendations/parse-context', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: prompt,
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
        }),
      });

      if (!response.ok) {
        throw new Error('API server returned error status');
      }

      const data: ParseContextResponse = await response.json();
      setResult(data);
    } catch (err: any) {
      console.error('OutfitsScreen: Submit failed:', err);
      Alert.alert(
        'שגיאת תקשורת',
        'לא הצלחנו להתחבר לשרת הסטיילינג. אנא ודאי שהשרת רץ וחיבור הרשת תקין.',
        [{ text: 'אישור' }]
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setPrompt('');
    setSelectedChipIndex(null);
  };

  const translateLayer = (layer: string) => {
    switch (layer) {
      case 'heavy_layer':
        return 'מעיל / שכבה כבדה ❄️';
      case 'light_layer':
        return 'עליונית קלה / סוודר 🧥';
      case 'single_layer':
        return 'שכבה אחת קצרה 👕';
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
          color={colors.warning}
          style={{ marginHorizontal: 2 }}
        />
      );
    }
    return <View style={styles.starsRow}>{stars}</View>;
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoid}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
              {!result ? (
                // INPUT STYLING FORM SCREEN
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
              ) : (
                // SUCCESS STYLING RECOMMENDATION RESULTS SCREEN
                <View style={styles.card}>
                  <View style={styles.resultHeader}>
                    <View style={styles.iconBackground}>
                      <Ionicons name="shirt-outline" size={40} color={colors.secondary} />
                    </View>
                    <Text style={styles.resultTitle}>ניתוח סגנון אומץ! 💫</Text>
                  </View>

                  {/* Summary Text (Hebrew translation by LLM) */}
                  <View style={styles.summaryContainer}>
                    <Text style={styles.summaryLabel}>כוונת הסטיילינג שנמצאה:</Text>
                    <Text style={styles.summaryText}>
                      {result.styling_context.extracted_summary_he}
                    </Text>
                  </View>

                  {/* Extracted Context Elements */}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailValue}>{translateLayer(result.styling_context.layer_constraints)}</Text>
                    <Text style={styles.detailLabel}>🧥 שכבת לבוש:</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <View style={styles.starAlign}>
                      {renderFormalityStars(result.styling_context.formality_level)}
                    </View>
                    <Text style={styles.detailLabel}>👔 רמת רשמיות:</Text>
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

                  {/* Local Weather Details Overlay */}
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

                  {/* Reset Control */}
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
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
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
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  resultHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconBackground: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(124, 62, 237, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  summaryContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: 6,
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'right',
    lineHeight: 20,
  },
  detailRow: {
    flexDirection: 'row', // keeps key-value pairs inline
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  starAlign: {
    alignItems: 'flex-start',
  },
  starsRow: {
    flexDirection: 'row',
  },
  colorSection: {
    marginTop: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingBottom: 16,
  },
  colorSectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: 10,
  },
  tagsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    backgroundColor: 'rgba(37, 99, 235, 0.06)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(37, 99, 235, 0.12)',
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  tagAvoid: {
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
    borderColor: 'rgba(239, 68, 68, 0.12)',
  },
  tagTextAvoid: {
    color: colors.danger,
  },
  emptyText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'right',
    fontStyle: 'italic',
  },
  weatherCard: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FEF3C7',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    marginBottom: 24,
  },
  weatherCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#D97706',
    textAlign: 'right',
  },
  weatherDetails: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  weatherTemp: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  weatherMetrics: {
    alignItems: 'flex-end',
  },
  weatherMetricText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  weatherCardOverride: {
    alignItems: 'flex-end',
  },
  weatherOverrideHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: 8,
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
  },
  resetButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
