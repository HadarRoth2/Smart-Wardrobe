import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors } from '@/constants/colors';

export default function ClosetScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.contentContainer}>
          {/* Centered Clothes Icon */}
          <View style={styles.iconContainer}>
            <Ionicons name="shirt-outline" size={96} color={colors.border} />
            {/* Visual element: hanger hook overlay for extra design polish */}
            <View style={styles.hangerHook}>
              <Ionicons name="ellipse-outline" size={32} color={colors.border} style={styles.hookIcon} />
            </View>
          </View>

          {/* Title */}
          <Text style={styles.title}>Your Closet is Empty</Text>

          {/* Subtitle */}
          <Text style={styles.subtitle}>
            Start digitizing your wardrobe by adding your first clothing item.
          </Text>

          {/* CTA Button */}
          <TouchableOpacity 
            style={styles.button}
            onPress={() => router.push('/add-item')}
            activeOpacity={0.8}
          >
            <Ionicons name="add-outline" size={22} color="#FFFFFF" style={styles.buttonIcon} />
            <Text style={styles.buttonText}>Add Clothing Item</Text>
          </TouchableOpacity>
        </View>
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
  contentContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconContainer: {
    position: 'relative',
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hangerHook: {
    position: 'absolute',
    top: -24,
    left: 32,
  },
  hookIcon: {
    transform: [{ rotate: '45deg' }],
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 2,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonIcon: {
    marginRight: 6,
  },
});
