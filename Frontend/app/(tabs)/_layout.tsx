import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HapticTab } from '@/components/haptic-tab';
import { colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

export default function TabLayout() {
  const { signOut } = useAuth();
  const { lang, isHe, toggleLanguage } = useLanguage();

  const renderHeaderRight = () => (
    <View style={styles.headerRightContainer}>
      <TouchableOpacity
        onPress={toggleLanguage}
        activeOpacity={0.7}
        style={styles.langPill}
      >
        <Ionicons name="globe-outline" size={14} color={colors.primary} />
        <Text style={styles.langPillText}>{isHe ? 'EN' : 'עב'}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={signOut}
        activeOpacity={0.7}
        style={{ padding: 4 }}
      >
        <Ionicons name="log-out-outline" size={22} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarButton: HapticTab,
        headerShown: true,
        headerStyle: {
          backgroundColor: colors.card,
          borderBottomColor: colors.border,
          borderBottomWidth: 1,
          elevation: 0, // Remove shadow on Android
          shadowOpacity: 0, // Remove shadow on iOS
        },
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 18,
          color: colors.textPrimary,
        },
        headerTitleAlign: 'center',
        headerRight: renderHeaderRight,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 90 : 70,
          paddingBottom: Platform.OS === 'ios' ? 28 : 12,
          paddingTop: 8,
          elevation: 0, // Remove shadow on Android
          shadowOpacity: 0, // Remove shadow on iOS
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: isHe ? 'ראשי' : 'Home',
          headerTitle: isHe ? 'מלתחה חכמה' : 'Smart Wardrobe',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="closet"
        options={{
          title: isHe ? 'ארון' : 'Closet',
          headerTitle: isHe ? 'הארון שלי' : 'My Closet',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="add-item"
        options={{
          title: isHe ? 'הוספה' : 'Add Item',
          headerTitle: isHe ? 'הוספת פריט' : 'Add Clothing Item',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'add-circle' : 'add-circle-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="outfits"
        options={{
          title: isHe ? 'לוקים' : 'Outfits',
          headerTitle: isHe ? 'הצעות לבוש' : 'Outfit Ideas',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'sparkles' : 'sparkles-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: isHe ? 'קניות' : 'Shopping',
          headerTitle: isHe ? 'המלצות קנייה' : 'Smart Shopping',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'bag-handle' : 'bag-handle-outline'} size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    gap: 10,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    gap: 4,
  },
  langPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
});
