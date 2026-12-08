import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '@/state/AppContext';
import { recipeNutrition } from '@/lib/customRecipes';
import { GENERIC_FOODS } from '@/lib/genericFoods';
import { uid } from '@/lib/dates';
import type { CustomRecipe, Food } from '@/lib/types';
import { BottomBar, Button, Card, Chip, Field, H2, Muted, Screen, Stepper, styles as ui } from '@/components/ui';
import { colors, fonts } from '@/components/theme';

export default function EditRecipe() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { myRecipes } = useApp();
  const existing = id ? myRecipes.find((r) => r.id === id) : undefined;
  // Key by id so the form resets when switching between recipes.
  return <Editor key={existing?.id ?? 'new'} existing={existing} />;
}

function Editor({ existing }: { existing?: CustomRecipe }) {
  const { favorites, recentFoods, saveRecipe } = useApp();
  const [name, setName] = useState(existing?.name ?? '');
  const [servings, setServings] = useState(existing?.servings ?? 2);
  const [time, setTime] = useState(existing?.timeMin ? String(existing.timeMin) : '');
  const [items, setItems] = useState(existing?.items ?? []);
  const [steps, setSteps] = useState(existing?.steps ?? '');
  const [moreFoods, setMoreFoods] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const used = new Set(items.map((i) => i.food.id));
  const add = (food: Food) => {
    setItems((list) => [...list, { food, grams: Math.round(food.servingG ?? 100) }]);
    setError(null);
  };
  const setGrams = (foodId: string, grams: number) =>
    setItems((list) => list.map((i) => (i.food.id === foodId ? { ...i, grams } : i)));
  const remove = (foodId: string) => setItems((list) => list.filter((i) => i.food.id !== foodId));

  const others = [...recentFoods, ...GENERIC_FOODS].filter(
    (f, i, all) => !favorites.some((x) => x.id === f.id) && all.findIndex((x) => x.id === f.id) === i,
  );
  const n = recipeNutrition({ items, servings });

  const save = () => {
    if (!name.trim()) return setError('Give your recipe a name.');
    if (items.length === 0) return setError('Add at least one ingredient.');
    if (items.some((i) => !(i.grams > 0))) return setError('Every ingredient needs an amount in grams.');
    const t = parseInt(time, 10);
    const recipe: CustomRecipe = {
      id: existing?.id ?? uid(),
      name: name.trim(),
      servings,
      timeMin: t > 0 ? t : undefined,
      items,
      steps: steps.trim(),
      createdAt: existing?.createdAt ?? Date.now(),
    };
    saveRecipe(recipe);
    router.replace({ pathname: '/my-recipe/[id]', params: { id: recipe.id } });
  };

  return (
    <Screen
      footer={
        <BottomBar>
          {error ? <Text style={s.error}>{error}</Text> : null}
          <Button title={existing ? 'Save changes' : 'Save recipe'} onPress={save} />
        </BottomBar>
      }
    >
      <Stack.Screen options={{ title: existing ? 'Edit recipe' : 'New recipe' }} />
      <Field label="Recipe name" value={name} onChangeText={setName} placeholder="e.g. Skyr berry bowl" />

      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end', marginBottom: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={ui.label}>Servings</Text>
          <Card style={{ marginBottom: 0, paddingVertical: 8 }}>
            <Stepper value={servings} onChange={(v) => setServings(Math.max(1, v))} step={1} min={1} unit="" />
          </Card>
        </View>
        <View style={{ width: 120 }}>
          <Field label="Time (min)" value={time} onChangeText={setTime} keyboardType="number-pad" placeholder="20" />
        </View>
      </View>

      <H2>Ingredients</H2>
      {items.length === 0 ? <Muted style={{ marginBottom: 8 }}>Pick foods below to add them.</Muted> : null}
      {items.length > 0 ? (
        <Card style={{ paddingVertical: 4 }}>
          {items.map((i) => (
            <View key={i.food.id} style={s.item}>
              <Text style={s.itemName} numberOfLines={2}>
                {i.food.name}
              </Text>
              <TextInput
                value={i.grams ? String(i.grams) : ''}
                onChangeText={(t) => setGrams(i.food.id, parseInt(t, 10) || 0)}
                keyboardType="number-pad"
                style={s.grams}
                accessibilityLabel={`Grams of ${i.food.name}`}
              />
              <Text style={s.unit}>g</Text>
              <Pressable onPress={() => remove(i.food.id)} hitSlop={10} accessibilityLabel={`Remove ${i.food.name}`}>
                <Ionicons name="close-circle" size={22} color={colors.muted} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      <Text style={s.pickTitle}>From your favorites</Text>
      {favorites.length === 0 ? (
        <Muted style={{ marginBottom: 8 }}>No favorites yet. Tap ♡ on a food to save it here.</Muted>
      ) : (
        <View style={ui.row}>
          {favorites.filter((f) => !used.has(f.id)).map((f) => (
            <Chip key={f.id} label={`♥ ${short(f.name)}`} onPress={() => add(f)} />
          ))}
          {favorites.every((f) => used.has(f.id)) ? <Muted>All favorites added.</Muted> : null}
        </View>
      )}
      <Pressable onPress={() => setMoreFoods(!moreFoods)} accessibilityRole="button" style={{ paddingVertical: 8 }}>
        <Text style={s.more}>{moreFoods ? 'Hide other foods' : 'Add other foods'}</Text>
      </Pressable>
      {moreFoods ? (
        <View style={ui.row}>
          {others.filter((f) => !used.has(f.id)).slice(0, 30).map((f) => (
            <Chip key={f.id} label={`+ ${short(f.name)}`} onPress={() => add(f)} />
          ))}
        </View>
      ) : null}

      {items.length > 0 ? (
        <Card style={s.summary}>
          <Text style={s.summaryKcal}>{Math.round(n.perServing.kcal)} kcal</Text>
          <Text style={s.summaryText}>
            per serving ({Math.round(n.gramsPerServing)} g): protein {Math.round(n.perServing.protein)} g, carbs{' '}
            {Math.round(n.perServing.carbs)} g, fat {Math.round(n.perServing.fat)} g
          </Text>
        </Card>
      ) : null}

      <H2>Steps (optional)</H2>
      <TextInput
        value={steps}
        onChangeText={setSteps}
        placeholder={'One step per line, e.g.\nMix skyr and oats\nTop with berries'}
        placeholderTextColor={colors.muted}
        multiline
        style={[ui.input, { minHeight: 120, textAlignVertical: 'top' }]}
      />
    </Screen>
  );
}

const short = (name: string) => (name.length > 28 ? `${name.slice(0, 26)}…` : name);

const s = StyleSheet.create({
  error: { color: colors.danger, textAlign: 'center', marginBottom: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemName: { flex: 1, color: colors.text },
  grams: {
    width: 64,
    textAlign: 'right',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 16,
    color: colors.text,
  },
  unit: { color: colors.muted },
  pickTitle: { fontSize: 15, fontFamily: fonts.display, color: colors.text, marginTop: 8, marginBottom: 8 },
  more: { color: colors.primary, fontWeight: '700' },
  summary: { backgroundColor: colors.primary, marginTop: 8 },
  summaryKcal: { fontFamily: fonts.displayHeavy, fontSize: 28, color: colors.onPrimary },
  summaryText: { color: colors.onPrimaryMuted },
});
