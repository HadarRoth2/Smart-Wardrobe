import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import {
  RecommendedAdditionOut,
  Language,
  formatCategory,
  formatColor,
  formatItemName,
  resolveImageUrl,
} from '@/services/gapAnalysisApi';

interface SmartShoppingCardProps {
  item: RecommendedAdditionOut;
  onPressPreview: (item: RecommendedAdditionOut) => void;
  lang?: Language;
}

export const SmartShoppingCard: React.FC<SmartShoppingCardProps> = ({
  item,
  onPressPreview,
  lang = 'en',
}) => {
  const [isZoomVisible, setIsZoomVisible] = useState(false);

  const handlePreviewPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPressPreview(item);
  };

  const handleImageZoomOpen = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsZoomVisible(true);
  };

  const handleImageZoomClose = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsZoomVisible(false);
  };

  const rescuedItems = item.completed_existing_items.filter((it) => it.is_rescued_orphan);
  const resolvedCandidateImage = resolveImageUrl(item.image_url);
  const isHe = lang === 'he';

  return (
    <View style={styles.card}>
      {/* Top Visuals & Info Row */}
      <View style={[styles.topRow, isHe && styles.rowReverse]}>
        {/* Candidate Item Image (Larger & Clickable for Full View) */}
        <TouchableOpacity
          style={[styles.imageWrapper, isHe ? { marginLeft: 14 } : { marginRight: 14 }]}
          onPress={handleImageZoomOpen}
          activeOpacity={0.85}
          accessibilityLabel={isHe ? 'הגדל תמונת פריט' : 'Enlarge item image'}
        >
          {resolvedCandidateImage ? (
            <Image
              source={{ uri: resolvedCandidateImage }}
              style={styles.productImage}
              contentFit="contain"
              transition={150}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="shirt-outline" size={36} color={colors.textSecondary} />
            </View>
          )}

          {/* Subtle zoom indicator badge */}
          <View style={[styles.zoomBadge, isHe ? { left: 5 } : { right: 5 }]}>
            <Ionicons name="expand-outline" size={11} color="#FAF6EE" />
          </View>
        </TouchableOpacity>

        {/* Product Details & Badges */}
        <View style={[styles.detailsContainer, isHe ? styles.alignRight : styles.alignLeft]}>
          {/* Marginal Gain Badge */}
          <View style={[styles.gainBadge, isHe && styles.rowReverse]}>
            <Ionicons name="sparkles" size={12} color="#4A6B53" />
            <Text style={styles.gainBadgeText}>
              {isHe ? `+${item.delta_cliques} לוקים חדשים` : `+${item.delta_cliques} Outfits`}
            </Text>
          </View>

          <Text style={[styles.productTitle, isHe ? styles.textRight : styles.textLeft]} numberOfLines={2}>
            {formatItemName(item.name, lang, item.master_category, item.color_family)}
          </Text>

          {/* Category & Color Tags */}
          <View style={[styles.tagRow, isHe && styles.rowReverse]}>
            <View style={styles.tagPill}>
              <Text style={styles.tagText}>{formatCategory(item.master_category, lang)}</Text>
            </View>
            <View style={[styles.tagPill, { backgroundColor: '#F3F4F6' }]}>
              <Text style={styles.tagText}>{formatColor(item.color_family, lang)}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Rescued Closet Items Row */}
      {rescuedItems.length > 0 && (
        <View style={[styles.rescuedSection, isHe && styles.rowReverse]}>
          <Text style={styles.rescuedHeaderText}>
            {isHe ? 'משלים פריטים קיימים:' : 'Completes items in closet:'}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.rescuedThumbsScroll, isHe && styles.rowReverse]}
            style={styles.rescuedScrollView}
          >
            {rescuedItems.map((owned) => {
              const resolvedThumb = resolveImageUrl(owned.image_url);
              return (
                <View key={owned.id} style={styles.rescuedCircleWrapper}>
                  {resolvedThumb ? (
                    <Image
                      source={{ uri: resolvedThumb }}
                      style={styles.rescuedCircleImage}
                      contentFit="contain"
                    />
                  ) : (
                    <View style={styles.rescuedCirclePlaceholder}>
                      <Ionicons name="shirt-outline" size={13} color={colors.textSecondary} />
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Bottom CTA Action Button */}
      <TouchableOpacity
        style={[styles.previewButton, isHe && styles.rowReverse]}
        onPress={handlePreviewPress}
        activeOpacity={0.8}
      >
        <Ionicons
          name="layers-outline"
          size={19}
          color="#FAF6EE"
          style={isHe ? { marginLeft: 7 } : { marginRight: 7 }}
        />
        <Text style={styles.previewButtonText}>
          {isHe ? 'צפה בלוקים' : 'Explore Outfits'}
        </Text>
      </TouchableOpacity>

      {/* Full-size Image Zoom Modal */}
      <Modal
        visible={isZoomVisible}
        transparent
        animationType="fade"
        onRequestClose={handleImageZoomClose}
      >
        <TouchableWithoutFeedback onPress={handleImageZoomClose}>
          <View style={styles.zoomModalBackdrop}>
            <TouchableWithoutFeedback>
              <View style={styles.zoomModalCard}>
                {/* Close Button Header */}
                <View style={[styles.zoomHeader, isHe ? { alignItems: 'flex-start' } : { alignItems: 'flex-end' }]}>
                  <TouchableOpacity
                    onPress={handleImageZoomClose}
                    style={styles.zoomCloseButton}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  >
                    <Ionicons name="close" size={20} color="#1E1610" />
                  </TouchableOpacity>
                </View>

                {/* Large High-Res Garment Display */}
                <View style={styles.zoomImageContainer}>
                  {resolvedCandidateImage ? (
                    <Image
                      source={{ uri: resolvedCandidateImage }}
                      style={styles.zoomImage}
                      contentFit="contain"
                      transition={200}
                    />
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <Ionicons name="shirt-outline" size={64} color="#786F66" />
                    </View>
                  )}
                </View>

                {/* Item Details in Modal */}
                <View style={[styles.zoomDetails, isHe ? styles.alignRight : styles.alignLeft]}>
                  <Text style={[styles.zoomItemTitle, isHe ? styles.textRight : styles.textLeft]}>
                    {formatItemName(item.name, lang, item.master_category, item.color_family)}
                  </Text>

                  <View style={[styles.tagRow, isHe && styles.rowReverse, { marginTop: 6 }]}>
                    <View style={styles.tagPill}>
                      <Text style={styles.tagText}>{formatCategory(item.master_category, lang)}</Text>
                    </View>
                    <View style={[styles.tagPill, { backgroundColor: '#F3F4F6' }]}>
                      <Text style={styles.tagText}>{formatColor(item.color_family, lang)}</Text>
                    </View>
                    <View style={[styles.gainBadge, isHe && styles.rowReverse]}>
                      <Ionicons name="sparkles" size={11} color="#4A6B53" />
                      <Text style={styles.gainBadgeText}>
                        {isHe ? `+${item.delta_cliques} לוקים` : `+${item.delta_cliques} Outfits`}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'center',
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  alignLeft: {
    alignItems: 'flex-start',
  },
  textRight: {
    textAlign: 'right',
  },
  textLeft: {
    textAlign: 'left',
  },
  imageWrapper: {
    width: 104,
    height: 114,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#FAF7F2',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  productImage: {
    width: '92%',
    height: '92%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBadge: {
    position: 'absolute',
    bottom: 5,
    backgroundColor: 'rgba(30, 22, 16, 0.65)',
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  gainBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF4F0',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(74, 107, 83, 0.25)',
    marginBottom: 5,
    gap: 4,
    alignSelf: 'flex-start',
  },
  gainBadgeText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13,
    fontWeight: '700',
    color: '#4A6B53',
  },
  productTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1610',
    marginBottom: 6,
    lineHeight: 23,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    backgroundColor: '#FAF2E9',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: 7,
  },
  tagText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    color: '#9E5A38',
  },
  rescuedSection: {
    backgroundColor: '#FBF7F0',
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rescuedHeaderText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13,
    fontWeight: '700',
    color: '#9E5A38',
    flexShrink: 0,
  },
  rescuedScrollView: {
    flex: 1,
  },
  rescuedThumbsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  rescuedCircleWrapper: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  rescuedCircleImage: {
    width: '90%',
    height: '90%',
  },
  rescuedCirclePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAF7F2',
  },
  previewButton: {
    backgroundColor: '#9E5A38',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8.5,
    paddingHorizontal: 14,
    borderRadius: 10,
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 3,
    elevation: 2,
  },
  previewButtonText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontSize: 16,
    fontWeight: '800',
  },
  // Full-size Zoom Modal Styles
  zoomModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(30, 22, 16, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  zoomModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FAF6EE',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  zoomHeader: {
    width: '100%',
    marginBottom: 8,
  },
  zoomCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EDE6DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomImageContainer: {
    width: '100%',
    height: 260,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    overflow: 'hidden',
  },
  zoomImage: {
    width: '100%',
    height: '100%',
  },
  zoomDetails: {
    marginTop: 12,
  },
  zoomItemTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1610',
  },
});
