import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';

interface OutfitActionToolbarProps {
  isFavorite?: boolean;
  isWearingToday?: boolean;
  isLoggingWear?: boolean;
  onShuffleAll?: () => void;
  onToggleFavorite?: () => void;
  onLogWearingToday?: () => void;
}

export const OutfitActionToolbar: React.FC<OutfitActionToolbarProps> = ({
  isFavorite = false,
  isWearingToday = false,
  isLoggingWear = false,
  onShuffleAll,
  onToggleFavorite,
  onLogWearingToday,
}) => {
  const handleFavoritePress = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // ignore
    }
    if (onToggleFavorite) onToggleFavorite();
  };

  const handleWearingTodayPress = () => {
    if (isWearingToday || isLoggingWear) return;
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // ignore
    }
    if (onLogWearingToday) onLogWearingToday();
  };

  const handleShufflePress = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // ignore
    }
    if (onShuffleAll) onShuffleAll();
  };

  return (
    <View style={styles.toolbarContainer}>
      {/* 1. Shuffle / Regenerate Action Button */}
      <TouchableOpacity
        style={styles.secondaryActionButton}
        activeOpacity={0.75}
        onPress={handleShufflePress}
      >
        <Ionicons name="refresh-outline" size={18} color={colors.textPrimary} />
        <Text style={styles.secondaryActionText}>ערבב לוק</Text>
      </TouchableOpacity>

      {/* 2. Save to Favorites Action Button */}
      <TouchableOpacity
        style={[styles.secondaryActionButton, isFavorite && styles.activeFavoriteButton]}
        activeOpacity={0.75}
        onPress={handleFavoritePress}
      >
        <Ionicons
          name={isFavorite ? 'heart' : 'heart-outline'}
          size={18}
          color={isFavorite ? colors.danger : colors.textPrimary}
        />
        <Text style={[styles.secondaryActionText, isFavorite && styles.activeFavoriteText]}>
          {isFavorite ? 'שמור' : 'מועדף'}
        </Text>
      </TouchableOpacity>

      {/* 3. Primary "Wearing Today" Action Button */}
      <TouchableOpacity
        style={[
          styles.primaryActionButton,
          isWearingToday && styles.activeWearingButton,
          isLoggingWear && styles.disabledWearingButton,
        ]}
        activeOpacity={0.8}
        disabled={isWearingToday || isLoggingWear}
        onPress={handleWearingTodayPress}
      >
        {isLoggingWear ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <>
            <Ionicons
              name={isWearingToday ? 'checkmark-circle' : 'shirt'}
              size={18}
              color="#FFFFFF"
              style={styles.primaryIcon}
            />
            <Text style={styles.primaryActionText}>
              {isWearingToday ? 'נלבש היום ✓' : 'לבשתי היום'}
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  toolbarContainer: {
    flexDirection: 'row-reverse', // RTL alignment
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 16,
  },
  secondaryActionButton: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    backgroundColor: colors.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  activeFavoriteButton: {
    borderColor: 'rgba(239, 68, 68, 0.3)',
    backgroundColor: colors.dangerLight,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  activeFavoriteText: {
    color: colors.danger,
  },
  primaryActionButton: {
    flex: 1.3,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    backgroundColor: colors.primary,
    borderRadius: 22,
    paddingHorizontal: 12,
    gap: 6,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  activeWearingButton: {
    backgroundColor: colors.success,
    shadowColor: colors.success,
  },
  disabledWearingButton: {
    opacity: 0.7,
  },
  primaryIcon: {
    marginLeft: 2,
  },
  primaryActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
