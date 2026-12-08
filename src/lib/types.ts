export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type Goal = 'lose' | 'maintain' | 'gain';
export type DietId = 'balanced' | 'high_protein' | 'low_carb' | 'keto' | 'vegetarian' | 'vegan';
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface Profile {
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  activity: Activity;
  goal: Goal;
  /** One or more diets; combine them with combineDiets(). */
  diets: DietId[];
}

/** Nutrients for a given amount (per 100 g for foods, absolute for log entries). */
export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
}

export interface PortionUnit {
  /** Singular name, e.g. "katori", "roti", "egg white". */
  label: string;
  grams: number;
}

export interface Food {
  id: string;
  name: string;
  brand?: string;
  per100g: Nutrients;
  servingG?: number;
  /** Household portions, e.g. 1 katori = 150 g, 1 roti = 40 g. */
  units?: PortionUnit[];
  image?: string;
  source: 'generic' | 'openfoodfacts' | 'custom';
  /** True when protein, carbs or fat are missing from the label data. */
  incomplete?: boolean;
  /** Raw Open Food Facts categories, used to map to recipe ingredients. */
  categories?: string[];
  labels?: string[];
}

export interface LogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  meal: Meal;
  foodName: string;
  brand?: string;
  grams: number;
  nutrients: Nutrients;
  createdAt: number;
}

/** A recipe the user builds from their own foods. */
export interface CustomRecipe {
  id: string;
  name: string;
  servings: number;
  /** Total time in minutes, entered by the user. */
  timeMin?: number;
  items: { food: Food; grams: number }[];
  steps: string;
  createdAt: number;
}

export interface Targets extends Nutrients {
  /** For sugar the target is an upper limit, for fiber a minimum. */
  bmr: number;
  tdee: number;
}

export interface Store {
  id: string;
  name: string;
  brand?: string;
  shopType: string;
  lat: number;
  lon: number;
  distanceM: number;
  address?: string;
  openingHours?: string;
}
