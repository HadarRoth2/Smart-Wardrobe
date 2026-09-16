import React, { useEffect, useRef, useMemo } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  Animated,
  Easing,
  Dimensions,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { ClothingItem } from '@/services/clothesApi';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CARD_WIDTH = 105;
const CARD_HEIGHT = 125;
const CARD_GAP = 14;
const ITEM_STRIDE = CARD_WIDTH + CARD_GAP;

interface WardrobeConveyorProps {
  items: ClothingItem[];
  onPressItem?: (item: ClothingItem) => void;
  speedMsPerItem?: number;
}

export const WardrobeConveyor: React.FC<WardrobeConveyorProps> = ({
  items,
  onPressItem,
  speedMsPerItem = 3500,
}) => {
  const animatedValue = useRef(new Animated.Value(0)).current;

  // Fallback placeholder items when wardrobe is empty or has very few items
  const displayItems = useMemo(() => {
    if (items && items.length > 0) {
      return items;
    }
    // Chic placeholder silhouette items
    return [
      { id: 'ph-1', name: 'Top', category: 'tops', image_url: '', is_in_closet: true, color_hex: '#1E293B', season: 'all', created_at: '', user_id: '' },
      { id: 'ph-2', name: 'Jacket', category: 'outerwear', image_url: '', is_in_closet: true, color_hex: '#334155', season: 'all', created_at: '', user_id: '' },
      { id: 'ph-3', name: 'Pants', category: 'bottoms', image_url: '', is_in_closet: true, color_hex: '#0F172A', season: 'all', created_at: '', user_id: '' },
      { id: 'ph-4', name: 'Shoes', category: 'shoes', image_url: '', is_in_closet: true, color_hex: '#475569', season: 'all', created_at: '', user_id: '' },
      { id: 'ph-5', name: 'Dress', category: 'one_piece', image_url: '', is_in_closet: true, color_hex: '#64748B', season: 'all', created_at: '', user_id: '' },
    ] as ClothingItem[];
  }, [items]);

  // Ensure the base sequence is wide enough (at least screen width) before duplicating
  const baseSequence = useMemo(() => {
    let list = [...displayItems];
    while (list.length * ITEM_STRIDE < SCREEN_WIDTH * 1.5) {
      list = [...list, ...displayItems];
    }
    return list;
  }, [displayItems]);

  const sequenceWidth = baseSequence.length * ITEM_STRIDE;

  // Duplicate sequence twice for seamless infinite wrapping
  const loopedItems = useMemo(() => {
    return [...baseSequence, ...baseSequence, ...baseSequence];
  }, [baseSequence]);

  useEffect(() => {
    animatedValue.setValue(0);

    const animationDuration = baseSequence.length * speedMsPerItem;

    const loopAnimation = Animated.loop(
      Animated.timing(animatedValue, {
        toValue: -sequenceWidth,
        duration: animationDuration,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    loopAnimation.start();

    return () => {
      loopAnimation.stop();
    };
  }, [animatedValue, sequenceWidth, baseSequence.length, speedMsPerItem]);

  const handleCardPress = (item: ClothingItem) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync();
    }
    if (onPressItem) {
      onPressItem(item);
    }
  };

  const getPlaceholderIcon = (category?: string): keyof typeof Ionicons.glyphMap => {
    const c = (category || '').toLowerCase();
    if (c.includes('bottom') || c.includes('pant') || c.includes('skirt')) return 'browsers-outline';
    if (c.includes('shoe')) return 'footsteps-outline';
    if (c.includes('outer') || c.includes('jacket')) return 'layers-outline';
    return 'shirt-outline';
  };

  return (
    <View style={styles.conveyorContainer}>
      {/* Smooth Edge Fade Masks */}
      <LinearGradient
        colors={['#FAF6EE', 'rgba(250, 246, 238, 0)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.gradientLeft}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['rgba(250, 246, 238, 0)', '#FAF6EE']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.gradientRight}
        pointerEvents="none"
      />

      <Animated.View
        style={[
          styles.track,
          {
            transform: [{ translateX: animatedValue }],
          },
        ]}
      >
        {loopedItems.map((item, index) => {
          const hasImage = !!item.image_url;

          return (
            <TouchableOpacity
              key={`${item.id}-${index}`}
              style={styles.card}
              activeOpacity={0.8}
              onPress={() => handleCardPress(item)}
            >
              {hasImage ? (
                <Image
                  source={{ uri: item.image_url }}
                  style={styles.garmentImage}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                  priority="high"
                  transition={150}
                />
              ) : (
                <View style={styles.placeholderContainer}>
                  <Ionicons
                    name={getPlaceholderIcon(item.category)}
                    size={38}
                    color="#A8A29E"
                  />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  conveyorContainer: {
    height: CARD_HEIGHT + 20,
    width: '100%',
    overflow: 'hidden',
    justifyContent: 'center',
    marginVertical: 6,
    position: 'relative',
  },
  gradientLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 42,
    zIndex: 10,
  },
  gradientRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 42,
    zIndex: 10,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    marginRight: CARD_GAP,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2B2520',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  garmentImage: {
    width: '100%',
    height: '100%',
  },
  placeholderContainer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F1E7',
    borderRadius: 16,
  },
});
