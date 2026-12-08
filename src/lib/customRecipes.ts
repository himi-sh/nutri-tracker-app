import type { CustomRecipe, Nutrients } from './types';
import { scale, sum } from './nutrition';

/** Nutrition of the whole dish and of one serving. */
export function recipeNutrition(r: Pick<CustomRecipe, 'items' | 'servings'>) {
  const total = sum(r.items.map((i) => scale(i.food.per100g, i.grams)));
  const grams = r.items.reduce((g, i) => g + i.grams, 0);
  const servings = Math.max(1, r.servings);
  const perServing: Nutrients = {
    kcal: total.kcal / servings,
    protein: total.protein / servings,
    carbs: total.carbs / servings,
    fat: total.fat / servings,
    fiber: total.fiber / servings,
    sugar: total.sugar / servings,
  };
  return { total, perServing, grams, gramsPerServing: grams / servings };
}
