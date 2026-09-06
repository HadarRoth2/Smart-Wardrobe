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
  formatCategoryHebrew,
  formatColorHebrew,
} from '@/services/gapAnalysisApi';

interface OutfitPreviewModalProps {
  visible: boolean;
  item: RecommendedAdditionOut | null;
  onClose: () => void;
}

export const OutfitPreviewModal: React.FC<OutfitPreviewModalProps> = ({
  visible,
  item,
  onClose,
}) => {
  if (!item) return null;

  const handleClose = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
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
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>לוקים חדשים שנפתחים</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Key Candidate Piece Showcase */}
          <View style={styles.keyPieceCard}>
            <View style={styles.keyPieceBadge}>
              <Ionicons name="key-outline" size={14} color="#FFF" />
              <Text style={styles.keyPieceBadgeText}>הפריט המחבר (פריט הקנייה)</Text>
            </View>

            <View style={styles.keyPieceRow}>
              <View style={styles.keyImageWrapper}>
                {item.image_url ? (
                  <Image source={{ uri: item.image_url }} style={styles.keyImage} contentFit="cover" />
                ) : (
                  <View style={styles.keyImagePlaceholder}>
                    <Ionicons name="shirt-outline" size={32} color={colors.textSecondary} />
                  </View>
                )}
              </View>

              <View style={styles.keyPieceDetails}>
                <Text style={styles.keyPieceTitle}>{item.name}</Text>
                <Text style={styles.keyPieceMeta}>
                  {formatCategoryHebrew(item.master_category)} • {formatColorHebrew(item.color_family)}
                </Text>
                <View style={styles.gainStatRow}>
                  <Text style={styles.gainStatText}>
                    פותח <Text style={{ fontWeight: '800', color: colors.secondary }}>{item.delta_cliques}</Text> שילובים שלמים
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Section: Existing Items Unlocked */}
          <View style={styles.sectionHeader}>
            <Ionicons name="sparkles" size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>
              פריטים מהארון שלך שמתחברים ללוק שלם:
            </Text>
          </View>

          {/* Grid/List of Connected Closet Items */}
          <View style={styles.connectedGrid}>
            {item.completed_existing_items.map((owned) => (
              <View
                key={owned.id}
                style={[
                  styles.connectedItemCard,
                  owned.is_rescued_orphan && styles.rescuedBorder,
                ]}
              >
                {/* Rescued Orphan Badge */}
                {owned.is_rescued_orphan && (
                  <View style={styles.rescuedPill}>
                    <Ionicons name="heart" size={10} color="#FFF" style={{ marginLeft: 3 }} />
                    <Text style={styles.rescuedPillText}>ניצל בארון!</Text>
                  </View>
                )}

                <View style={styles.itemImageContainer}>
                  {owned.image_url ? (
                    <Image source={{ uri: owned.image_url }} style={styles.itemImage} contentFit="cover" />
                  ) : (
                    <View style={styles.itemImagePlaceholder}>
                      <Ionicons name="shirt-outline" size={24} color={colors.textSecondary} />
                    </View>
                  )}
                </View>

                <Text style={styles.itemName} numberOfLines={1}>
                  {owned.name}
                </Text>
                <Text style={styles.itemCategory}>{formatCategoryHebrew(owned.master_category)}</Text>
              </View>
            ))}
          </View>


          {/* How It Works Rationale */}
          <View style={styles.valueSummaryBox}>
            <Ionicons name="bulb-outline" size={20} color={colors.primary} style={styles.bulbIcon} />
            <Text style={styles.valueSummaryText}>
              בזכות התאמה בהרמוניית צבעים, פאטרנים וגזרות, הוספת הפריט הזה משלימה את הפריטים הבודדים שהיו תקועים בארון ומאפשרת לך ללבוש אותם בביטחון.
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
    backgroundColor: colors.background,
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
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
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
    width: 80,
    height: 95,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
    marginLeft: 14,
  },
  keyImage: {
    width: '100%',
    height: '100%',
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
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  gainStatText: {
    fontSize: 12,
    color: colors.textPrimary,
  },
  sectionHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginRight: 6,
    textAlign: 'right',
  },
  connectedGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  connectedItemCard: {
    width: '48%',
    backgroundColor: colors.card,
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
    backgroundColor: '#F3F4F6',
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
  bulbIcon: {
    marginLeft: 10,
    marginTop: 2,
  },
  valueSummaryText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textPrimary,
    textAlign: 'right',
  },
});
