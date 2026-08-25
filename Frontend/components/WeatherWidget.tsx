import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
import { getCurrentCoordinates, getCityFromCoordinates } from '@/services/locationService';

interface WeatherWidgetProps {
  onLocationResolved: (coords: { latitude: number; longitude: number } | null) => void;
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({ onLocationResolved }) => {
  const [status, setStatus] = useState<'loading' | 'resolved' | 'denied' | 'error'>('loading');
  const [cityName, setCityName] = useState<string | null>(null);
  const [temp, setTemp] = useState<number | null>(null);
  const [weatherCode, setWeatherCode] = useState<number | null>(null);

  useEffect(() => {
    async function resolveLocation() {
      try {
        const resolvedCoords = await getCurrentCoordinates();
        if (resolvedCoords) {
          // 1. Resolve city name
          const city = await getCityFromCoordinates(resolvedCoords.latitude, resolvedCoords.longitude);
          setCityName(city);

          // 2. Fetch live temperature and weather code from Open-Meteo
          try {
            const response = await fetch(
              `https://api.open-meteo.com/v1/forecast?latitude=${resolvedCoords.latitude}&longitude=${resolvedCoords.longitude}&current=temperature_2m,weather_code`
            );
            if (response.ok) {
              const data = await response.json();
              if (data.current) {
                setTemp(Math.round(data.current.temperature_2m));
                setWeatherCode(data.current.weather_code);
              }
            }
          } catch (weatherErr) {
            console.warn('WeatherWidget: Failed to fetch live weather code:', weatherErr);
          }

          setStatus('resolved');
          onLocationResolved(resolvedCoords);
        } else {
          setStatus('denied');
          onLocationResolved(null);
        }
      } catch (err) {
        setStatus('error');
        onLocationResolved(null);
      }
    }

    resolveLocation();
  }, []);

  const getWeatherIcon = (code: number | null): any => {
    if (code === null) return 'location-outline';
    if (code === 0) return 'sunny-outline';
    if ([1, 2, 3].includes(code)) return 'partly-sunny-outline';
    if ([45, 48].includes(code)) return 'cloud-outline';
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rainy-outline';
    if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow-outline';
    if ([95, 96, 99].includes(code)) return 'thunderstorm-outline';
    return 'cloudy-outline';
  };

  return (
    <View style={styles.container}>
      {status === 'loading' && (
        <View style={styles.row}>
          <ActivityIndicator size="small" color={colors.secondary} style={styles.icon} />
          <Text style={styles.text}>מאתר מיקום נוכחי עבור התאמת מזג אוויר...</Text>
        </View>
      )}
      {status === 'resolved' && (
        <View style={styles.row}>
          <Ionicons name={getWeatherIcon(weatherCode)} size={22} color={colors.secondary} style={styles.icon} />
          <View style={styles.textContainer}>
            <Text style={[styles.text, { color: colors.secondary }]}>
              מיקום סונכרן!
            </Text>
            <Text style={styles.subText}>
              עיר מזוהה: {cityName ?? 'מיקום נוכחי'} 📍 {temp !== null ? `(${temp}°C)` : ''}
            </Text>
          </View>
        </View>
      )}
      {status === 'denied' && (
        <View style={styles.row}>
          <Ionicons name="location-outline" size={18} color={colors.danger} style={styles.icon} />
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            הרשאת מיקום כבויה. המלצות הלבוש יהיו ללא התאמת מזג אוויר.
          </Text>
        </View>
      )}
      {status === 'error' && (
        <View style={styles.row}>
          <Ionicons name="warning-outline" size={18} color={colors.warning} style={styles.icon} />
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            קבלת מיקום נכשלה. המלצות לבוש רגילות.
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 6,
    elevation: 1,
  },
  row: {
    flexDirection: 'row-reverse', // RTL support for Hebrew layout
    alignItems: 'center',
  },
  icon: {
    marginLeft: 10,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
    lineHeight: 18,
  },
  textContainer: {
    flex: 1,
    alignItems: 'flex-end', // Align text elements to the right for RTL
  },
  subText: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: 'right',
  },
});
