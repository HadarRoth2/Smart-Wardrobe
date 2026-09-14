import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useSegments, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import 'react-native-reanimated';
import {
  useFonts,
  Assistant_400Regular,
  Assistant_500Medium,
  Assistant_600SemiBold,
  Assistant_700Bold,
  Assistant_800ExtraBold,
} from '@expo-google-fonts/assistant';
import {
  Heebo_400Regular,
  Heebo_500Medium,
  Heebo_700Bold,
  Heebo_800ExtraBold,
  Heebo_900Black,
} from '@expo-google-fonts/heebo';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';

export const unstable_settings = {
  initialRouteName: '(auth)',
};

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    // Check if the current route is within the (auth) group
    const inAuthGroup = segments[0] === '(auth)';

    if (!user && !inAuthGroup) {
      // If unauthenticated and trying to view main tabs, redirect to login
      router.replace('/(auth)/login');
    } else if (user && inAuthGroup) {
      // If authenticated and trying to view auth screens, redirect directly to Home tab
      router.replace('/(tabs)');
    }
  }, [user, isLoading, segments]);

  if (isLoading) {
    return (
      <View style={guardStyles.loadingContainer}>
        <ActivityIndicator size="large" color="#9E5A38" />
      </View>
    );
  }

  return <>{children}</>;
}

const guardStyles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#FAF6EE',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default function RootLayout() {
  const colorScheme = useColorScheme();

  const [fontsLoaded] = useFonts({
    Assistant_400Regular,
    Assistant_500Medium,
    Assistant_600SemiBold,
    Assistant_700Bold,
    Assistant_800ExtraBold,
    Heebo_400Regular,
    Heebo_500Medium,
    Heebo_700Bold,
    Heebo_800ExtraBold,
    Heebo_900Black,
  });

  if (!fontsLoaded) {
    return (
      <View style={guardStyles.loadingContainer}>
        <ActivityIndicator size="large" color="#9E5A38" />
      </View>
    );
  }

  return (
    <LanguageProvider>
      <AuthProvider>
        <AuthGuard>
          <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: 'fade', // Smooth fading transition
                gestureEnabled: false, // Disable swipe back gestures
              }}
            >
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
            </Stack>
            <StatusBar style="auto" />
          </ThemeProvider>
        </AuthGuard>
      </AuthProvider>
    </LanguageProvider>
  );
}
