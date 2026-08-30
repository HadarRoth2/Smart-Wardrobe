import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
import { OutfitItem } from '@/services/recommendationApi';

interface OutfitCollageCanvasProps {
  items: OutfitItem[];
  templateType: string;
  onShuffleItem?: (category: string, currentItemId: string) => void;
  shufflingCategory?: string | null;
}

export const OutfitCollageCanvas: React.FC<OutfitCollageCanvasProps> = ({
  items,
  templateType,
  onShuffleItem,
  shufflingCategory,
}) => {
  // Helper to categorize item by category type
  const getItemByCategory = (catKey: string): OutfitItem | undefined => {
    return items.find((item) => {
      const cat = (item.category || '').toLowerCase();
      if (catKey === 'tops') return cat === 'tops' || cat === 'top' || cat === 'shirt';
      if (catKey === 'bottoms') return cat === 'bottoms' || cat === 'bottom' || cat === 'pants' || cat === 'skirt';
      if (catKey === 'shoes') return cat === 'shoes' || cat === 'shoe' || cat === 'footwear';
      if (catKey === 'outerwear') return cat === 'outerwear' || cat === 'jacket' || cat === 'coat';
      if (catKey === 'one_piece') return cat === 'one_piece' || cat === 'dress' || cat === 'jumpsuit';
      return false;
    });
  };

  const topItem = getItemByCategory('tops');
  const bottomItem = getItemByCategory('bottoms');
  const shoesItem = getItemByCategory('shoes');
  const outerwearItem = getItemByCategory('outerwear');
  const onePieceItem = getItemByCategory('one_piece');

  const isOnePiece = templateType === 'one_piece' || Boolean(onePieceItem);

  const renderSlotCard = (item: OutfitItem | undefined, categoryName: string, labelHebrew: string, isFullWidth = false) => {
    if (!item) {
      return (
        <View style={[styles.emptySlotContainer, isFullWidth && styles.fullWidthSlot]}>
          <Ionicons name="shirt-outline" size={24} color={colors.textSecondary} />
          <Text style={styles.emptySlotLabel}>{labelHebrew}</Text>
        </View>
      );
    }

    return (
      <View style={[styles.slotCard, isFullWidth && styles.fullWidthSlot]}>
        {/* Item Image */}
        <View style={styles.imageWrapper}>
          {item.image_url ? (
            <Image
              source={{ uri: item.image_url }}
              style={styles.itemImage}
              resizeMode="contain"
            />
          ) : (
            <View style={[styles.colorPlaceholder, { backgroundColor: item.color_hex || colors.border }]}>
              <Ionicons name="shirt" size={32} color="#FFFFFF" />
            </View>
          )}

          {/* Color Indicator Badge */}
          {item.color_hex ? (
            <View style={[styles.colorDot, { backgroundColor: item.color_hex }]} />
          ) : null}

          {/* Slot Shuffle Button */}
          {onShuffleItem ? (
            <TouchableOpacity
              style={styles.shuffleButton}
              activeOpacity={0.7}
              onPress={() => onShuffleItem(categoryName, item.id)}
              disabled={shufflingCategory === categoryName}
            >
              <Ionicons name="swap-horizontal" size={14} color={colors.primary} />
            </TouchableOpacity>
          ) : null}

          {/* Slot Shuffling Loading Indicator Overlay */}
          {shufflingCategory === categoryName ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : null}
        </View>

        {/* Item Info Label */}
        <View style={styles.itemInfo}>
          <Text style={styles.categoryLabel}>{labelHebrew}</Text>
          <Text style={styles.itemName} numberOfLines={1}>
            {item.name}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.canvasContainer}>
      {/* Optional Outerwear Top Banner if present */}
      {outerwearItem ? (
        <View style={styles.bannerRow}>
          {renderSlotCard(outerwearItem, 'outerwear', 'מעיל / עליונית', true)}
        </View>
      ) : null}

      {/* Main Magazine Layout Grid */}
      {isOnePiece ? (
        <View style={styles.onePieceLayout}>
          {renderSlotCard(onePieceItem || items[0], 'one_piece', 'שמלה / אוברול', true)}
          {renderSlotCard(shoesItem || items[1], 'shoes', 'נעליים', true)}
        </View>
      ) : (
        <View style={styles.standardLayout}>
          {/* Top & Bottom Row */}
          <View style={styles.sideBySideRow}>
            {renderSlotCard(topItem || items[0], 'tops', 'חולצה / טופ')}
            {renderSlotCard(bottomItem || items[1], 'bottoms', 'מכנס / חצאית')}
          </View>
          {/* Shoes Row */}
          <View style={styles.bannerRow}>
            {renderSlotCard(shoesItem || items[2], 'shoes', 'נעליים', true)}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  canvasContainer: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bannerRow: {
    marginBottom: 12,
  },
  standardLayout: {
    width: '100%',
  },
  sideBySideRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  onePieceLayout: {
    gap: 12,
  },
  slotCard: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(229, 231, 235, 0.8)',
    position: 'relative',
  },
  fullWidthSlot: {
    width: '100%',
  },
  emptySlotContainer: {
    flex: 1,
    height: 120,
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptySlotLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  imageWrapper: {
    width: '100%',
    height: 110,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  itemImage: {
    width: '90%',
    height: '90%',
  },
  colorPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDot: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  shuffleButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  itemInfo: {
    marginTop: 8,
    alignItems: 'center',
    width: '100%',
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondary,
    marginBottom: 2,
  },
  itemName: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
});
