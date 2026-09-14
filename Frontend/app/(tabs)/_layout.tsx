import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HapticTab } from '@/components/haptic-tab';
import { colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageToggle } from '@/components/LanguageToggle';

export default function TabLayout() {
  const { signOut } = useAuth();
  const { t, isRTL } = useLanguage();

  const renderHeaderLeft = () => (
    <View style={{ marginLeft: 16, alignItems: 'center', justifyContent: 'center' }}>
      <LanguageToggle compact />
    </View>
  );

  const renderHeaderRight = () => (
    <View style={{ marginRight: 16, alignItems: 'center', justifyContent: 'center' }}>
      <TouchableOpacity
        onPress={signOut}
        activeOpacity={0.7}
        style={{ padding: 4 }}
        accessibilityLabel={t.auth.logout}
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
          elevation: 0,
          shadowOpacity: 0,
        },
        headerTitleStyle: {
          fontFamily: 'Assistant_700Bold',
          fontWeight: '700',
          fontSize: 18,
          color: colors.textPrimary,
        },
        tabBarLabelStyle: {
          fontFamily: 'Assistant_600SemiBold',
          fontSize: 11,
          fontWeight: '600',
        },
        headerTitleAlign: 'center',
        headerLeft: renderHeaderLeft,
        headerRight: renderHeaderRight,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 90 : 70,
          paddingBottom: Platform.OS === 'ios' ? 28 : 12,
          paddingTop: 8,
          elevation: 0,
          shadowOpacity: 0,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabs.home,
          headerTitle: 'Smart Wardrobe',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="closet"
        options={{
          title: t.tabs.closet,
          headerTitle: t.closet.title,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="add-item"
        options={{
          title: t.tabs.addItem,
          headerTitle: t.addItem.title,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'add-circle' : 'add-circle-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="outfits"
        options={{
          title: t.tabs.outfits,
          headerTitle: t.outfits.headerTitle,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'sparkles' : 'sparkles-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: t.tabs.analytics,
          headerTitle: t.tabs.analytics,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'bag-handle' : 'bag-handle-outline'} size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
