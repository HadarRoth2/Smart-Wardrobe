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
    <View style={styles.dockContainer}>
      {/* 1. Primary "Wearing Today" Action Button (Full Width Line) */}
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
          <ActivityIndicator size="small" color="#FAF6EE" />
        ) : (
          <>
            <Ionicons
              name={isWearingToday ? 'checkmark-circle' : 'shirt'}
              size={17}
              color="#FAF6EE"
              style={styles.primaryIcon}
            />
            <Text style={styles.primaryActionText} numberOfLines={1}>
              {isWearingToday ? `✓ ${t.outfits.toolbar.wornSuccess}` : t.outfits.toolbar.woreThisToday}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* 2. Secondary Icon Actions Centered Below */}
      <View style={[styles.iconGroup, { flexDirection }]}>
        {/* Shuffle All Icon Button */}
        {onShuffleAll ? (
          <TouchableOpacity
            style={styles.actionIconButton}
            activeOpacity={0.75}
            onPress={handleShufflePress}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name="refresh-outline" size={18} color="#786F66" />
          </TouchableOpacity>
        ) : null}

        {/* Like Icon Button */}
        <TouchableOpacity
          style={[
            styles.actionIconButton,
            userReaction === 'like' && styles.activeLikeButton,
          ]}
          activeOpacity={0.75}
          onPress={handleLikePress}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Ionicons
            name={userReaction === 'like' ? 'thumbs-up' : 'thumbs-up-outline'}
            size={18}
            color={userReaction === 'like' ? '#4A6B53' : '#786F66'}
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
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Ionicons
            name={userReaction === 'dislike' ? 'thumbs-down' : 'thumbs-down-outline'}
            size={18}
            color={userReaction === 'dislike' ? '#DC2626' : '#786F66'}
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
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={18}
            color={isFavorite ? '#DC2626' : '#786F66'}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  dockContainer: {
    width: '94%',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
    marginBottom: 6,
  },
  primaryActionButton: {
    width: '100%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#9E5A38',
    borderRadius: 22,
    paddingHorizontal: 16,
    gap: 8,
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 2,
  },
  activeWearingButton: {
    backgroundColor: '#4A6B53',
    shadowColor: '#4A6B53',
  },
  disabledWearingButton: {
    opacity: 0.7,
  },
  primaryIcon: {
    marginHorizontal: 2,
  },
  primaryActionText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 14,
    fontWeight: '700',
    color: '#FAF6EE',
  },
  iconGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  actionIconButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 21,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  activeLikeButton: {
    backgroundColor: '#EEF4F0',
    borderColor: 'rgba(74, 107, 83, 0.4)',
  },
  activeDislikeButton: {
    backgroundColor: '#FDF2F2',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  activeFavoriteButton: {
    backgroundColor: '#FDF2F2',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
});
