import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/bricolage-grotesque';
import { AppProvider } from '@/state/AppContext';
import { colors, fonts } from '@/components/theme';

export default function RootLayout() {
  // Render with system fonts until the display font is ready (no blank screen).
  useFonts({ BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold });

  return (
    <AppProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text, fontFamily: fonts.display },
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="profile" options={{ title: 'Profile & goals' }} />
        <Stack.Screen name="food/[id]" options={{ title: '', presentation: 'modal' }} />
        <Stack.Screen name="scan" options={{ title: 'Scan barcode', presentation: 'modal' }} />
        <Stack.Screen name="store/[key]" options={{ title: '' }} />
        <Stack.Screen name="recipe/[id]" options={{ title: '' }} />
        <Stack.Screen name="my-recipe/[id]" options={{ title: '' }} />
        <Stack.Screen name="my-recipe/edit" options={{ title: 'New recipe' }} />
      </Stack>
    </AppProvider>
  );
}
