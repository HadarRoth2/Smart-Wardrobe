import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors } from '@/constants/colors';
import {
  RecommendedAdditionOut,
  OwnedItemPreview,
  UnlockedOutfit,
  Language,
  formatCategory,
  formatColor,
  formatItemName,
  resolveImageUrl,
} from '@/services/gapAnalysisApi';

interface OutfitPreviewModalProps {
  visible: boolean;
  item: RecommendedAdditionOut | null;
  onClose: () => void;
  lang?: Language;
}

export const OutfitPreviewModal: React.FC<OutfitPreviewModalProps> = ({
  visible,
  item,
  onClose,
  lang = 'en',
}) => {
  if (!item) return null;

  const handleClose = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
  };

  const resolvedCandidateImage = resolveImageUrl(item.image_url);
  const unlockedOutfits: UnlockedOutfit[] = item.unlocked_outfits || [];
  const isHe = lang === 'he';

  const renderOutfitPiece = (piece: OwnedItemPreview, isHeroPiece: boolean = false) => {
    const resolvedImg = resolveImageUrl(piece.image_url);
    const isCandidatePiece = piece.is_candidate || piece.id === item.candidate_id || isHeroPiece;

    return (
      <View
        key={piece.id}
        style={[
          styles.pieceSlotCard,
          isCandidatePiece && styles.candidateSlotCard,
          piece.is_rescued_orphan && styles.rescuedSlotCard,
        ]}
      >
        {/* Status Tag Badge */}
        {isCandidatePiece ? (
          <View style={[styles.candidateBadgePill, isHe ? { right: 4 } : { left: 4 }, isHe && styles.rowReverse]}>
            <Ionicons name="sparkles" size={9} color="#FAF6EE" style={isHe ? { marginLeft: 2 } : { marginRight: 2 }} />
            <Text style={styles.candidateBadgeText}>{isHe ? 'פריט קנייה' : 'Shopping Pick'}</Text>
          </View>
        ) : piece.is_rescued_orphan ? (
          <View style={[styles.rescuedBadgePill, isHe ? { right: 4 } : { left: 4 }, isHe && styles.rowReverse]}>
            <Ionicons name="heart" size={9} color="#FAF6EE" style={isHe ? { marginLeft: 2 } : { marginRight: 2 }} />
            <Text style={styles.rescuedBadgeText}>{isHe ? 'ניצל בארון!' : 'Rescued!'}</Text>
          </View>
        ) : (
          <View style={[styles.ownedBadgePill, isHe ? { right: 4 } : { left: 4 }]}>
            <Text style={styles.ownedBadgeText}>{isHe ? 'מהארון שלך' : 'From Closet'}</Text>
          </View>
        )}

        {/* Garment Image Box */}
        <View style={styles.pieceImageWrapper}>
          {resolvedImg ? (
            <Image
              source={{ uri: resolvedImg }}
              style={styles.pieceImage}
              contentFit="contain"
              transition={150}
            />
          ) : (
            <View style={styles.pieceImagePlaceholder}>
              <Ionicons name="shirt-outline" size={24} color="#786F66" />
            </View>
          )}

          {/* Color Indicator */}
          {piece.color_family && piece.color_family.startsWith('#') ? (
            <View style={[styles.colorDot, { backgroundColor: piece.color_family }]} />
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.modalContainer}>
        {/* Header */}
        <View style={[styles.modalHeader, isHe && styles.rowReverse]}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#1E1610" />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>
            {isHe ? 'לוקים חדשים שנפתחים' : 'Unlocked Outfits Preview'}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Key Candidate Piece Showcase */}
          <View style={styles.keyPieceCard}>
            <View style={[styles.keyPieceBadge, isHe ? styles.selfEnd : styles.selfStart, isHe && styles.rowReverse]}>
              <Ionicons name="sparkles" size={13} color="#FAF6EE" />
              <Text style={[styles.keyPieceBadgeText, isHe ? { marginRight: 4 } : { marginLeft: 4 }]}>
                {isHe ? 'הפריט המחבר (פריט הקנייה)' : 'Core Addition (Recommended)'}
              </Text>
            </View>

            <View style={[styles.keyPieceRow, isHe && styles.rowReverse]}>
              <View style={[styles.keyImageWrapper, isHe ? { marginLeft: 14 } : { marginRight: 14 }]}>
                {resolvedCandidateImage ? (
                  <Image
                    source={{ uri: resolvedCandidateImage }}
                    style={styles.keyImage}
                    contentFit="contain"
                  />
                ) : (
                  <View style={styles.keyImagePlaceholder}>
                    <Ionicons name="shirt-outline" size={32} color="#786F66" />
                  </View>
                )}
              </View>

              <View style={[styles.keyPieceDetails, isHe ? styles.alignRight : styles.alignLeft]}>
                <Text style={[styles.keyPieceTitle, isHe ? styles.textRight : styles.textLeft]}>
                  {formatItemName(item.name, lang, item.master_category, item.color_family)}
                </Text>
                <Text style={[styles.keyPieceMeta, isHe ? styles.textRight : styles.textLeft]}>
                  {formatCategory(item.master_category, lang)} • {formatColor(item.color_family, lang)}
                </Text>
                <View style={styles.gainStatRow}>
                  <Text style={styles.gainStatText}>
                    {isHe ? (
                      <>פותח <Text style={styles.gainStatHighlight}>{item.delta_cliques}</Text> שילובים שלמים חדשים</>
                    ) : (
                      <>Unlocks <Text style={styles.gainStatHighlight}>{item.delta_cliques}</Text> complete new outfits</>
                    )}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Section: Full Outfits Unlocked */}
          <View style={[styles.sectionHeader, isHe && styles.rowReverse]}>
            <Ionicons name="layers-outline" size={18} color="#9E5A38" />
            <Text style={[styles.sectionTitle, isHe ? { marginRight: 6 } : { marginLeft: 6 }]}>
              {isHe ? 'הלוקים המלאים שנבנים עם פריטי הארון שלך:' : 'Complete outfits made with your wardrobe:'}
            </Text>
          </View>

          {/* Render Full Outfit Cards */}
          {unlockedOutfits.length > 0 ? (
            <View style={styles.outfitsList}>
              {unlockedOutfits.map((outfit, index) => (
                <View key={outfit.id || index} style={styles.outfitCard}>
                  {/* Outfit Card Header */}
                  <View style={[styles.outfitCardHeader, isHe && styles.rowReverse]}>
                    <View style={styles.outfitIndexBadge}>
                      <Text style={styles.outfitIndexText}>
                        {isHe ? `לוק #${index + 1}` : `Outfit #${index + 1}`}
                      </Text>
                    </View>

                    {outfit.has_rescued_orphan ? (
                      <View style={[styles.rescueHighlightBadge, isHe && styles.rowReverse]}>
                        <Ionicons name="sparkles" size={12} color="#4A6B53" style={isHe ? { marginLeft: 3 } : { marginRight: 3 }} />
                        <Text style={styles.rescueHighlightText}>
                          {isHe ? 'מחבר פריט תקוע מהארון' : 'Rescues unused item'}
                        </Text>
                      </View>
                    ) : (
                      <View style={[styles.vibeHighlightBadge, isHe && styles.rowReverse]}>
                        <Ionicons name="checkmark-circle-outline" size={12} color="#9E5A38" style={isHe ? { marginLeft: 3 } : { marginRight: 3 }} />
                        <Text style={styles.vibeHighlightText}>
                          {isHe ? 'שילוב מושלם' : 'Perfect Match'}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Garments Collage Row */}
                  <View style={[styles.piecesRow, isHe && styles.rowReverse]}>
                    {outfit.items.map((piece) => renderOutfitPiece(piece))}
                  </View>
                </View>
              ))}
            </View>
          ) : (
            /* Fallback Grid of Individual Connected Closet Items */
            <View style={styles.connectedGrid}>
              {item.completed_existing_items.map((owned) => (
                <View
                  key={owned.id}
                  style={[
                    styles.connectedItemCard,
                    owned.is_rescued_orphan && styles.rescuedBorder,
                  ]}
                >
                  {owned.is_rescued_orphan && (
                    <View style={[styles.rescuedPill, isHe && styles.rowReverse]}>
                      <Ionicons name="heart" size={10} color="#FAF6EE" style={isHe ? { marginLeft: 3 } : { marginRight: 3 }} />
                      <Text style={styles.rescuedPillText}>{isHe ? 'ניצל בארון!' : 'Rescued!'}</Text>
                    </View>
                  )}

                  <View style={styles.itemImageContainer}>
                    {resolveImageUrl(owned.image_url) ? (
                      <Image
                        source={{ uri: resolveImageUrl(owned.image_url)! }}
                        style={styles.itemImage}
                        contentFit="contain"
                      />
                    ) : (
                      <View style={styles.itemImagePlaceholder}>
                        <Ionicons name="shirt-outline" size={24} color="#786F66" />
                      </View>
                    )}
                  </View>

                  <Text style={styles.itemName} numberOfLines={1}>
                    {formatItemName(owned.name, lang, owned.master_category, owned.color_family)}
                  </Text>
                  <Text style={styles.itemCategory}>{formatCategory(owned.master_category, lang)}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Styling Rationale Note */}
          <View style={[styles.valueSummaryBox, isHe && styles.rowReverse]}>
            <Ionicons name="bulb-outline" size={20} color="#9E5A38" style={isHe ? styles.bulbIconHe : styles.bulbIconEn} />
            <Text style={[styles.valueSummaryText, isHe ? styles.textRight : styles.textLeft]}>
              {isHe
                ? 'בזכות התאמה בהרמוניית צבעים, גזרות ופלטה סגנונית, הוספת הפריט הזה מחברת את כל הפריטים הבודדים שהיו תקועים בארון ומאפשרת לך ללבוש אותם בלוקים מלאים בביטחון.'
                : 'By harmonizing color palettes, proportions, and silhouettes, this addition integrates seamlessly with underutilized garments in your wardrobe, unlocking versatile outfits you can wear with confidence.'}
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EDE6DA',
    backgroundColor: '#FAF6EE',
  },
  closeButton: {
    padding: 6,
  },
  modalTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 18,
    fontWeight: '800',
    color: '#1E1610',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  keyPieceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  keyPieceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#9E5A38',
    paddingVertical: 4.5,
    paddingHorizontal: 11,
    borderRadius: 12,
    marginBottom: 12,
  },
  keyPieceBadgeText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontSize: 12,
    fontWeight: '700',
  },
  keyPieceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  keyImageWrapper: {
    width: 90,
    height: 105,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#FAF7F2',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyImage: {
    width: '90%',
    height: '90%',
  },
  keyImagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPieceDetails: {
    flex: 1,
  },
  keyPieceTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1610',
    marginBottom: 4,
  },
  keyPieceMeta: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13.5,
    color: '#786F66',
    marginBottom: 8,
  },
  gainStatRow: {
    backgroundColor: '#FBF2E9',
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    alignSelf: 'flex-start',
  },
  gainStatText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13,
    color: '#1E1610',
  },
  gainStatHighlight: {
    fontFamily: 'Assistant_700Bold',
    fontWeight: '800',
    color: '#9E5A38',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1610',
  },
  outfitsList: {
    gap: 16,
    marginBottom: 20,
  },
  outfitCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  outfitCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FAF2E9',
  },
  outfitIndexBadge: {
    backgroundColor: '#FAF2E9',
    paddingVertical: 3.5,
    paddingHorizontal: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  outfitIndexText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12.5,
    fontWeight: '700',
    color: '#9E5A38',
  },
  rescueHighlightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF4F0',
    paddingVertical: 3.5,
    paddingHorizontal: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D0E3D6',
  },
  rescueHighlightText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 12,
    fontWeight: '700',
    color: '#4A6B53',
  },
  vibeHighlightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBF2E9',
    paddingVertical: 3.5,
    paddingHorizontal: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  vibeHighlightText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    color: '#9E5A38',
  },
  piecesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  pieceSlotCard: {
    flex: 1,
    backgroundColor: '#FAF7F2',
    borderRadius: 12,
    padding: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    position: 'relative',
  },
  candidateSlotCard: {
    borderColor: '#9E5A38',
    borderWidth: 1.5,
    backgroundColor: '#FBF2E9',
  },
  rescuedSlotCard: {
    borderColor: '#4A6B53',
    borderWidth: 1.5,
    backgroundColor: '#EEF4F0',
  },
  candidateBadgePill: {
    position: 'absolute',
    top: 4,
    zIndex: 10,
    backgroundColor: '#9E5A38',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 1.5,
    paddingHorizontal: 5,
    borderRadius: 6,
  },
  candidateBadgeText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontSize: 8,
    fontWeight: '700',
  },
  rescuedBadgePill: {
    position: 'absolute',
    top: 4,
    zIndex: 10,
    backgroundColor: '#4A6B53',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 1.5,
    paddingHorizontal: 5,
    borderRadius: 6,
  },
  rescuedBadgeText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontSize: 8,
    fontWeight: '700',
  },
  ownedBadgePill: {
    position: 'absolute',
    top: 4,
    zIndex: 10,
    backgroundColor: '#EDE6DA',
    paddingVertical: 1.5,
    paddingHorizontal: 5,
    borderRadius: 6,
  },
  ownedBadgeText: {
    fontFamily: 'Assistant_600SemiBold',
    color: '#786F66',
    fontSize: 8,
    fontWeight: '600',
  },
  pieceImageWrapper: {
    width: '100%',
    height: 84,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    marginBottom: 2,
    overflow: 'hidden',
    position: 'relative',
  },
  pieceImage: {
    width: '90%',
    height: '90%',
  },
  pieceImagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDot: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  connectedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  connectedItemCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    position: 'relative',
  },
  rescuedBorder: {
    borderColor: '#4A6B53',
    borderWidth: 1.5,
    backgroundColor: '#EEF4F0',
  },
  rescuedPill: {
    position: 'absolute',
    top: 6,
    right: 6,
    zIndex: 10,
    backgroundColor: '#4A6B53',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  rescuedPillText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontSize: 9,
    fontWeight: '700',
  },
  itemImageContainer: {
    width: 70,
    height: 70,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
    marginTop: 6,
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  itemImagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemName: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 13,
    fontWeight: '700',
    color: '#1E1610',
    textAlign: 'center',
    marginBottom: 2,
  },
  itemCategory: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 11,
    color: '#786F66',
    textAlign: 'center',
  },
  valueSummaryBox: {
    flexDirection: 'row',
    backgroundColor: '#FBF2E9',
    borderRadius: 14,
    padding: 14,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  bulbIconHe: {
    marginLeft: 10,
    marginTop: 2,
  },
  bulbIconEn: {
    marginRight: 10,
    marginTop: 2,
  },
  selfStart: {
    alignSelf: 'flex-start',
  },
  selfEnd: {
    alignSelf: 'flex-end',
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
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  valueSummaryText: {
    flex: 1,
    fontFamily: 'Assistant_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#5C544D',
  },
});
