import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '@/state/AppContext';
import { getFood } from '@/lib/foodCache';
import { GENERIC_FOODS } from '@/lib/genericFoods';
import { dateKey } from '@/lib/dates';
import { MEALS, mealForNow } from '@/lib/meals';
import { KJ_PER_KCAL, scale } from '@/lib/nutrition';
import { combineDiets, fitsDiets, isBalancedOnly } from '@/lib/diets';
import type { Meal } from '@/lib/types';
import { BottomBar, Button, Card, Chip, H1, Muted, Screen, Stepper, styles as ui } from '@/components/ui';
import { colors, fonts } from '@/components/theme';

export default function FoodDetail() {
  const params = useLocalSearchParams<{ id: string; meal?: string; date?: string }>();
  const { profile, targets, addEntry, rememberFood, favorites, recentFoods, isFavorite, toggleFavorite } = useApp();
  // Saved foods can be opened after an app restart, when the in-memory cache is empty.
  // Built-in foods always use the current definition (saved copies may predate portion units).
  const food =
    GENERIC_FOODS.find((f) => f.id === params.id) ??
    getFood(params.id) ??
    favorites.find((f) => f.id === params.id) ??
    recentFoods.find((f) => f.id === params.id);
  const favorite = food ? isFavorite(food.id) : false;
  const units = food?.units ?? [];
  // Index into `units`, or null to enter grams directly.
  const [unitIdx, setUnitIdx] = useState<number | null>(units.length > 0 ? 0 : null);
  const [count, setCount] = useState(1);
  const [gramsInput, setGrams] = useState(food?.servingG ? Math.round(food.servingG) : 100);
  const unit = unitIdx !== null ? units[unitIdx] : undefined;
  const grams = unit ? Math.round(count * unit.grams) : gramsInput;
  const [meal, setMeal] = useState<Meal>((params.meal as Meal) || mealForNow());
  const [details, setDetails] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!food) {
    return (
      <Screen>
        <Muted>This food is no longer open. Search for it again.</Muted>
        <Button title="Back to search" onPress={() => router.back()} style={{ marginTop: 12 }} />
      </Screen>
    );
  }

  const valid = grams > 0 && grams < 5000;
  const n = scale(food.per100g, valid ? grams : 0);
  const diets = profile?.diets;
  const diet = diets && !isBalancedOnly(diets) ? combineDiets(diets) : null;
  const fits = diet ? fitsDiets(food, diet.ids) : null;
  const presets = [...new Set([food.servingG ? Math.round(food.servingG) : 0, 50, 100, 150, 200].filter(Boolean))];

  const save = async () => {
    if (!valid) return;
    setSaving(true);
    await addEntry({
      date: params.date || dateKey(),
      meal,
      foodName: food.name,
      brand: food.brand,
      grams,
      nutrients: n,
    });
    rememberFood(food);
    setSaving(false);
    router.dismissTo('/');
  };

  const share = (v: number, t?: number) => (t ? Math.round((v / t) * 100) : 0);

  return (
    <Screen
      footer={
        <BottomBar>
          <Button
            title={valid ? `Add to ${MEALS.find((m) => m.id === meal)?.label.toLowerCase()} · ${Math.round(n.kcal)} kcal` : 'Enter an amount'}
            onPress={save}
            disabled={!valid}
            loading={saving}
          />
        </BottomBar>
      }
    >
      <View style={s.head}>
        {food.image ? (
          <Image source={{ uri: food.image }} style={s.image} resizeMode="contain" />
        ) : (
          <View style={[s.image, s.placeholder]}>
            <Text style={{ fontSize: 30 }}>🥗</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <H1>{food.name}</H1>
          {food.brand ? <Muted>{food.brand}</Muted> : null}
        </View>
        <Pressable
          onPress={() => toggleFavorite(food)}
          accessibilityRole="button"
          accessibilityLabel={favorite ? 'Remove from favorites' : 'Add to favorites'}
          hitSlop={10}
          style={s.heart}
        >
          <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={28} color={favorite ? colors.protein : colors.muted} />
        </Pressable>
      </View>
      {fits !== null && diet ? (
        <View style={[s.dietTag, { backgroundColor: fits ? colors.primarySoft : colors.accentSoft }]}>
          <Text style={{ color: fits ? colors.primary : colors.warn, fontWeight: '700' }}>
            {fits ? `Fits your ${diet.label.toLowerCase()} diet` : `Not a great fit for ${diet.label.toLowerCase()}`}
          </Text>
        </View>
      ) : null}

      <Card style={{ paddingVertical: 20 }}>
        {units.length > 0 ? (
          <View style={[ui.row, { justifyContent: 'center', marginBottom: 14 }]}>
            {units.map((u, i) => (
              <Chip key={u.label} label={`${u.label} (${u.grams} g)`} selected={unitIdx === i} onPress={() => setUnitIdx(i)} />
            ))}
            <Chip
              label="grams"
              selected={unitIdx === null}
              onPress={() => {
                setGrams(grams);
                setUnitIdx(null);
              }}
            />
          </View>
        ) : null}
        {unit ? (
          <>
            <Stepper value={count} onChange={setCount} step={0.5} unit={unit.label} decimals />
            <Muted style={{ textAlign: 'center', marginTop: 8 }}>= {grams} g</Muted>
          </>
        ) : (
          <Stepper value={grams} onChange={setGrams} step={10} unit="g" />
        )}
        <View style={[ui.row, { justifyContent: 'center', marginTop: 14 }]}>
          {unit
            ? [0.5, 1, 1.5, 2, 3].map((c) => (
                <Chip key={c} label={c === 0.5 ? '½' : c === 1.5 ? '1½' : String(c)} selected={count === c} onPress={() => setCount(c)} />
              ))
            : presets.map((q) => (
                <Chip
                  key={q}
                  label={food.servingG && q === Math.round(food.servingG) ? `1 portion (${q} g)` : `${q} g`}
                  selected={grams === q}
                  onPress={() => setGrams(q)}
                />
              ))}
        </View>
      </Card>

      <View style={s.macros}>
        <MacroTile label="Protein" grams={n.protein} pct={share(n.protein, targets?.protein)} color={colors.protein} />
        <MacroTile label="Carbs" grams={n.carbs} pct={share(n.carbs, targets?.carbs)} color={colors.carbs} />
        <MacroTile label="Fat" grams={n.fat} pct={share(n.fat, targets?.fat)} color={colors.fat} />
      </View>

      <Text style={s.label}>Meal</Text>
      <View style={ui.row}>
        {MEALS.map((m) => (
          <Chip key={m.id} label={m.label} selected={m.id === meal} onPress={() => setMeal(m.id)} />
        ))}
      </View>

      <Pressable onPress={() => setDetails(!details)} accessibilityRole="button" style={{ paddingVertical: 10 }}>
        <Text style={s.more}>{details ? 'Hide nutrition details' : 'Show all nutrition details'}</Text>
      </Pressable>
      {details ? (
        <Card>
          <Row label="Energy" value={`${Math.round(n.kcal)} kcal / ${Math.round(n.kcal * KJ_PER_KCAL)} kJ`} />
          <Row label="Protein" value={`${n.protein.toFixed(1)} g`} />
          <Row label="Carbohydrates" value={`${n.carbs.toFixed(1)} g`} />
          <Row label="of which sugar" value={`${n.sugar.toFixed(1)} g`} indent />
          <Row label="Fat" value={`${n.fat.toFixed(1)} g`} />
          <Row label="Fiber" value={`${n.fiber.toFixed(1)} g`} />
          <Muted style={{ marginTop: 8 }}>For {grams} g. Values from the product label.</Muted>
        </Card>
      ) : null}
    </Screen>
  );
}

function MacroTile({ label, grams, pct, color }: { label: string; grams: number; pct: number; color: string }) {
  return (
    <View style={s.tile}>
      <Text style={[s.tileValue, { color }]}>{grams < 10 ? grams.toFixed(1) : Math.round(grams)} g</Text>
      <Text style={s.tileLabel}>{label}</Text>
      <View style={s.tileTrack}>
        <View style={[s.tileFill, { width: `${Math.min(100, pct)}%`, backgroundColor: color }]} />
      </View>
      <Text style={s.tilePct}>{pct}% of day</Text>
    </View>
  );
}

function Row({ label, value, indent }: { label: string; value: string; indent?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={{ color: indent ? colors.muted : colors.text, paddingLeft: indent ? 12 : 0 }}>{label}</Text>
      <Text style={{ color: colors.text, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 12 },
  heart: { padding: 4, alignSelf: 'flex-start' },
  image: { width: 72, height: 72, borderRadius: 16, backgroundColor: colors.card },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  dietTag: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 12 },
  macros: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  tile: { flex: 1, backgroundColor: colors.card, borderRadius: 16, padding: 12 },
  tileValue: { fontSize: 22, fontFamily: fonts.displayHeavy },
  tileLabel: { color: colors.text, fontWeight: '600' },
  tileTrack: { height: 5, borderRadius: 3, backgroundColor: colors.border, marginTop: 8, overflow: 'hidden' },
  tileFill: { height: 5, borderRadius: 3 },
  tilePct: { color: colors.muted, fontSize: 12, marginTop: 4 },
  label: { fontSize: 15, fontFamily: fonts.display, color: colors.text, marginBottom: 8 },
  more: { color: colors.primary, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
