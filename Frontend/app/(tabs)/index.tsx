import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { colors } from '@/constants/colors';
import { Image } from 'expo-image';
import { fetchClothingItems, ClothingItem } from '@/services/clothesApi';
import { useLanguage } from '@/context/LanguageContext';
import { ItemDetailModal } from '@/components/ItemDetailModal';
import { WardrobeConveyor } from '@/components/WardrobeConveyor';

export default function HomeScreen() {
  const router = useRouter();
  const { t, isRTL, textAlign, flexDirection } = useLanguage();

  const [items, setItems] = useState<ClothingItem[]>([]);
  const [inClosetCount, setInClosetCount] = useState<number>(0);
  const [inLaundryCount, setInLaundryCount] = useState<number>(0);
  const [selectedItem, setSelectedItem] = useState<ClothingItem | null>(null);
  const [isGuideModalVisible, setIsGuideModalVisible] = useState<boolean>(false);

  const loadWardrobeData = useCallback(async () => {
    try {
      const fetchedItems = await fetchClothingItems();
      setItems(fetchedItems || []);
      setInClosetCount(fetchedItems.filter((item) => item.is_in_closet).length);
      setInLaundryCount(fetchedItems.filter((item) => !item.is_in_closet).length);

      const urls = (fetchedItems || []).map((it) => it.image_url).filter(Boolean);
      if (urls.length > 0) {
        Image.prefetch(urls);
      }
    } catch (err) {
      console.warn('Failed to load wardrobe data for home screen:', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadWardrobeData();

      // Background sync every 3 seconds for real-time hardware & RFID updates
      const interval = setInterval(() => {
        loadWardrobeData();
      }, 3000);

      return () => {
        clearInterval(interval);
      };
    }, [loadWardrobeData])
  );

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t.home.greetingMorning;
    if (hour < 18) return t.home.greetingAfternoon;
    return t.home.greetingEvening;
  };

  const handleOpenItem = (item: ClothingItem) => {
    if (item && item.id && !item.id.startsWith('ph-')) {
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync();
      }
      setSelectedItem(item);
    }
  };

  const getStepIcon = (iconName: string): keyof typeof Ionicons.glyphMap => {
    switch (iconName) {
      case 'camera':
        return 'camera-outline';
      case 'sparkles':
        return 'sparkles-outline';
      case 'swap-horizontal':
        return 'swap-horizontal-outline';
      case 'shirt':
        return 'shirt-outline';
      default:
        return 'star-outline';
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Clean Minimalist Header */}
          <View style={styles.headerContainer}>
            <View style={[styles.headerTopRow, { flexDirection }]}>
              <View style={styles.greetingWrapper}>
                <Text style={[styles.greetingText, { textAlign }]}>
                  {getGreeting()} ✨
                </Text>
              </View>

              {/* Minimal Warm Neutral Circle Button */}
              <TouchableOpacity
                style={styles.infoIconButton}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsGuideModalVisible(true);
                }}
                activeOpacity={0.7}
                accessibilityLabel={t.home.guideTitle}
              >
                <Ionicons name="information-circle-outline" size={22} color="#786F66" />
              </TouchableOpacity>
            </View>
          </View>

          {/* 2. Automated Wardrobe Conveyor Belt with Smooth Horizon Fades */}
          <View style={styles.conveyorSection}>
            <WardrobeConveyor
              items={items}
              onPressItem={handleOpenItem}
              speedMsPerItem={3500}
            />
          </View>

          {/* 3. Framed Hero CTA: Smart Outfit Recommendation (Editorial Luxury) */}
          <View style={styles.heroFrameCard}>
            <View style={[styles.heroFrameHeader, { flexDirection }]}>
              <View style={[styles.heroFrameLabelBadge, { flexDirection }]}>
                <Ionicons name="sparkles" size={14} color="#9E5A38" />
                <Text style={styles.heroFrameLabelText}>
                  {isRTL ? 'סטייליסט אישי חכם' : 'Smart AI Stylist'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push('/outfits');
              }}
              activeOpacity={0.9}
              style={styles.ctaButtonWrapper}
            >
              <LinearGradient
                colors={['#9E5A38', '#7D4123']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.heroGradientButton, { flexDirection }]}
              >
                <View style={styles.ctaIconBadge}>
                  <Ionicons name="sparkles" size={15} color="#9E5A38" />
                </View>
                <Text style={styles.heroCTAButtonText}>
                  {isRTL ? 'גלה את הלוק המושלם' : 'Discover Perfect Look'}
                </Text>
                <Ionicons
                  name={isRTL ? 'arrow-back' : 'arrow-forward'}
                  size={18}
                  color="#FAF6EE"
                  style={isRTL ? { marginRight: 4 } : { marginLeft: 4 }}
                />
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* 4. Refined Elevated Stats Cards Strip (Enlarged Legible Typography) */}
          <View style={styles.statsSection}>
            <View style={[styles.statsCardsRow, { flexDirection }]}>
              {/* Ready in Wardrobe */}
              <TouchableOpacity
                style={styles.statCard}
                onPress={() => router.push('/closet')}
                activeOpacity={0.8}
              >
                <View style={[styles.statIconBadge, { backgroundColor: '#EEF4F0' }]}>
                  <Ionicons name="checkmark-circle" size={17} color="#4A6B53" />
                </View>
                <Text style={styles.statNumberText}>{inClosetCount}</Text>
                <Text style={styles.statLabelText}>{t.home.inCloset}</Text>
              </TouchableOpacity>

              {/* In Laundry */}
              <TouchableOpacity
                style={styles.statCard}
                onPress={() => router.push('/closet')}
                activeOpacity={0.8}
              >
                <View style={[styles.statIconBadge, { backgroundColor: '#FBF2E9' }]}>
                  <Ionicons name="water" size={17} color="#9E5A38" />
                </View>
                <Text style={styles.statNumberText}>{inLaundryCount}</Text>
                <Text style={styles.statLabelText}>{t.home.inLaundry}</Text>
              </TouchableOpacity>

              {/* + Add Item (Cinnamon Leather Action Card) */}
              <TouchableOpacity
                style={[styles.statCard, styles.statAddActionCard]}
                onPress={() => router.push('/add-item')}
                activeOpacity={0.8}
              >
                <View style={[styles.statIconBadge, { backgroundColor: '#FBF2E9' }]}>
                  <Ionicons name="camera-outline" size={17} color="#9E5A38" />
                </View>
                <Text style={[styles.statNumberText, { color: '#9E5A38', fontSize: 30, lineHeight: 32 }]}>
                  +
                </Text>
                <Text style={[styles.statLabelText, { color: '#9E5A38', fontWeight: '800' }]}>
                  {t.tabs.addItem}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Item Detail Modal (for item taps on conveyor) */}
      <ItemDetailModal
        visible={!!selectedItem}
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onStatusUpdated={(updatedItem) => {
          setItems((prev) =>
            prev.map((it) => (it.id === updatedItem.id ? updatedItem : it))
          );
          loadWardrobeData();
        }}
        onItemDeleted={(deletedId) => {
          setItems((prev) => prev.filter((it) => it.id !== deletedId));
          setSelectedItem(null);
          loadWardrobeData();
        }}
      />

      {/* Interactive Guide Modal ("How Smart Wardrobe Works") */}
      <Modal
        visible={isGuideModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsGuideModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.guideModalContainer}>
            <View style={[styles.guideModalHeader, { flexDirection }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.guideModalTitle, { textAlign }]}>
                  {t.home.guideTitle}
                </Text>
                <Text style={[styles.guideModalSubtitle, { textAlign }]}>
                  {t.home.guideSubtitle}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.guideModalCloseBtn}
                onPress={() => setIsGuideModalVisible(false)}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={22} color="#786F66" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.guideModalScroll} showsVerticalScrollIndicator={false}>
              {t.home.guideSteps.map((step, idx) => {
                const iconName = getStepIcon(step.icon);
                return (
                  <TouchableOpacity
                    key={idx}
                    style={styles.modalStepCard}
                    onPress={() => {
                      setIsGuideModalVisible(false);
                      router.push(step.targetTab as any);
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.modalStepRow, { flexDirection }]}>
                      <View style={styles.modalStepNumberBadge}>
                        <Text style={styles.modalStepNumberText}>{step.stepNumber}</Text>
                      </View>
                      <View style={styles.modalStepIconCircle}>
                        <Ionicons name={iconName} size={18} color="#9E5A38" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.modalStepItemTitle, { textAlign }]}>
                          {step.title}
                        </Text>
                        <Text style={[styles.modalStepItemDesc, { textAlign }]}>
                          {step.description}
                        </Text>
                      </View>
                      <Ionicons
                        name={isRTL ? 'chevron-back' : 'chevron-forward'}
                        size={16}
                        color="#786F66"
                      />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },

  // 1. Header Styles
  headerContainer: {
    marginBottom: 16,
  },
  headerTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greetingWrapper: {
    flex: 1,
  },
  greetingText: {
    fontFamily: 'Assistant_800ExtraBold',
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    color: '#1E1610',
    letterSpacing: -0.5,
  },
  infoIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F7F1E7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },

  // 2. Conveyor Belt Section
  conveyorSection: {
    marginBottom: 18,
    marginHorizontal: -20, // stretch edge-to-edge for true runway feel
  },

  // 3. Framed Hero Card & CTA (Warm Cinnamon & Cashmere Luxury)
  heroFrameCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  heroFrameHeader: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroFrameLabelBadge: {
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F7EFE4',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5DACB',
  },
  heroFrameLabelText: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 15,
    fontWeight: '700',
    color: '#9E5A38',
    letterSpacing: 0.3,
  },
  ctaButtonWrapper: {
    borderRadius: 16,
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  heroGradientButton: {
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#B36D48',
  },
  ctaIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FAF6EE',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  heroCTAButtonText: {
    fontFamily: 'Assistant_700Bold',
    color: '#FAF6EE',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },

  // 4. Refined Elevated Stats Cards (Larger Legible Typography)
  statsSection: {
    marginBottom: 20,
  },
  statsCardsRow: {
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#9E5A38',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  statAddActionCard: {
    backgroundColor: '#F7F1E7',
    borderColor: '#DDCFBC',
    borderStyle: 'dashed',
  },
  statIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statNumberText: {
    fontFamily: 'Assistant_800ExtraBold',
    fontSize: 27,
    lineHeight: 31,
    fontWeight: '800',
    color: '#1E1610',
  },
  statLabelText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 14,
    fontWeight: '600',
    color: '#786F66',
    marginTop: 3,
  },

  // 5. Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(30, 22, 16, 0.45)',
    justifyContent: 'flex-end',
  },
  guideModalContainer: {
    backgroundColor: '#FAF6EE',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    maxHeight: '80%',
  },
  guideModalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  guideModalTitle: {
    fontFamily: 'Assistant_800ExtraBold',
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1610',
  },
  guideModalSubtitle: {
    fontFamily: 'Assistant_500Medium',
    fontSize: 15,
    color: '#786F66',
    marginTop: 2,
  },
  guideModalCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F7F1E7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  guideModalScroll: {
    marginTop: 4,
  },
  modalStepCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EDE6DA',
  },
  modalStepRow: {
    alignItems: 'center',
    gap: 10,
  },
  modalStepNumberBadge: {
    backgroundColor: '#F7EFE4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  modalStepNumberText: {
    fontFamily: 'Assistant_800ExtraBold',
    fontSize: 14,
    fontWeight: '800',
    color: '#9E5A38',
  },
  modalStepIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FAF6EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalStepItemTitle: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1610',
  },
  modalStepItemDesc: {
    fontFamily: 'Assistant_400Regular',
    fontSize: 14,
    color: '#786F66',
    lineHeight: 19,
    marginTop: 2,
  },
});
