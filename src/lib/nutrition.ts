import type { Activity, Goal, Nutrients, Profile, Targets } from './types';
import { combineDiets } from './diets';

export const ACTIVITY_LABELS: Record<Activity, { label: string; factor: number; hint: string }> = {
  sedentary: { label: 'Sedentary', factor: 1.2, hint: 'Desk job, little exercise' },
  light: { label: 'Light', factor: 1.375, hint: 'Exercise 1–3 days/week' },
  moderate: { label: 'Moderate', factor: 1.55, hint: 'Exercise 3–5 days/week' },
  active: { label: 'Active', factor: 1.725, hint: 'Exercise 6–7 days/week' },
  very_active: { label: 'Very active', factor: 1.9, hint: 'Physical job + training' },
};

export const GOAL_LABELS: Record<Goal, string> = {
  lose: 'Lose weight',
  maintain: 'Maintain weight',
  gain: 'Gain muscle / weight',
};

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 };

export const KJ_PER_KCAL = 4.184;

/** Mifflin-St Jeor basal metabolic rate. */
export function bmr(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'age'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return base + (p.sex === 'male' ? 5 : -161);
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export function bmiCategory(value: number): string {
  if (value < 18.5) return 'Underweight';
  if (value < 25) return 'Normal';
  if (value < 30) return 'Overweight';
  return 'Obese';
}

export function computeTargets(p: Profile): Targets {
  const b = bmr(p);
  const tdee = b * ACTIVITY_LABELS[p.activity].factor;
  const diet = combineDiets(p.diets);

  let kcal = tdee;
  if (p.goal === 'lose') kcal = tdee - Math.min(500, tdee * 0.2);
  if (p.goal === 'gain') kcal = tdee + 300;
  kcal = Math.max(kcal, p.sex === 'male' ? 1500 : 1200);

  // Protein in g per kg body weight depends on goal, boosted by high-protein diet.
  const perKg = { lose: 1.8, maintain: 1.4, gain: 1.8 }[p.goal] + diet.proteinBonusPerKg;
  let protein = Math.min(perKg * p.weightKg, (kcal * 0.35) / 4);

  let carbs: number;
  let fat: number;
  if (diet.fixedCarbsG !== undefined) {
    carbs = diet.fixedCarbsG;
    fat = Math.max(0, (kcal - protein * 4 - carbs * 4) / 9);
  } else {
    fat = (kcal * diet.fatShare) / 9;
    carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);
  }

  const fiber = Math.max(25, (kcal / 1000) * 14);
  const sugar = (kcal * 0.1) / 4;

  return {
    bmr: Math.round(b),
    tdee: Math.round(tdee),
    kcal: Math.round(kcal),
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fat: Math.round(fat),
    fiber: Math.round(fiber),
    sugar: Math.round(sugar),
  };
}

/** Estimated weeks to reach the target weight (7700 kcal ≈ 1 kg body fat). */
export function weeksToTarget(p: Profile, t: Targets): number | null {
  if (!p.targetWeightKg || p.goal === 'maintain') return null;
  const dailyDelta = Math.abs(t.tdee - t.kcal);
  const kgToGo = Math.abs(p.weightKg - p.targetWeightKg);
  if (dailyDelta < 50 || kgToGo < 0.1) return null;
  return Math.ceil((kgToGo * 7700) / (dailyDelta * 7));
}

export function scale(per100g: Nutrients, grams: number): Nutrients {
  const f = grams / 100;
  return {
    kcal: per100g.kcal * f,
    protein: per100g.protein * f,
    carbs: per100g.carbs * f,
    fat: per100g.fat * f,
    fiber: per100g.fiber * f,
    sugar: per100g.sugar * f,
  };
}

export function sum(list: Nutrients[]): Nutrients {
  return list.reduce(
    (acc, n) => ({
      kcal: acc.kcal + n.kcal,
      protein: acc.protein + n.protein,
      carbs: acc.carbs + n.carbs,
      fat: acc.fat + n.fat,
      fiber: acc.fiber + n.fiber,
      sugar: acc.sugar + n.sugar,
    }),
    { ...ZERO },
  );
}
