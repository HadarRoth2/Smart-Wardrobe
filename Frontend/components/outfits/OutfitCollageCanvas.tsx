import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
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
}) => {
  const { t, flexDirection } = useLanguage();

  const renderSlotCard = (item: OutfitItem, customStyle?: any) => {
    const categoryLabel = getLocalizedCategory(item.category, t);

    return (
      <View key={item.id} style={[styles.slotCard, customStyle]}>
        {/* Item Image Box with direct Touch Handler */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => onPressItem?.(item)}
          style={styles.imageWrapper}
        >
          {item.image_url ? (
            <Image
              source={{ uri: item.image_url }}
              style={styles.itemImage}
              resizeMode="contain"
            />
          ) : (
            <View style={[styles.colorPlaceholder, { backgroundColor: item.color_hex || colors.border }]}>
              <Ionicons name="shirt" size={28} color="#FFFFFF" />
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
          >
            <Ionicons name="swap-horizontal" size={13} color={colors.primary} />
          </TouchableOpacity>
        ) : null}

        {/* Category Label Only (clickable to view details) */}
        <TouchableOpacity
          style={styles.categoryBadge}
          activeOpacity={0.8}
          onPress={() => onPressItem?.(item)}
        >
          <Text style={styles.categoryLabel}>{categoryLabel}</Text>
        </TouchableOpacity>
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
    <View style={styles.canvasContainer}>
      {renderSymmetricLayout()}
    </View>
  );
};

const styles = StyleSheet.create({
  canvasContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    width: '92%',
    alignSelf: 'center',
  },
  twoItemsRow: {
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
  },
  bottomCenteredRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    width: '100%',
    marginTop: 10,
  },
  threeItemsContainer: {
    width: '100%',
  },
  grid2x2: {
    width: '100%',
    gap: 10,
  },
  slotCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    padding: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  halfCard: {
    flex: 1,
    maxWidth: '49%',
  },
  imageWrapper: {
    width: '100%',
    height: 120,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  itemImage: {
    width: '88%',
    height: '88%',
  },
  colorPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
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
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  categoryBadge: {
    marginTop: 6,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(124, 62, 237, 0.06)',
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
});
