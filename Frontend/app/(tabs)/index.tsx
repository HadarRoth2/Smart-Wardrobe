import React, { useState, useCallback } from 'react';
import { StyleSheet, View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { fetchClothingItems } from '@/services/clothesApi';

export default function HomeScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const [itemCount, setItemCount] = useState<number>(0);

  const loadItemCount = useCallback(async () => {
    try {
      const data = await fetchClothingItems();
      setItemCount(data.length);
    } catch (err) {
      console.warn('Failed to load item count for home screen:', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadItemCount();
    }, [loadItemCount])
  );

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Area */}
          <View style={styles.header}>
            <Text style={styles.greeting}>Welcome back 👋</Text>
            <Text style={styles.subtitle}>What are you wearing today?</Text>
            <TouchableOpacity 
              style={styles.logoutButton}
              onPress={signOut}
              activeOpacity={0.7}
            >
              <Ionicons name="log-out-outline" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Stat Summary Cards */}
          <View style={styles.statsRow}>
            {/* Wardrobe Items Card */}
            <View style={styles.statCard}>
              <View style={[styles.iconCircle, styles.primaryIconCircle]}>
                <Ionicons name="shirt" size={20} color={colors.primary} />
              </View>
              <Text style={styles.statValue}>{itemCount}</Text>
              <Text style={styles.statLabel}>Wardrobe Items</Text>
            </View>

            {/* Outfits Generated Card */}
            <View style={styles.statCard}>
              <View style={[styles.iconCircle, styles.secondaryIconCircle]}>
                <Ionicons name="sparkles" size={20} color={colors.secondary} />
              </View>
              <Text style={styles.statValue}>0</Text>
              <Text style={styles.statLabel}>Outfits Generated</Text>
            </View>
          </View>

          {/* Quick Action Buttons */}
          <View style={styles.actionsContainer}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            
            {/* Primary Button: Add New Item */}
            <TouchableOpacity 
              style={styles.primaryButton}
              onPress={() => router.push('/add-item')}
              activeOpacity={0.8}
            >
              <Ionicons name="camera-outline" size={22} color="#FFFFFF" style={styles.buttonIcon} />
              <Text style={styles.primaryButtonText}>Add New Item</Text>
            </TouchableOpacity>

            {/* Secondary Button: Generate Outfit */}
            <TouchableOpacity 
              style={styles.secondaryButton}
              onPress={() => console.log('Generate Outfit pressed')}
              activeOpacity={0.7}
            >
              <Ionicons name="sparkles-outline" size={22} color={colors.secondary} style={styles.buttonIcon} />
              <Text style={styles.secondaryButtonText}>Generate Outfit</Text>
            </TouchableOpacity>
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
    padding: 24,
    paddingTop: 16,
  },
  header: {
    marginBottom: 32,
    position: 'relative', // Enable absolute positioning for children
  },
  logoutButton: {
    position: 'absolute',
    top: 0,
    right: 0,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF', // Clean white background to match card items
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    marginTop: 6,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 36,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  primaryIconCircle: {
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
  },
  secondaryIconCircle: {
    backgroundColor: 'rgba(124, 62, 237, 0.08)',
  },
  statValue: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 38,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
    color: colors.textSecondary,
  },
  actionsContainer: {
    gap: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
    color: colors.textPrimary,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.secondary,
    backgroundColor: 'rgba(124, 62, 237, 0.02)',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.secondary,
  },
  buttonIcon: {
    marginRight: 8,
  },
});
