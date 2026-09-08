import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { colors } from '@/constants/colors';
import { fetchClothingItems } from '@/services/clothesApi';
import { useLanguage } from '@/context/LanguageContext';

export default function HomeScreen() {
  const router = useRouter();
  const { t, isRTL, textAlign, flexDirection } = useLanguage();

  const [totalItems, setTotalItems] = useState<number>(0);
  const [inClosetCount, setInClosetCount] = useState<number>(0);
  const [inLaundryCount, setInLaundryCount] = useState<number>(0);

  const loadWardrobeStats = useCallback(async () => {
    try {
      const items = await fetchClothingItems();
      setTotalItems(items.length);
      setInClosetCount(items.filter((item) => item.is_in_closet).length);
      setInLaundryCount(items.filter((item) => !item.is_in_closet).length);
    } catch (err) {
      console.warn('Failed to load stats for home screen:', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadWardrobeStats();

      // Live 2.5-second background sync for wardrobe stats
      const interval = setInterval(() => {
        loadWardrobeStats();
      }, 2500);

      return () => {
        clearInterval(interval);
      };
    }, [loadWardrobeStats])
  );

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t.home.greetingMorning;
    if (hour < 18) return t.home.greetingAfternoon;
    return t.home.greetingEvening;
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

  const getTipIcon = (iconName: string): keyof typeof Ionicons.glyphMap => {
    switch (iconName) {
      case 'bulb':
        return 'bulb-outline';
      case 'cloudy':
        return 'cloud-outline';
      case 'time':
        return 'time-outline';
      default:
        return 'information-circle-outline';
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Top Hero Greeting */}
          <View style={styles.header}>
            <View style={[styles.greetingRow, { flexDirection }]}>
              <Text style={[styles.greeting, { textAlign }]}>{getGreeting()} 👋</Text>
            </View>
            <Text style={[styles.subtitle, { textAlign }]}>{t.home.welcomeUser}</Text>
          </View>

          {/* AI Stylist Hero Banner */}
          <View style={styles.heroBanner}>
            <View style={[styles.heroBadgeRow, { flexDirection }]}>
              <View style={styles.aiBadge}>
                <Ionicons name="sparkles" size={14} color="#7C3AED" />
                <Text style={styles.aiBadgeText}>{t.tabs.outfits}</Text>
              </View>
            </View>

            <Text style={[styles.heroTitle, { textAlign }]}>
              {t.home.outfitSuggestionTitle}
            </Text>
            <Text style={[styles.heroSubtitle, { textAlign }]}>
              {t.home.outfitSuggestionSubtitle}
            </Text>

            <TouchableOpacity
              style={[styles.heroButton, { flexDirection }]}
              onPress={() => router.push('/outfits')}
              activeOpacity={0.85}
            >
              <Ionicons
                name="sparkles"
                size={18}
                color="#FFFFFF"
                style={isRTL ? styles.heroBtnIconRTL : styles.heroBtnIconLTR}
              />
              <Text style={styles.heroButtonText}>{t.home.generateOutfitBtn}</Text>
              <Ionicons
                name={isRTL ? 'arrow-back' : 'arrow-forward'}
                size={16}
                color="#FFFFFF"
                style={isRTL ? styles.arrowIconRTL : styles.arrowIconLTR}
              />
            </TouchableOpacity>
          </View>

          {/* Live Wardrobe Stats Counter */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { textAlign }]}>
              {t.home.closetOverview}
            </Text>
          </View>
          <View style={[styles.statsRow, { flexDirection }]}>
            {/* Total Items */}
            <TouchableOpacity
              style={styles.statCard}
              onPress={() => router.push('/closet')}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, styles.primaryIconCircle]}>
                <Ionicons name="shirt" size={18} color={colors.primary} />
              </View>
              <Text style={[styles.statValue, { textAlign }]}>{totalItems}</Text>
              <Text style={[styles.statLabel, { textAlign }]}>{t.home.totalItems}</Text>
            </TouchableOpacity>

            {/* In Closet */}
            <TouchableOpacity
              style={styles.statCard}
              onPress={() => router.push('/closet')}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, styles.successIconCircle]}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              </View>
              <Text style={[styles.statValue, { textAlign }]}>{inClosetCount}</Text>
              <Text style={[styles.statLabel, { textAlign }]}>{t.home.inCloset}</Text>
            </TouchableOpacity>

            {/* In Laundry */}
            <TouchableOpacity
              style={styles.statCard}
              onPress={() => router.push('/closet')}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, styles.warningIconCircle]}>
                <Ionicons name="water" size={18} color={colors.warning} />
              </View>
              <Text style={[styles.statValue, { textAlign }]}>{inLaundryCount}</Text>
              <Text style={[styles.statLabel, { textAlign }]}>{t.home.inLaundry}</Text>
            </TouchableOpacity>
          </View>

          {/* Interactive Guide: How Smart Wardrobe Works */}
          <View style={styles.guideSection}>
            <View style={styles.guideHeader}>
              <Text style={[styles.sectionTitle, { textAlign }]}>
                {t.home.guideTitle}
              </Text>
              <Text style={[styles.sectionSubtitle, { textAlign }]}>
                {t.home.guideSubtitle}
              </Text>
            </View>

            <View style={styles.guideStepsContainer}>
              {t.home.guideSteps.map((step, idx) => {
                const iconName = getStepIcon(step.icon);
                return (
                  <TouchableOpacity
                    key={idx}
                    style={styles.guideCard}
                    onPress={() => router.push(step.targetTab as any)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.guideCardHeader, { flexDirection }]}>
                      <View style={styles.guideStepBadge}>
                        <Text style={styles.guideStepNumber}>{step.stepNumber}</Text>
                      </View>
                      <View style={styles.guideIconContainer}>
                        <Ionicons name={iconName} size={20} color={colors.primary} />
                      </View>
                      <Text style={[styles.guideStepTitle, { textAlign, flex: 1 }]}>
                        {step.title}
                      </Text>
                      <Ionicons
                        name={isRTL ? 'chevron-back' : 'chevron-forward'}
                        size={18}
                        color={colors.textSecondary}
                      />
                    </View>
                    <Text style={[styles.guideStepDescription, { textAlign }]}>
                      {step.description}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Quick Actions Shortcuts */}
          <View style={styles.quickActionsSection}>
            <Text style={[styles.sectionTitle, { textAlign, marginBottom: 12 }]}>
              {t.home.quickActionsTitle}
            </Text>
            <View style={styles.actionGrid}>
              {/* Add Item Card */}
              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push('/add-item')}
                activeOpacity={0.75}
              >
                <View style={[styles.actionCardRow, { flexDirection }]}>
                  <View style={[styles.actionIconCircle, { backgroundColor: '#EFF6FF' }]}>
                    <Ionicons name="camera-outline" size={22} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.actionCardTitle, { textAlign }]}>
                      {t.home.actions.addItem}
                    </Text>
                    <Text style={[styles.actionCardDesc, { textAlign }]}>
                      {t.home.actions.addItemDesc}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>

              {/* My Closet Card */}
              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push('/closet')}
                activeOpacity={0.75}
              >
                <View style={[styles.actionCardRow, { flexDirection }]}>
                  <View style={[styles.actionIconCircle, { backgroundColor: '#F5F3FF' }]}>
                    <Ionicons name="shirt-outline" size={22} color={colors.secondary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.actionCardTitle, { textAlign }]}>
                      {t.home.actions.myCloset}
                    </Text>
                    <Text style={[styles.actionCardDesc, { textAlign }]}>
                      {t.home.actions.myClosetDesc}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Pro Tips Section */}
          <View style={styles.proTipsSection}>
            <Text style={[styles.sectionTitle, { textAlign, marginBottom: 12 }]}>
              {t.home.proTipsTitle}
            </Text>
            <View style={styles.tipsList}>
              {t.home.proTips.map((tip, idx) => {
                const tipIcon = getTipIcon(tip.icon);
                return (
                  <View key={idx} style={styles.tipCard}>
                    <View style={[styles.tipCardRow, { flexDirection }]}>
                      <View style={styles.tipIconBadge}>
                        <Ionicons name={tipIcon} size={18} color="#D97706" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.tipTitle, { textAlign }]}>
                          {tip.title}
                        </Text>
                        <Text style={[styles.tipDescription, { textAlign }]}>
                          {tip.description}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 20,
  },
  greetingRow: {
    alignItems: 'center',
    gap: 8,
  },
  greeting: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 15,
    marginTop: 4,
    fontWeight: '500',
    color: colors.textSecondary,
  },

  // Hero AI Stylist Card
  heroBanner: {
    backgroundColor: '#1E1B4B',
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#312E81',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 5,
  },
  heroBadgeRow: {
    alignItems: 'center',
    marginBottom: 10,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  aiBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7C3AED',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 13,
    color: '#C7D2FE',
    lineHeight: 18,
    marginBottom: 16,
  },
  heroButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  heroButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  heroBtnIconLTR: {
    marginRight: 2,
  },
  heroBtnIconRTL: {
    marginLeft: 2,
  },
  arrowIconLTR: {
    marginLeft: 4,
  },
  arrowIconRTL: {
    marginRight: 4,
  },

  // Stats Counters
  sectionHeader: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  statsRow: {
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  primaryIconCircle: {
    backgroundColor: 'rgba(37, 99, 235, 0.1)',
  },
  successIconCircle: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  warningIconCircle: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 2,
  },

  // Interactive Guide Section
  guideSection: {
    marginBottom: 24,
  },
  guideHeader: {
    marginBottom: 14,
  },
  guideStepsContainer: {
    gap: 12,
  },
  guideCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  guideCardHeader: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  guideStepBadge: {
    backgroundColor: 'rgba(37, 99, 235, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  guideStepNumber: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  guideIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideStepTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  guideStepDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
    paddingHorizontal: 2,
  },

  // Quick Actions Section
  quickActionsSection: {
    marginBottom: 24,
  },
  actionGrid: {
    gap: 12,
  },
  actionCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  actionCardRow: {
    alignItems: 'center',
    gap: 14,
  },
  actionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  actionCardDesc: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  // Pro Tips Section
  proTipsSection: {
    marginBottom: 16,
  },
  tipsList: {
    gap: 10,
  },
  tipCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FEF3C7',
  },
  tipCardRow: {
    alignItems: 'flex-start',
    gap: 12,
  },
  tipIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  tipTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 2,
  },
  tipDescription: {
    fontSize: 12,
    color: '#B45309',
    lineHeight: 17,
  },
});
