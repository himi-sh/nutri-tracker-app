import type { DietId, Food } from './types';

export interface DietDef {
  id: DietId;
  label: string;
  description: string;
  /** Extra protein (g/kg) on top of the goal-based amount. */
  proteinBonusPerKg: number;
  /** Share of calories from fat when carbs are not fixed. */
  fatShare: number;
  /** Fixed daily carbs (g) for low-carb style diets. */
  fixedCarbsG?: number;
  /** Open Food Facts label filter for label-based diets (nutrient diets are filtered with fitsDiet). */
  productQuery: string;
  /** Recipe categories (TheMealDB) that do not fit this diet. */
  excludedRecipeCategories: string[];
  /** If set, only recipes from these categories are shown (strict diets). */
  allowedRecipeCategories?: string[];
}

const MEAT = ['Beef', 'Chicken', 'Goat', 'Lamb', 'Pork', 'Seafood'];

export const DIETS: Record<DietId, DietDef> = {
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    description: 'Mixed diet, ~30% calories from fat',
    proteinBonusPerKg: 0,
    fatShare: 0.3,
    productQuery: '',
    excludedRecipeCategories: [],
  },
  high_protein: {
    id: 'high_protein',
    label: 'High protein',
    description: 'Extra protein for muscle and satiety',
    proteinBonusPerKg: 0.4,
    fatShare: 0.3,
    productQuery: '',
    excludedRecipeCategories: ['Dessert'],
  },
  low_carb: {
    id: 'low_carb',
    label: 'Low carb',
    description: 'About 100 g carbs per day',
    proteinBonusPerKg: 0.2,
    fatShare: 0.4,
    fixedCarbsG: 100,
    productQuery: '',
    excludedRecipeCategories: ['Pasta', 'Dessert'],
  },
  keto: {
    id: 'keto',
    label: 'Keto',
    description: 'About 30 g carbs per day, high fat',
    proteinBonusPerKg: 0,
    fatShare: 0.7,
    fixedCarbsG: 30,
    productQuery: '',
    excludedRecipeCategories: ['Pasta', 'Dessert', 'Side'],
  },
  vegetarian: {
    id: 'vegetarian',
    label: 'Vegetarian',
    description: 'No meat or fish',
    proteinBonusPerKg: 0,
    fatShare: 0.3,
    productQuery: 'labels_tags:"en:vegetarian"',
    excludedRecipeCategories: MEAT,
    allowedRecipeCategories: ['Vegetarian', 'Vegan', 'Dessert'],
  },
  vegan: {
    id: 'vegan',
    label: 'Vegan',
    description: 'Plant-based only',
    proteinBonusPerKg: 0,
    fatShare: 0.3,
    productQuery: 'labels_tags:"en:vegan"',
    excludedRecipeCategories: MEAT,
    allowedRecipeCategories: ['Vegan'],
  },
};

export const DIET_LIST = Object.values(DIETS);

/**
 * The diets that actually apply. A stricter diet replaces the one it includes
 * (keto → low carb, vegan → vegetarian), and Balanced only counts on its own.
 */
export function activeDiets(ids: readonly DietId[]): DietId[] {
  const set = new Set(ids);
  if (set.has('keto')) set.delete('low_carb');
  if (set.has('vegan')) set.delete('vegetarian');
  if (set.size > 1) set.delete('balanced');
  if (set.size === 0) set.add('balanced');
  return DIET_LIST.map((d) => d.id).filter((id) => set.has(id));
}

/** True when no diet restricts foods (only Balanced applies). */
export function isBalancedOnly(ids: readonly DietId[]): boolean {
  const active = activeDiets(ids);
  return active.length === 1 && active[0] === 'balanced';
}

export interface CombinedDiet extends Omit<DietDef, 'id' | 'description'> {
  ids: DietId[];
}

/** Merges several diets into one rule set: the strictest value of each setting wins. */
export function combineDiets(ids: readonly DietId[]): CombinedDiet {
  const list = activeDiets(ids).map((id) => DIETS[id]);
  const carbLimits = list.map((d) => d.fixedCarbsG).filter((g): g is number => g !== undefined);
  const excluded = [...new Set(list.flatMap((d) => d.excludedRecipeCategories))];
  const allowedLists = list.flatMap((d) => (d.allowedRecipeCategories ? [d.allowedRecipeCategories] : []));
  const allowed =
    allowedLists.length > 0
      ? allowedLists.reduce((a, b) => a.filter((c) => b.includes(c))).filter((c) => !excluded.includes(c))
      : undefined;
  return {
    ids: list.map((d) => d.id),
    label: list.map((d, i) => (i === 0 ? d.label : d.label.toLowerCase())).join(' + '),
    proteinBonusPerKg: Math.max(...list.map((d) => d.proteinBonusPerKg)),
    fatShare: Math.max(...list.map((d) => d.fatShare)),
    fixedCarbsG: carbLimits.length > 0 ? Math.min(...carbLimits) : undefined,
    productQuery: list.map((d) => d.productQuery).filter(Boolean).join(' '),
    excludedRecipeCategories: excluded,
    allowedRecipeCategories: allowed,
  };
}

/** A food fits only if it fits every selected diet. */
export function fitsDiets(food: Food, ids: readonly DietId[]): boolean {
  return activeDiets(ids).every((id) => fitsDiet(food, id));
}

/** Quick client-side check, used to badge foods that fit the user's diet. */
export function fitsDiet(food: Food, diet: DietId): boolean {
  const n = food.per100g;
  const labels = food.labels ?? [];
  // Can't judge nutrient-based diets without full label data.
  if (food.incomplete && (diet === 'high_protein' || diet === 'low_carb' || diet === 'keto')) return false;
  switch (diet) {
    case 'high_protein':
      // Sauces like soy sauce are protein-dense per kcal but not a protein source.
      if (food.categories?.some((c) => c === 'en:condiments' || c === 'en:sauces')) return false;
      return n.protein >= 15 || (n.kcal > 0 && (n.protein * 4) / n.kcal >= 0.3);
    case 'low_carb':
      return n.carbs <= 10;
    case 'keto':
      return n.carbs <= 5;
    case 'vegetarian':
      return labels.includes('en:vegetarian') || labels.includes('en:vegan');
    case 'vegan':
      return labels.includes('en:vegan');
    default:
      return true;
  }
}
