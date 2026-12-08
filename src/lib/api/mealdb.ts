// TheMealDB: free recipe API (public test key "1", no sign-up needed).
import type { Food } from '../types';
import type { DietDef } from '../diets';
import { fetchJson } from './http';

const BASE = 'https://www.themealdb.com/api/json/v1/1';

export interface MealSummary {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
}

export interface MealDetail extends MealSummary {
  strCategory: string | null;
  strArea: string | null;
  strCountry?: string | null;
  strInstructions: string;
  strYoutube?: string | null;
  strSource?: string | null;
  ingredients: { name: string; measure: string }[];
}

/** Meal categories offered by TheMealDB, with an icon for the UI. */
export const MEAL_CATEGORIES: { name: string; icon: string }[] = [
  { name: 'Breakfast', icon: '🍳' },
  { name: 'Starter', icon: '🥗' },
  { name: 'Side', icon: '🥔' },
  { name: 'Chicken', icon: '🍗' },
  { name: 'Beef', icon: '🥩' },
  { name: 'Pork', icon: '🥓' },
  { name: 'Lamb', icon: '🍖' },
  { name: 'Goat', icon: '🐐' },
  { name: 'Seafood', icon: '🐟' },
  { name: 'Pasta', icon: '🍝' },
  { name: 'Vegetarian', icon: '🥦' },
  { name: 'Vegan', icon: '🌱' },
  { name: 'Dessert', icon: '🍰' },
  { name: 'Miscellaneous', icon: '🍲' },
];

const cache = new Map<string, unknown>();
async function cached<T>(path: string): Promise<T> {
  if (cache.has(path)) return cache.get(path) as T;
  const data = await fetchJson<T>(`${BASE}/${path}`);
  cache.set(path, data);
  return data;
}

export async function mealsByIngredient(ingredient: string): Promise<MealSummary[]> {
  const key = ingredient.trim().toLowerCase().replace(/\s+/g, '_');
  const data = await cached<{ meals: MealSummary[] | null }>(`filter.php?i=${encodeURIComponent(key)}`);
  return data.meals ?? [];
}

export async function mealsByArea(area: string): Promise<MealSummary[]> {
  const data = await cached<{ meals: MealSummary[] | null }>(`filter.php?a=${encodeURIComponent(area)}`);
  return data.meals ?? [];
}

export async function mealsByCategory(category: string): Promise<MealSummary[]> {
  const data = await cached<{ meals: MealSummary[] | null }>(`filter.php?c=${encodeURIComponent(category)}`);
  return data.meals ?? [];
}

// Recipe cards each load their details (for the time estimate), so cap parallel lookups
// to stay polite to the free API.
const MAX_PARALLEL = 4;
let active = 0;
const waiting: (() => void)[] = [];
async function limited<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX_PARALLEL) await new Promise<void>((r) => waiting.push(r));
  active++;
  try {
    return await task();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

export async function mealById(id: string): Promise<MealDetail | null> {
  const path = `lookup.php?i=${encodeURIComponent(id)}`;
  const data = cache.has(path)
    ? (cache.get(path) as { meals: Record<string, string | null>[] | null })
    : await limited(() => cached<{ meals: Record<string, string | null>[] | null }>(path));
  const m = data.meals?.[0];
  if (!m) return null;
  const ingredients: MealDetail['ingredients'] = [];
  for (let i = 1; i <= 20; i++) {
    const name = m[`strIngredient${i}`]?.trim();
    if (name) ingredients.push({ name, measure: m[`strMeasure${i}`]?.trim() ?? '' });
  }
  return {
    idMeal: m.idMeal ?? id,
    strMeal: m.strMeal ?? '',
    strMealThumb: m.strMealThumb ?? '',
    strCategory: m.strCategory,
    strArea: m.strArea,
    strCountry: m.strCountry,
    strInstructions: m.strInstructions ?? '',
    strYoutube: m.strYoutube,
    strSource: m.strSource,
    ingredients,
  };
}

export interface TimeEstimate {
  prepMin: number;
  cookMin: number;
  totalMin: number;
  /** The recipe mentions resting or marinating overnight. */
  overnight: boolean;
}

const roundTo5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/**
 * TheMealDB has no time field, so we estimate:
 * cooking = sum of the times mentioned in the steps ("simmer for 20 minutes"),
 * prep = based on how many ingredients need preparing.
 */
export function estimateTime(meal: Pick<MealDetail, 'strInstructions' | 'ingredients'>): TimeEstimate {
  const text = meal.strInstructions.toLowerCase();
  let cook = 0;
  const re = /(\d+(?:[.,]\d+)?|an?|half an?)\s*(?:(?:-|–|to)\s*(\d+(?:[.,]\d+)?)\s*)?(hours?|hrs?|minutes?|mins?)\b/g;
  for (const m of text.matchAll(re)) {
    const word = m[1];
    const base = word === 'a' || word === 'an' ? 1 : word.startsWith('half') ? 0.5 : parseFloat(word.replace(',', '.'));
    const value = m[2] ? parseFloat(m[2].replace(',', '.')) : base; // ranges: take the upper end
    const minutes = /^h/.test(m[3]) ? value * 60 : value;
    if (minutes > 0 && minutes <= 8 * 60) cook += minutes;
  }
  const prep = Math.min(30, Math.max(10, 5 + meal.ingredients.length * 1.5));
  const cookMin = cook > 0 ? roundTo5(cook) : 15; // nothing mentioned: assume a short cook
  const prepMin = roundTo5(prep);
  return { prepMin, cookMin, totalMin: prepMin + cookMin, overnight: /overnight/.test(text) };
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export interface RecipeResult extends MealSummary {
  /** Basket ingredients this recipe uses. */
  matches: string[];
  /** The recipe is from the local cuisine (see `area` in findRecipes). */
  local?: boolean;
}

/**
 * Recipes for the given ingredients and/or meal category, filtered by diet.
 * Recipes using more of the ingredients come first, then dishes from the local cuisine (`area`).
 * With `area.only`, only local dishes are returned.
 */
export async function findRecipes(
  ingredients: string[],
  category: string | null,
  diet: Pick<DietDef, 'allowedRecipeCategories' | 'excludedRecipeCategories'>,
  area?: { name: string; only: boolean },
): Promise<RecipeResult[] | null> {
  if (ingredients.length === 0 && !category && !area?.only) return null;
  // Local dishes only change the order, unless filtering by them: then a failed lookup is an error.
  const areaMeals = !area ? [] : area.only ? await mealsByArea(area.name) : await mealsByArea(area.name).catch(() => []);
  const localIds = new Set(areaMeals.map((m) => m.idMeal));

  let list: RecipeResult[];
  if (ingredients.length > 0) {
    const byId = new Map<string, RecipeResult>();
    const lists = await Promise.all(ingredients.map(mealsByIngredient));
    lists.forEach((meals, i) => {
      for (const m of meals) {
        const r = byId.get(m.idMeal) ?? { ...m, matches: [] };
        r.matches.push(ingredients[i]);
        byId.set(m.idMeal, r);
      }
    });
    list = [...byId.values()];
    if (category) {
      const inCat = new Set((await mealsByCategory(category)).map((m) => m.idMeal));
      list = list.filter((m) => inCat.has(m.idMeal));
    }
  } else {
    const base = category ? await mealsByCategory(category) : areaMeals;
    list = base.map((m) => ({ ...m, matches: [] }));
  }
  if (area?.only) list = list.filter((m) => localIds.has(m.idMeal));

  if (diet.allowedRecipeCategories) {
    const allowed = await Promise.all(diet.allowedRecipeCategories.map(mealsByCategory));
    const ids = new Set(allowed.flat().map((m) => m.idMeal));
    list = list.filter((m) => ids.has(m.idMeal));
  } else if (diet.excludedRecipeCategories.length > 0) {
    const excluded = await Promise.all(diet.excludedRecipeCategories.map(mealsByCategory));
    const ids = new Set(excluded.flat().map((m) => m.idMeal));
    list = list.filter((m) => !ids.has(m.idMeal));
  }

  list = list.map((m) => ({ ...m, local: localIds.has(m.idMeal) }));
  list.sort(
    (a, b) =>
      b.matches.length - a.matches.length || Number(!!b.local) - Number(!!a.local) || a.strMeal.localeCompare(b.strMeal),
  );
  return list.slice(0, 60);
}

let ingredientNames: string[] | null = null;
export async function allIngredients(): Promise<string[]> {
  if (ingredientNames) return ingredientNames;
  const data = await cached<{ meals: { strIngredient: string }[] | null }>('list.php?i=list');
  ingredientNames = (data.meals ?? []).map((m) => m.strIngredient).filter(Boolean);
  return ingredientNames;
}

/** Common German product words → English ingredient names. */
const GERMAN: Record<string, string> = {
  haferflocken: 'oats', hafer: 'oats', hähnchen: 'chicken', huhn: 'chicken', hühnerbrust: 'chicken breast',
  pute: 'turkey', truthahn: 'turkey', rind: 'beef', faschiertes: 'minced beef', hackfleisch: 'minced beef',
  schwein: 'pork', speck: 'bacon', schinken: 'ham', lachs: 'salmon', thunfisch: 'tuna', garnelen: 'prawns',
  ei: 'eggs', eier: 'eggs', milch: 'milk', käse: 'cheese', topfen: 'cream cheese', quark: 'cream cheese',
  joghurt: 'greek yogurt', jogurt: 'greek yogurt', butter: 'butter', sahne: 'double cream', obers: 'double cream',
  reis: 'rice', nudeln: 'spaghetti', spaghetti: 'spaghetti', kartoffel: 'potatoes', kartoffeln: 'potatoes',
  tomate: 'tomatoes', tomaten: 'tomatoes', zwiebel: 'onion', knoblauch: 'garlic', paprika: 'red pepper',
  karotte: 'carrots', karotten: 'carrots', spinat: 'spinach', brokkoli: 'broccoli', linsen: 'lentils',
  kichererbsen: 'chickpeas', bohnen: 'kidney beans', tofu: 'tofu', apfel: 'apple', äpfel: 'apple',
  banane: 'banana', bananen: 'banana', zitrone: 'lemon', mehl: 'flour', zucker: 'sugar', honig: 'honey',
  mandeln: 'almonds', walnüsse: 'walnuts', erdnussbutter: 'peanut butter', olivenöl: 'olive oil',
  mozzarella: 'mozzarella', feta: 'feta', parmesan: 'parmesan', champignons: 'mushrooms', pilze: 'mushrooms',
  avocado: 'avocado', gurke: 'cucumber', zucchini: 'courgettes', kokosmilch: 'coconut milk',
};

const MEAT_WORDS = new Set(['chicken', 'chicken breast', 'turkey', 'beef', 'minced beef', 'pork', 'bacon', 'ham', 'salmon', 'tuna', 'prawns']);

const singular =(s: string) => s.replace(/ies$/, 'y').replace(/(oes|ses)$/, (m) => m.slice(0, -2)).replace(/s$/, '');

/**
 * Pick the TheMealDB ingredient that best describes a product, using its
 * Open Food Facts categories (most specific last) and its name.
 */
export async function ingredientForFood(food: Pick<Food, 'name' | 'categories'>): Promise<string | null> {
  return matchIngredient(food, await allIngredients());
}

/** Same as ingredientForFood, using an ingredient list that is already loaded. */
export function matchIngredient(food: Pick<Food, 'name' | 'categories'>, names: string[]): string | null {
  const index = new Map<string, string>();
  for (const n of names) {
    index.set(n.toLowerCase(), n);
    index.set(singular(n.toLowerCase()), n);
  }
  const lookup = (s: string) => index.get(s) ?? index.get(singular(s));

  const candidates: string[] = [];
  const cats = (food.categories ?? []).filter((c) => c.startsWith('en:')).reverse();
  // Meat substitutes are often named after meat ("Hähnchen-Art"): never map them to meat.
  const meatAnalogue = cats.some((c) => /meat-(analogues|alternatives)|meat-substitutes/.test(c));
  if (meatAnalogue) candidates.push('tofu');
  for (const c of cats) candidates.push(c.slice(3).replace(/-/g, ' '));

  const words = food.name.toLowerCase().split(/[\s,./()-]+/).filter(Boolean);
  for (const w of words) if (GERMAN[w] && !(meatAnalogue && MEAT_WORDS.has(GERMAN[w]))) candidates.push(GERMAN[w]);
  for (let i = 0; i < words.length - 1; i++) candidates.push(`${words[i]} ${words[i + 1]}`);
  candidates.push(...words);

  for (const c of candidates) {
    const hit = lookup(c);
    if (hit) return hit;
  }
  return null;
}
