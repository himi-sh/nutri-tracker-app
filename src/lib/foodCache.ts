import type { Food } from './types';

// Holds foods selected on one screen so the next screen can open them by id
// without serializing the whole object into the URL.
const foods = new Map<string, Food>();

export function putFood(food: Food): string {
  foods.set(food.id, food);
  return food.id;
}

export function getFood(id: string): Food | undefined {
  return foods.get(id);
}
