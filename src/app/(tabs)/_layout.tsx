import { Redirect, router, Tabs } from 'expo-router';
import { Platform, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '@/state/AppContext';
import { Loading } from '@/components/ui';
import { colors, fonts } from '@/components/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const icon = (on: IconName, off: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Ionicons name={focused ? on : off} size={24} color={focused ? colors.primary : colors.muted} />;
  };

function ProfileButton() {
  return (
    <Pressable
      onPress={() => router.push('/profile')}
      accessibilityRole="button"
      accessibilityLabel="Profile and goals"
      hitSlop={10}
      style={{ marginRight: 16 }}
    >
      <Ionicons name="person-circle-outline" size={30} color={colors.primary} />
    </Pressable>
  );
}

export default function TabsLayout() {
  const { ready, profile } = useApp();
  if (!ready) return <Loading text="Loading…" />;
  if (!profile) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
        tabBarStyle: [
          { backgroundColor: colors.card, borderTopColor: colors.border },
          // On web the default bar is too short for icon + label, which cuts the labels off.
          Platform.OS === 'web' ? { height: 70, paddingTop: 4, paddingBottom: 8 } : null,
        ],
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { color: colors.text, fontFamily: fonts.displayHeavy, fontSize: 24 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: profile.name ? `Hi ${profile.name}` : 'Your day',
          tabBarLabel: 'Today',
          tabBarIcon: icon('pie-chart', 'pie-chart-outline'),
          headerRight: ProfileButton,
        }}
      />
      <Tabs.Screen name="log" options={{ title: 'Add food', tabBarIcon: icon('add-circle', 'add-circle-outline') }} />
      <Tabs.Screen name="stores" options={{ title: 'Shop', tabBarIcon: icon('basket', 'basket-outline') }} />
      <Tabs.Screen name="recipes" options={{ title: 'Recipes', tabBarIcon: icon('restaurant', 'restaurant-outline') }} />
    </Tabs>
  );
}
