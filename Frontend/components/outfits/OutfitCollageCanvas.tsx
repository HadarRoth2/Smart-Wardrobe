import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';
import { OutfitItem } from '@/services/recommendationApi';
import { useLanguage } from '@/context/LanguageContext';
import { TranslationDictionary } from '@/constants/translations';

interface OutfitCollageCanvasProps {
  items: OutfitItem[];
  templateType: string;
  onShuffleItem?: (category: string, currentItemId: string) => void;
  onPressItem?: (item: OutfitItem) => void;
  shufflingCategory?: string | null;
  containerStyle?: any;
}

export const getLocalizedCategory = (cat: string, t: TranslationDictionary): string => {
  const c = (cat || '').toLowerCase().trim();
  if (c.includes('top') || c.includes('shirt')) return t.closet.categories.tops;
  if (c.includes('bottom') || c.includes('pant') || c.includes('skirt') || c.includes('trouser')) return t.closet.categories.bottoms;
  if (c.includes('shoe') || c.includes('footwear')) return t.closet.categories.shoes;
  if (c.includes('outerwear') || c.includes('jacket') || c.includes('coat')) return t.closet.categories.outerwear;
  if (c.includes('dress') || c.includes('jumpsuit') || c.includes('one_piece') || c.includes('onepiece')) return t.closet.categories.one_piece;
  if (c.includes('access')) return t.closet.categories.accessories;
  return t.tabs.closet;
};

export const getCategoryHebrew = (cat: string): string => {
  const c = (cat || '').toLowerCase().trim();
  if (c.includes('top') || c.includes('shirt')) return 'חולצה / טופ';
  if (c.includes('bottom') || c.includes('pant') || c.includes('skirt') || c.includes('trouser')) return 'מכנס / חצאית';
  if (c.includes('shoe') || c.includes('footwear')) return 'נעליים';
  if (c.includes('outerwear') || c.includes('jacket') || c.includes('coat')) return 'עליונית / ז\'קט';
  if (c.includes('dress') || c.includes('jumpsuit') || c.includes('one_piece') || c.includes('onepiece')) return 'שמלה / אוברול';
  if (c.includes('access')) return 'אקססוריז';
  return 'פריט לבוש';
};

export const OutfitCollageCanvas: React.FC<OutfitCollageCanvasProps> = ({
  items,
  onShuffleItem,
  onPressItem,
  shufflingCategory,
  containerStyle,
}) => {
  const { t, flexDirection } = useLanguage();

  const renderSlotCard = (item: OutfitItem, customStyle?: any) => {
    return (
      <View key={item.id} style={[styles.slotCard, customStyle]}>
        {/* Item Image Box with direct Touch Handler */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => onPressItem?.(item)}
          style={[styles.imageWrapper, items.length === 2 && styles.imageWrapperTwoItems]}
        >
          {item.image_url ? (
            <Image
              source={{ uri: item.image_url }}
              style={styles.itemImage}
              contentFit="contain"
              cachePolicy="memory-disk"
              priority="high"
              transition={120}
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

          {/* Slot Shuffling Loading Indicator Overlay */}
          {shufflingCategory === item.category ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : null}
        </TouchableOpacity>

        {/* Slot Shuffle Button (Higher zIndex for independent tap) */}
        {onShuffleItem ? (
          <TouchableOpacity
            style={styles.shuffleButton}
            activeOpacity={0.7}
            onPress={() => onShuffleItem(item.category, item.id)}
            disabled={shufflingCategory === item.category}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="swap-horizontal" size={13} color={colors.primary} />
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  // Render layouts symmetrically according to count of items
  const renderSymmetricLayout = () => {
    if (items.length === 2) {
      // 2 Items: Perfectly balanced 2-column side-by-side row
      return (
        <View style={[styles.twoItemsRow, { flexDirection }]}>
          {renderSlotCard(items[0], styles.halfCard)}
          {renderSlotCard(items[1], styles.halfCard)}
        </View>
      );
    }

    if (items.length === 3) {
      // 3 Items: Symmetric balanced magazine layout (Top: 2 items, Bottom: 1 centered item of exact same card size)
      return (
        <View style={styles.threeItemsContainer}>
          <View style={[styles.twoItemsRow, { flexDirection }]}>
            {renderSlotCard(items[0], styles.halfCard)}
            {renderSlotCard(items[1], styles.halfCard)}
          </View>
          <View style={styles.bottomCenteredRow}>
            {renderSlotCard(items[2], styles.halfCard)}
          </View>
        </View>
      );
    }

    // 4 Items: Balanced 2x2 Grid
    return (
      <View style={styles.grid2x2}>
        <View style={[styles.twoItemsRow, { flexDirection }]}>
          {renderSlotCard(items[0], styles.halfCard)}
          {renderSlotCard(items[1], styles.halfCard)}
        </View>
        {items.length > 2 && (
          <View style={[styles.twoItemsRow, { flexDirection }]}>
            {renderSlotCard(items[2], styles.halfCard)}
            {items[3] ? renderSlotCard(items[3], styles.halfCard) : <View style={styles.halfCard} />}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.canvasContainer, containerStyle]}>
      {renderSymmetricLayout()}
    </View>
  );
};

const styles = StyleSheet.create({
  canvasContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 8,
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    width: '100%',
  },
  twoItemsRow: {
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
  },
  bottomCenteredRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    width: '100%',
    marginTop: 8,
  },
  threeItemsContainer: {
    width: '100%',
  },
  grid2x2: {
    width: '100%',
    gap: 8,
  },
  slotCard: {
    backgroundColor: '#FAF7F2',
    borderRadius: 14,
    padding: 3,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    position: 'relative',
  },
  halfCard: {
    flex: 1,
    maxWidth: '49%',
  },
  imageWrapper: {
    width: '100%',
    height: 106,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#F0ECE1',
  },
  imageWrapperTwoItems: {
    height: 142,
  },
  itemImage: {
    width: '92%',
    height: '92%',
  },
  colorPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  colorDot: {
    position: 'absolute',
    bottom: 5,
    left: 5,
    width: 10,
    height: 10,
    borderRadius: 5,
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
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    zIndex: 10,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(250, 246, 238, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
});
