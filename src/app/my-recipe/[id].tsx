import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useApp } from '@/state/AppContext';
import { recipeNutrition } from '@/lib/customRecipes';
import { formatMinutes } from '@/lib/api/mealdb';
import { dateKey } from '@/lib/dates';
import { MEALS, mealForNow } from '@/lib/meals';
import type { Meal } from '@/lib/types';
import { BottomBar, Button, Card, Chip, H1, H2, Loading, Muted, Screen, styles as ui } from '@/components/ui';
import { colors, fonts } from '@/components/theme';

function confirmDelete(name: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`Delete “${name}”?`)) onYes();
    return;
  }
  Alert.alert('Delete recipe', `Delete “${name}”?`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onYes },
  ]);
}

export default function MyRecipe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready, myRecipes, addEntry, deleteRecipe } = useApp();
  const [meal, setMeal] = useState<Meal>(mealForNow());
  const [saving, setSaving] = useState(false);
  const recipe = myRecipes.find((r) => r.id === id);

  if (!ready) return <Loading />;
  if (!recipe) {
    return (
      <Screen>
        <Muted>This recipe was deleted.</Muted>
        <Button title="Back to recipes" onPress={() => router.back()} style={{ marginTop: 12 }} />
      </Screen>
    );
  }

  const n = recipeNutrition(recipe);
  const steps = recipe.steps.split(/\r?\n+/).map((x) => x.trim()).filter(Boolean);

  const logServing = async () => {
    setSaving(true);
    await addEntry({
      date: dateKey(),
      meal,
      foodName: `${recipe.name} (1 serving)`,
      grams: Math.round(n.gramsPerServing),
      nutrients: n.perServing,
    });
    setSaving(false);
    router.dismissTo('/');
  };

  return (
    <Screen
      footer={
        <BottomBar>
          <View style={[ui.row, { marginBottom: 6 }]}>
            {MEALS.map((m) => (
              <Chip key={m.id} label={m.label} selected={meal === m.id} onPress={() => setMeal(m.id)} />
            ))}
          </View>
          <Button
            title={`Log 1 serving · ${Math.round(n.perServing.kcal)} kcal`}
            onPress={logServing}
            loading={saving}
          />
        </BottomBar>
      }
    >
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/my-recipe/edit', params: { id: recipe.id } })}
              accessibilityRole="button"
              hitSlop={10}
            >
              <Text style={s.edit}>Edit</Text>
            </Pressable>
          ),
        }}
      />
      <H1>{recipe.name}</H1>
      <Muted style={{ marginBottom: 14 }}>
        {recipe.servings} serving{recipe.servings > 1 ? 's' : ''}
        {recipe.timeMin ? `, ready in ${formatMinutes(recipe.timeMin)}` : ''}
      </Muted>

      <View style={s.hero}>
        <Text style={s.kcal}>{Math.round(n.perServing.kcal)}</Text>
        <Text style={s.kcalLabel}>kcal per serving ({Math.round(n.gramsPerServing)} g)</Text>
        <View style={s.macros}>
          <Macro label="Protein" value={n.perServing.protein} />
          <Macro label="Carbs" value={n.perServing.carbs} />
          <Macro label="Fat" value={n.perServing.fat} />
        </View>
      </View>

      <Card>
        <H2>Ingredients</H2>
        {recipe.items.map((i) => (
          <View key={i.food.id} style={s.row}>
            <Text style={{ color: colors.text, flex: 1 }} numberOfLines={2}>
              {i.food.name}
            </Text>
            <Text style={{ color: colors.muted }}>{i.grams} g</Text>
          </View>
        ))}
      </Card>

      {steps.length > 0 ? (
        <Card>
          <H2>Steps</H2>
          {steps.map((step, i) => (
            <View key={i} style={s.step}>
              <Text style={s.stepNum}>{i + 1}</Text>
              <Text style={s.stepText}>{step}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Pressable
        onPress={() =>
          confirmDelete(recipe.name, () => {
            deleteRecipe(recipe.id);
            router.back();
          })
        }
        accessibilityRole="button"
        style={{ alignSelf: 'center', padding: 12 }}
      >
        <Text style={{ color: colors.danger, fontWeight: '600' }}>Delete recipe</Text>
      </Pressable>
    </Screen>
  );
}

function Macro({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={s.macroValue}>{Math.round(value)} g</Text>
      <Text style={s.macroLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  edit: { color: colors.primary, fontWeight: '700', fontSize: 16, marginRight: 16 },
  hero: { backgroundColor: colors.primary, borderRadius: 24, padding: 20, alignItems: 'center', marginBottom: 12 },
  kcal: { fontFamily: fonts.displayHeavy, fontSize: 48, color: colors.onPrimary, lineHeight: 54 },
  kcalLabel: { color: colors.onPrimaryMuted },
  macros: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 16 },
  macroValue: { fontFamily: fonts.display, fontSize: 20, color: colors.onPrimary },
  macroLabel: { color: colors.onPrimaryMuted, fontSize: 13 },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  step: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    color: colors.primary,
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '700',
    overflow: 'hidden',
  },
  stepText: { flex: 1, color: colors.text, lineHeight: 21 },
});
