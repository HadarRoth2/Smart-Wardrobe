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
          <View style={[styles.candidateBadgePill, isHe && styles.rowReverse]}>
            <Ionicons name="sparkles" size={9} color="#FFF" style={isHe ? { marginLeft: 2 } : { marginRight: 2 }} />
            <Text style={styles.candidateBadgeText}>{isHe ? 'פריט קנייה' : 'Shopping Pick'}</Text>
          </View>
        ) : piece.is_rescued_orphan ? (
          <View style={[styles.rescuedBadgePill, isHe && styles.rowReverse]}>
            <Ionicons name="heart" size={9} color="#FFF" style={isHe ? { marginLeft: 2 } : { marginRight: 2 }} />
            <Text style={styles.rescuedBadgeText}>{isHe ? 'ניצל בארון!' : 'Rescued!'}</Text>
          </View>
        ) : (
          <View style={styles.ownedBadgePill}>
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
              <Ionicons name="shirt-outline" size={24} color={colors.textSecondary} />
            </View>
          )}

          {/* Color Indicator */}
          {piece.color_family && piece.color_family.startsWith('#') ? (
            <View style={[styles.colorDot, { backgroundColor: piece.color_family }]} />
          ) : null}
        </View>

        {/* Garment Label & Category */}
        <Text style={styles.pieceName} numberOfLines={1}>
          {formatItemName(piece.name, lang, piece.master_category, piece.color_family)}
        </Text>
        <Text style={styles.pieceCategory} numberOfLines={1}>
          {formatCategory(piece.master_category, lang)}
        </Text>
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
            <Ionicons name="close" size={24} color={colors.textPrimary} />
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
              <Ionicons name="key-outline" size={14} color="#FFF" />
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
                    <Ionicons name="shirt-outline" size={32} color={colors.textSecondary} />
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
                      <>פותח <Text style={{ fontWeight: '800', color: colors.secondary }}>{item.delta_cliques}</Text> שילובים שלמים חדשים</>
                    ) : (
                      <>Unlocks <Text style={{ fontWeight: '800', color: colors.secondary }}>{item.delta_cliques}</Text> complete new outfits</>
                    )}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Section: Full Outfits Unlocked */}
          <View style={[styles.sectionHeader, isHe && styles.rowReverse]}>
            <Ionicons name="layers-outline" size={18} color={colors.primary} />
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
                        <Ionicons name="sparkles" size={12} color="#B45309" style={isHe ? { marginLeft: 3 } : { marginRight: 3 }} />
                        <Text style={styles.rescueHighlightText}>
                          {isHe ? 'מחבר פריט תקוע מהארון' : 'Rescues unused item'}
                        </Text>
                      </View>
                    ) : (
                      <View style={[styles.vibeHighlightBadge, isHe && styles.rowReverse]}>
                        <Ionicons name="checkmark-circle-outline" size={12} color={colors.primary} style={isHe ? { marginLeft: 3 } : { marginRight: 3 }} />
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
                      <Ionicons name="heart" size={10} color="#FFF" style={isHe ? { marginLeft: 3 } : { marginRight: 3 }} />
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
                        <Ionicons name="shirt-outline" size={24} color={colors.textSecondary} />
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
            <Ionicons name="bulb-outline" size={20} color={colors.primary} style={isHe ? styles.bulbIconHe : styles.bulbIconEn} />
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
    backgroundColor: '#F8FAFC',
  },
  modalHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.card,
  },
  closeButton: {
    padding: 6,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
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
    borderWidth: 1.5,
    borderColor: 'rgba(124, 58, 237, 0.25)',
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  keyPieceBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.secondary,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  keyPieceBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
    marginRight: 4,
  },
  keyPieceRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  keyImageWrapper: {
    width: 85,
    height: 100,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginLeft: 14,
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
    alignItems: 'flex-end',
  },
  keyPieceTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: 4,
  },
  keyPieceMeta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 8,
    textAlign: 'right',
  },
  gainStatRow: {
    backgroundColor: 'rgba(124, 58, 237, 0.08)',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  gainStatText: {
    fontSize: 12,
    color: colors.textPrimary,
  },
  sectionHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginRight: 6,
    textAlign: 'right',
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
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  outfitCardHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  outfitIndexBadge: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  outfitIndexText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  rescueHighlightBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  rescueHighlightText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  vibeHighlightBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  vibeHighlightText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  piecesRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    gap: 8,
  },
  pieceSlotCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    position: 'relative',
  },
  candidateSlotCard: {
    borderColor: 'rgba(124, 58, 237, 0.4)',
    borderWidth: 1.5,
    backgroundColor: 'rgba(124, 58, 237, 0.02)',
  },
  rescuedSlotCard: {
    borderColor: 'rgba(245, 158, 11, 0.5)',
    borderWidth: 1.5,
    backgroundColor: 'rgba(245, 158, 11, 0.03)',
  },
  candidateBadgePill: {
    position: 'absolute',
    top: 4,
    right: 4,
    zIndex: 10,
    backgroundColor: colors.secondary,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingVertical: 1,
    paddingHorizontal: 4,
    borderRadius: 6,
  },
  candidateBadgeText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '700',
  },
  rescuedBadgePill: {
    position: 'absolute',
    top: 4,
    right: 4,
    zIndex: 10,
    backgroundColor: colors.warning,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingVertical: 1,
    paddingHorizontal: 4,
    borderRadius: 6,
  },
  rescuedBadgeText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '700',
  },
  ownedBadgePill: {
    position: 'absolute',
    top: 4,
    right: 4,
    zIndex: 10,
    backgroundColor: '#E2E8F0',
    paddingVertical: 1,
    paddingHorizontal: 4,
    borderRadius: 6,
  },
  ownedBadgeText: {
    color: '#475569',
    fontSize: 8,
    fontWeight: '600',
  },
  pieceImageWrapper: {
    width: '100%',
    height: 85,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    marginBottom: 6,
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
  pieceName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 2,
    width: '100%',
  },
  pieceCategory: {
    fontSize: 9,
    color: colors.textSecondary,
    textAlign: 'center',
    width: '100%',
  },
  connectedGrid: {
    flexDirection: 'row-reverse',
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
    borderColor: colors.border,
    position: 'relative',
  },
  rescuedBorder: {
    borderColor: colors.warning,
    borderWidth: 1.5,
    backgroundColor: '#FFFDF5',
  },
  rescuedPill: {
    position: 'absolute',
    top: 6,
    right: 6,
    zIndex: 10,
    backgroundColor: colors.warning,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  rescuedPillText: {
    color: '#FFF',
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
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 2,
  },
  itemCategory: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  valueSummaryBox: {
    flexDirection: 'row-reverse',
    backgroundColor: 'rgba(37, 99, 235, 0.06)',
    borderRadius: 14,
    padding: 14,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(37, 99, 235, 0.15)',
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
    fontSize: 12,
    lineHeight: 18,
    color: colors.textPrimary,
  },
});
