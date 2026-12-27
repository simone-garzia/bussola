import {
  DMSans_400Regular,
  DMSans_400Regular_Italic,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useFonts } from 'expo-font';
import React, { useEffect, useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { I18nProvider, useI18n } from '@/lib/i18n';
import { TripProvider } from '@/lib/store';
import { ThemeProvider, useTheme } from '@/lib/themeContext';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Contenuto dell'app: montato solo dopo font, tema e lingua preferita sono pronti. */
function AppShell() {
  const { ready } = useI18n();
  const { colors, dark } = useTheme();

  const navTheme = useMemo(
    () => ({
      ...(dark ? DarkTheme : DefaultTheme),
      dark,
      colors: {
        ...(dark ? DarkTheme.colors : DefaultTheme.colors),
        primary: colors.primary,
        background: colors.bg,
        card: colors.bg,
        text: colors.ink,
        border: colors.line,
        notification: colors.primary,
      },
    }),
    [colors, dark],
  );

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  useEffect(() => {
    // Colore di sfondo nativo (evita lampi bianchi in modalità scura durante le transizioni).
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => undefined);
  }, [colors.bg]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <NavThemeProvider value={navTheme}>
        <TripProvider>
          <StatusBar style={dark ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="trip/new" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="trip/[id]/index" />
            <Stack.Screen name="trip/[id]/edit" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="trip/[id]/item" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="trip/[id]/sections" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="trip/[id]/assistant" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="trip/[id]/map" />
            <Stack.Screen name="trip/[id]/import" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="trip/[id]/today" />
            <Stack.Screen name="trip/[id]/plan" />
            <Stack.Screen name="trip/[id]/budget" />
            <Stack.Screen name="trip/[id]/documents" />
            <Stack.Screen name="settings" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          </Stack>
        </TripProvider>
      </NavThemeProvider>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_400Regular_Italic,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider>
      <I18nProvider>
        <AppShell />
      </I18nProvider>
    </ThemeProvider>
  );
}
