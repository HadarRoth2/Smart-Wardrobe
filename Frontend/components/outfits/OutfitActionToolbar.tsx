import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import { useLanguage } from '@/context/LanguageContext';

interface OutfitActionToolbarProps {
  isFavorite?: boolean;
  isWearingToday?: boolean;
  isLoggingWear?: boolean;
  userReaction?: 'like' | 'dislike' | null;
  onShuffleAll?: () => void;
  onToggleFavorite?: () => void;
  onLogWearingToday?: () => void;
  onLike?: () => void;
  onDislike?: () => void;
}

export const OutfitActionToolbar: React.FC<OutfitActionToolbarProps> = ({
  isFavorite = false,
  isWearingToday = false,
  isLoggingWear = false,
  userReaction = null,
  onShuffleAll,
  onToggleFavorite,
  onLogWearingToday,
  onLike,
  onDislike,
}) => {
  const { t, flexDirection } = useLanguage();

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

  const handleLikePress = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // ignore
    }
    if (onLike) onLike();
  };

  const handleDislikePress = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // ignore
    }
    if (onDislike) onDislike();
  };

  return (
    <View style={styles.toolbarContainer}>
      {/* 1. Quick Feedback Actions Row (4 Equal Icon Buttons) */}
      <View style={[styles.secondaryRow, { flexDirection }]}>
        {/* Shuffle All Icon Button */}
        <TouchableOpacity
          style={styles.actionIconButton}
          activeOpacity={0.75}
          onPress={handleShufflePress}
        >
          <Ionicons name="refresh-outline" size={20} color={colors.textPrimary} />
        </TouchableOpacity>

        {/* Like Icon Button */}
        <TouchableOpacity
          style={[
            styles.actionIconButton,
            userReaction === 'like' && styles.activeLikeButton,
          ]}
          activeOpacity={0.75}
          onPress={handleLikePress}
        >
          <Ionicons
            name={userReaction === 'like' ? 'thumbs-up' : 'thumbs-up-outline'}
            size={19}
            color={userReaction === 'like' ? '#10B981' : colors.textPrimary}
          />
        </TouchableOpacity>

        {/* Dislike Icon Button */}
        <TouchableOpacity
          style={[
            styles.actionIconButton,
            userReaction === 'dislike' && styles.activeDislikeButton,
          ]}
          activeOpacity={0.75}
          onPress={handleDislikePress}
        >
          <Ionicons
            name={userReaction === 'dislike' ? 'thumbs-down' : 'thumbs-down-outline'}
            size={19}
            color={userReaction === 'dislike' ? colors.danger : colors.textPrimary}
          />
        </TouchableOpacity>

        {/* Favorite / Save Icon Button */}
        <TouchableOpacity
          style={[
            styles.actionIconButton,
            isFavorite && styles.activeFavoriteButton,
          ]}
          activeOpacity={0.75}
          onPress={handleFavoritePress}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={19}
            color={isFavorite ? colors.danger : colors.textPrimary}
          />
        </TouchableOpacity>
      </View>

      {/* 2. Primary "Wearing Today" Action Button */}
      <TouchableOpacity
        style={[
          styles.primaryActionButton,
          { flexDirection },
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
              {isWearingToday ? `✓ ${t.outfits.toolbar.wornSuccess}` : t.outfits.toolbar.woreThisToday}
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  toolbarContainer: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 16,
    gap: 10,
  },
  secondaryRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  actionIconButton: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  activeLikeButton: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  activeDislikeButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  activeFavoriteButton: {
    borderColor: 'rgba(239, 68, 68, 0.4)',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
  },
  primaryActionButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    backgroundColor: colors.primary,
    borderRadius: 23,
    paddingHorizontal: 16,
    gap: 8,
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
    marginHorizontal: 2,
  },
  primaryActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
