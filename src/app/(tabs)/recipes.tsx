import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '@/state/AppContext';
import {
  allIngredients,
  estimateTime,
  findRecipes,
  formatMinutes,
  MEAL_CATEGORIES,
  matchIngredient,
  mealById,
  type RecipeResult,
} from '@/lib/api/mealdb';
import { recipeNutrition } from '@/lib/customRecipes';
import { useToast } from '@/lib/useToast';
import { combineDiets, isBalancedOnly } from '@/lib/diets';
import { REGIONS } from '@/lib/regions';
import { uid } from '@/lib/dates';
import { useAsync } from '@/lib/useAsync';
import { Button, Card, Chip, ErrorBox, Fab, Loading, Muted, Screen, Toast, styles as ui } from '@/components/ui';
import { colors, fonts } from '@/components/theme';

export default function Recipes() {
  const [tab, setTab] = useState<'ideas' | 'mine'>('ideas');
  return (
    <View style={{ flex: 1 }}>
      <View style={s.tabs}>
        {(['ideas', 'mine'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            style={[s.tab, tab === t && s.tabOn]}
          >
            <Text style={[s.tabText, tab === t && s.tabTextOn]}>{t === 'ideas' ? 'Ideas' : 'My recipes'}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'ideas' ? <Ideas /> : <MyRecipes />}
    </View>
  );
}

function MyRecipes() {
  const { myRecipes, favorites } = useApp();
  const create = () => router.push('/my-recipe/edit');
  return (
    <Screen overlay={myRecipes.length > 0 ? <Fab label="New recipe" onPress={create} /> : undefined}>
      {myRecipes.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
          <Text style={{ fontSize: 40 }}>🥣</Text>
          <Text style={s.emptyTitle}>Cook with your favorites</Text>
          <Muted style={{ textAlign: 'center', marginBottom: 16 }}>
            {favorites.length > 0
              ? `Combine your ${favorites.length} favorite food${favorites.length > 1 ? 's' : ''} into your own recipe. We calculate the nutrition per serving.`
              : 'Tap ♡ on foods you like, then combine them into your own recipe. We calculate the nutrition per serving.'}
          </Muted>
          <Button title="Create a recipe" onPress={create} />
        </Card>
      ) : (
        myRecipes.map((r) => {
          const n = recipeNutrition(r);
          return (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/my-recipe/[id]', params: { id: r.id } })}
            >
              <Card style={s.mine}>
                <View style={{ flex: 1 }}>
                  <Text style={s.mineName}>{r.name}</Text>
                  <Muted>
                    {r.items.length} ingredient{r.items.length > 1 ? 's' : ''}
                    {r.timeMin ? `, ${formatMinutes(r.timeMin)}` : ''}
                  </Muted>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.mineKcal}>{Math.round(n.perServing.kcal)} kcal</Text>
                  <Text style={{ color: colors.protein, fontSize: 13 }}>
                    {Math.round(n.perServing.protein)} g protein
                  </Text>
                </View>
              </Card>
            </Pressable>
          );
        })
      )}
      {myRecipes.length > 0 ? <Muted style={{ textAlign: 'center' }}>Values per serving</Muted> : null}
    </Screen>
  );
}

function Ideas() {
  const { profile, basket, favorites, addToBasket, removeFromBasket, clearBasket, region } = useApp();
  const local = REGIONS[region];
  // Only dishes from the local cuisine (e.g. Indian); combines with the meal type.
  const [localOnly, setLocalOnly] = useState(false);
  const [toast, showToast] = useToast();
  const dietIds = profile?.diets;
  const diet = useMemo(() => combineDiets(dietIds ?? ['balanced']), [dietIds]);
  const [selected, setSelected] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [ingredients, setIngredients] = useState<string[]>([]);

  // Meal categories that fit the user's diet.
  const categories = useMemo(
    () =>
      MEAL_CATEGORIES.filter((c) =>
        diet.allowedRecipeCategories
          ? diet.allowedRecipeCategories.includes(c.name)
          : !diet.excludedRecipeCategories.includes(c.name),
      ),
    [diet],
  );
  // With nothing chosen yet, start with breakfast ideas so the screen is never empty.
  const fallback = categories.find((c) => c.name === 'Breakfast')?.name ?? categories[0]?.name ?? null;
  const picked = categories.some((c) => c.name === selected) ? selected : null;
  const category = picked ?? (basket.length === 0 && !localOnly ? fallback : null);

  useEffect(() => {
    allIngredients().then(setIngredients).catch(() => {});
  }, []);

  const basketIngredients = basket.map((b) => b.ingredient);
  const recipes = useAsync(
    () => findRecipes(basketIngredients, category, diet, { name: local.mealArea, only: localOnly }),
    JSON.stringify([basketIngredients, category, diet.ids, local.mealArea, localOnly]),
  );

  const suggestions = useMemo(() => {
    const t = input.trim().toLowerCase();
    if (t.length < 2) return [];
    const have = new Set(basketIngredients.map((b) => b.toLowerCase()));
    return ingredients.filter((n) => n.toLowerCase().includes(t) && !have.has(n.toLowerCase())).slice(0, 6);
  }, [input, ingredients, basketIngredients]);

  const results = recipes.data;

  const addFavorites = () => {
    let added = 0;
    for (const f of favorites) {
      const ingredient = matchIngredient(f, ingredients);
      if (ingredient && !basketIngredients.includes(ingredient)) {
        addToBasket({ id: uid(), name: f.name, ingredient });
        added++;
      }
    }
    showToast(added ? `Added ${added} favorite${added > 1 ? 's' : ''} to your ingredients` : 'Your favorites are already added, or have no recipe match.');
  };

  return (
    <Screen overlay={<Toast message={toast} />}>
      {/* Ingredients the user has */}
      <Card>
        <View style={ui.between}>
          <Text style={s.cardTitle}>What do you have?</Text>
          {basket.length > 0 ? (
            <Text onPress={clearBasket} style={s.clear} accessibilityRole="button">
              Clear all
            </Text>
          ) : null}
        </View>
        {basket.length > 0 ? (
          <View style={[ui.row, { marginBottom: 4 }]}>
            {basket.map((b) => (
              <Chip key={b.id} label={b.ingredient} selected onRemove={() => removeFromBasket(b.id)} />
            ))}
          </View>
        ) : null}
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Type an ingredient, e.g. eggs"
          placeholderTextColor={colors.muted}
          style={s.input}
          autoCorrect={false}
        />
        {suggestions.length > 0 ? (
          <View style={[ui.row, { marginTop: 8 }]}>
            {suggestions.map((name) => (
              <Chip
                key={name}
                label={`+ ${name}`}
                onPress={() => {
                  addToBasket({ id: uid(), name, ingredient: name });
                  setInput('');
                }}
              />
            ))}
          </View>
        ) : input.trim().length >= 2 && ingredients.length > 0 ? (
          <Muted style={{ marginTop: 6 }}>Not found. Try the English name, like “oats” for Haferflocken.</Muted>
        ) : null}
        {favorites.length > 0 && ingredients.length > 0 ? (
          <Pressable onPress={addFavorites} accessibilityRole="button" style={{ marginTop: 10 }}>
            <Text style={{ color: colors.protein, fontWeight: '700' }}>♥ Use my favorites ({favorites.length})</Text>
          </Pressable>
        ) : null}
      </Card>

      {/* Meal categories */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }} contentContainerStyle={{ paddingRight: 8 }}>
        <Chip label={`${local.flag} ${local.cuisine}`} selected={localOnly} onPress={() => setLocalOnly((v) => !v)} />
        {basket.length > 0 ? <Chip label="Any meal" selected={category === null} onPress={() => setSelected(null)} /> : null}
        {categories.map((c) => (
          <Chip
            key={c.name}
            label={`${c.icon} ${c.name}`}
            selected={category === c.name}
            onPress={() => setSelected(c.name === picked && (basket.length > 0 || localOnly) ? null : c.name)}
          />
        ))}
      </ScrollView>
      {!isBalancedOnly(diet.ids) ? (
        <Muted style={{ marginBottom: 10, marginLeft: 4 }}>Showing recipes that suit a {diet.label.toLowerCase()} diet.</Muted>
      ) : null}

      {recipes.error ? <ErrorBox message="Recipes couldn’t load. Check your connection." onRetry={recipes.reload} /> : null}
      {recipes.loading ? <Loading text="Finding recipes…" /> : null}
      {!recipes.loading && results?.length === 0 ? (
        <Muted style={{ textAlign: 'center', marginTop: 16 }}>
          {localOnly
            ? `No ${local.cuisine} recipes match all of this. Tap ${local.cuisine} again to see dishes from everywhere.`
            : 'No recipes match all of this. Remove an ingredient or pick another meal type.'}
        </Muted>
      ) : null}

      {!recipes.loading && results && results.length > 0 ? (
        <>
          <View style={s.grid}>
            {results.map((r) => (
              <RecipeCard key={r.idMeal} recipe={r} total={basket.length} flag={local.flag} />
            ))}
          </View>
          <Muted style={{ textAlign: 'center', marginTop: 8 }}>Recipes from TheMealDB</Muted>
        </>
      ) : null}
    </Screen>
  );
}

function RecipeCard({ recipe, total, flag }: { recipe: RecipeResult; total: number; flag: string }) {
  // Details load lazily (cached, max 4 at a time) to estimate the cooking time.
  const detail = useAsync(() => mealById(recipe.idMeal), recipe.idMeal);
  const time = detail.data ? estimateTime(detail.data) : null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.idMeal } })}
      style={({ pressed }) => [s.recipe, pressed && { opacity: 0.8 }]}
    >
      <Image source={{ uri: `${recipe.strMealThumb}/medium` }} style={s.thumb} />
      {recipe.matches.length > 0 ? (
        <View style={s.match}>
          <Text style={s.matchText}>
            Uses {recipe.matches.length} of {total}
          </Text>
        </View>
      ) : null}
      {recipe.local ? (
        <View style={s.flag} accessibilityLabel="Local dish">
          <Text>{flag}</Text>
        </View>
      ) : null}
      <View style={s.titleBox}>
        <Text style={s.title} numberOfLines={2}>
          {recipe.strMeal}
        </Text>
        <Text style={s.time}>{time ? `⏱ about ${formatMinutes(time.totalMin)}` : ' '}</Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: 24,
    padding: 4,
  },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 20, alignItems: 'center' },
  tabOn: { backgroundColor: colors.card },
  tabText: { fontWeight: '600', color: colors.muted, fontSize: 15 },
  tabTextOn: { color: colors.primary, fontFamily: fonts.display },
  emptyTitle: { fontSize: 19, fontFamily: fonts.display, color: colors.text, marginTop: 8, marginBottom: 6 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mineName: { fontSize: 17, fontFamily: fonts.display, color: colors.text, marginBottom: 2 },
  mineKcal: { fontSize: 18, fontFamily: fonts.displayHeavy, color: colors.text },
  cardTitle: { fontSize: 18, fontFamily: fonts.display, color: colors.text, marginBottom: 8 },
  clear: { color: colors.danger, fontWeight: '600', marginBottom: 8 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  recipe: { width: '48.5%', backgroundColor: colors.card, borderRadius: 18, marginBottom: 12, overflow: 'hidden' },
  thumb: { width: '100%', aspectRatio: 1, backgroundColor: colors.primarySoft },
  match: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  matchText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  flag: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  titleBox: { padding: 10, height: 82 },
  time: { color: colors.muted, fontSize: 12, marginTop: 'auto' },
  title: { fontFamily: fonts.displayMedium, fontSize: 15, lineHeight: 20, color: colors.text },
});
