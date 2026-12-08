import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '@/state/AppContext';
import { searchFoods } from '@/lib/api/openFoodFacts';
import { GENERIC_FOODS, searchGeneric } from '@/lib/genericFoods';
import { putFood } from '@/lib/foodCache';
import type { Food } from '@/lib/types';
import { FoodRow } from '@/components/FoodRow';
import { Card, Loading, Muted, Screen } from '@/components/ui';
import { colors, fonts } from '@/components/theme';

export default function LogFood() {
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const { profile, recentFoods, favorites, region } = useApp();
  const [term, setTerm] = useState('');
  const [online, setOnline] = useState<Food[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestId = useRef(0);

  const open = (food: Food) => {
    putFood(food);
    router.push({ pathname: '/food/[id]', params: { id: food.id, meal: params.meal, date: params.date } });
  };

  // Search online once the user pauses typing.
  useEffect(() => {
    const q = term.trim();
    const id = ++requestId.current;
    const t = setTimeout(async () => {
      if (q.length < 2) {
        setOnline([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setFailed(false);
      try {
        const results = await searchFoods(q, region);
        if (id === requestId.current) setOnline(results);
      } catch {
        if (id === requestId.current) setFailed(true);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [term, region]);

  const searching = term.trim().length >= 2;
  const basics = searching ? searchGeneric(term).slice(0, 8) : GENERIC_FOODS.slice(0, 8);
  const row = (f: Food) => <FoodRow key={f.id} food={f} diets={profile?.diets} onPress={() => open(f)} />;

  return (
    <Screen>
      <View style={s.searchRow}>
        <TextInput
          value={term}
          onChangeText={setTerm}
          placeholder="Search food or brand"
          placeholderTextColor={colors.muted}
          style={s.search}
          returnKeyType="search"
          autoCorrect={false}
          autoFocus
        />
        <Pressable
          onPress={() => router.push({ pathname: '/scan', params })}
          accessibilityRole="button"
          accessibilityLabel="Scan a barcode"
          style={s.scan}
        >
          <Ionicons name="barcode-outline" size={24} color={colors.onPrimary} />
        </Pressable>
      </View>

      {!searching ? (
        <>
          {favorites.length > 0 ? (
            <>
              <Text style={s.section}>Favorites</Text>
              <Card style={s.list}>{favorites.map(row)}</Card>
            </>
          ) : null}
          {recentFoods.length > 0 ? (
            <>
              <Text style={s.section}>Recent</Text>
              <Card style={s.list}>
                {recentFoods.filter((f) => !favorites.some((x) => x.id === f.id)).slice(0, 6).map(row)}
              </Card>
            </>
          ) : null}
          <Text style={s.section}>Quick picks</Text>
          <Card style={s.list}>{basics.map(row)}</Card>
          <Muted style={{ textAlign: 'center' }}>
            Values are per 100 g. Tap ♡ on any food to keep it in Favorites.
          </Muted>
        </>
      ) : (
        <Card style={s.list}>
          <Muted style={{ paddingTop: 10 }}>Values per 100 g</Muted>
          {basics.map(row)}
          {online.map(row)}
          {loading ? <Loading text="Searching products…" /> : null}
          {failed ? <Muted style={{ padding: 12 }}>Product search is offline right now. Basic foods still work.</Muted> : null}
          {!loading && !failed && basics.length + online.length === 0 ? (
            <Muted style={{ padding: 12 }}>Nothing found. Try another word or scan the barcode.</Muted>
          ) : null}
        </Card>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  searchRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  search: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 26,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  scan: {
    width: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { fontSize: 15, fontFamily: fonts.display, color: colors.text, marginBottom: 6, marginLeft: 4 },
  list: { paddingVertical: 0 },
});
