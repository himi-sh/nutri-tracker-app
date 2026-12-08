import type { Food, PortionUnit } from './types';

// Approximate values per 100 g (USDA, typical Austrian labels, Indian home-style recipes). Works offline.
// Home-cooked dishes vary a lot with oil/ghee and water, so treat them as estimates.
type Row = [name: string, kcal: number, protein: number, carbs: number, fat: number, fiber: number, sugar: number, servingG: number, tags: string];

const V = 'en:vegetarian';
const VG = 'en:vegan';

// Ids are `gen:<index>` and are stored in favorites/recent foods on the phone:
// only ever append rows, never reorder or remove them.
const ROWS: Row[] = [
  ['Oats (Haferflocken)', 379, 13.2, 67.7, 6.5, 10.1, 1, 50, 'vg'],
  ['Wholegrain bread (Vollkornbrot)', 230, 8.5, 41, 2.5, 7, 3, 50, 'vg'],
  ['Bread roll (Semmel)', 270, 9, 55, 1.5, 2.5, 3, 50, 'vg'],
  ['Egg', 143, 12.6, 0.7, 9.5, 0, 0.4, 60, 'v'],
  ['Chicken breast, cooked', 165, 31, 0, 3.6, 0, 0, 150, ''],
  ['Turkey breast, cooked', 147, 30, 0, 2, 0, 0, 150, ''],
  ['Lean beef, cooked', 217, 26, 0, 12, 0, 0, 150, ''],
  ['Wiener Schnitzel (pork, breaded)', 270, 18, 14, 16, 0.7, 1, 200, ''],
  ['Salmon, cooked', 206, 22, 0, 12.4, 0, 0, 150, ''],
  ['Tuna in water (canned)', 116, 26, 0, 1, 0, 0, 120, ''],
  ['Low-fat quark (Magertopfen)', 67, 12, 4, 0.2, 0, 4, 125, 'v'],
  ['Skyr', 63, 11, 4, 0.2, 0, 4, 150, 'v'],
  ['Plain yogurt 3.5%', 61, 3.5, 4.7, 3.3, 0, 4.7, 150, 'v'],
  ['Greek yogurt 2%', 73, 10, 4, 2, 0, 4, 150, 'v'],
  ['Milk 1.5%', 47, 3.4, 4.8, 1.5, 0, 4.8, 250, 'v'],
  ['Emmentaler cheese', 380, 28, 0, 30, 0, 0, 30, 'v'],
  ['Mozzarella', 250, 18, 1, 19, 0, 1, 60, 'v'],
  ['Tofu (firm)', 120, 12, 2, 7, 1, 0.5, 100, 'vg'],
  ['Lentils, cooked', 116, 9, 20, 0.4, 7.9, 1.8, 150, 'vg'],
  ['Chickpeas, cooked', 164, 8.9, 27.4, 2.6, 7.6, 4.8, 150, 'vg'],
  ['Hummus', 166, 7.9, 14.3, 9.6, 6, 0.3, 50, 'vg'],
  ['Rice, cooked', 130, 2.7, 28, 0.3, 0.4, 0.1, 180, 'vg'],
  ['Pasta, cooked', 158, 5.8, 31, 0.9, 1.8, 0.6, 200, 'vg'],
  ['Potatoes, boiled', 87, 1.9, 20, 0.1, 1.8, 0.9, 200, 'vg'],
  ['Sweet potato, baked', 90, 2, 20.7, 0.2, 3.3, 6.5, 200, 'vg'],
  ['Banana', 89, 1.1, 22.8, 0.3, 2.6, 12.2, 120, 'vg'],
  ['Apple', 52, 0.3, 13.8, 0.2, 2.4, 10.4, 180, 'vg'],
  ['Orange', 47, 0.9, 11.8, 0.1, 2.4, 9.4, 150, 'vg'],
  ['Mixed berries', 50, 0.8, 11, 0.4, 3.5, 7, 125, 'vg'],
  ['Broccoli', 34, 2.8, 6.6, 0.4, 2.6, 1.7, 150, 'vg'],
  ['Spinach', 23, 2.9, 3.6, 0.4, 2.2, 0.4, 100, 'vg'],
  ['Tomato', 18, 0.9, 3.9, 0.2, 1.2, 2.6, 120, 'vg'],
  ['Cucumber', 15, 0.7, 3.6, 0.1, 0.5, 1.7, 150, 'vg'],
  ['Carrot', 41, 0.9, 9.6, 0.2, 2.8, 4.7, 80, 'vg'],
  ['Avocado', 160, 2, 8.5, 14.7, 6.7, 0.7, 80, 'vg'],
  ['Almonds', 579, 21, 21.6, 49.9, 12.5, 4.4, 30, 'vg'],
  ['Walnuts', 654, 15.2, 13.7, 65.2, 6.7, 2.6, 30, 'vg'],
  ['Peanut butter', 588, 25, 20, 50, 6, 9, 20, 'vg'],
  ['Olive oil', 884, 0, 0, 100, 0, 0, 10, 'vg'],
  ['Butter', 717, 0.9, 0.1, 81, 0, 0.1, 10, 'v'],
  ['Honey', 304, 0.3, 82, 0, 0.2, 82, 20, 'v'],
  ['Whey protein powder', 400, 78, 8, 6, 0, 5, 30, 'v'],
  ['Dark chocolate 70%', 598, 7.8, 45.9, 42.6, 10.9, 24, 20, 'vg'],
  // Eggs
  ['Egg, boiled', 155, 12.6, 1.1, 10.6, 0, 1.1, 50, 'v'],
  ['Egg white, boiled', 52, 10.9, 0.7, 0.2, 0, 0.7, 33, 'v'],
  ['Egg yolk, boiled', 322, 15.9, 3.6, 26.5, 0, 0.6, 17, 'v'],
  ['Fried egg', 196, 13.6, 0.8, 14.8, 0, 0.4, 46, 'v'],
  ['Omelette (masala)', 165, 10.5, 2.5, 12.5, 0.5, 1.2, 120, 'v'],
  // Indian home cooking
  ['Chapati / roti (whole wheat)', 264, 9, 50, 2.5, 7, 1.5, 40, 'vg'],
  ['Paratha, plain', 320, 7, 45, 13, 5, 1.5, 80, 'v'],
  ['Aloo paratha', 260, 5.5, 36, 10.5, 3.5, 1.5, 120, 'v'],
  ['Puri', 380, 6.5, 45, 19, 3.5, 1, 30, 'vg'],
  ['Dal, plain boiled (toor / moong / masoor)', 90, 5.5, 14, 0.8, 3.5, 0.8, 150, 'vg'],
  ['Dal tadka (with ghee / oil)', 125, 5.5, 14, 5, 3.5, 1, 150, 'v'],
  ['Rajma curry', 125, 5.5, 15, 4.5, 5, 1.5, 150, 'vg'],
  ['Chole (chickpea curry)', 150, 6, 18, 6, 5.5, 2, 150, 'vg'],
  ['Sambar', 65, 3, 9, 2, 2.5, 2, 150, 'vg'],
  ['Khichdi', 115, 4.3, 19, 2.5, 2, 0.5, 200, 'v'],
  ['Jeera rice', 160, 3, 28, 4, 0.6, 0.2, 150, 'v'],
  ['Vegetable sabzi (mixed, dry)', 95, 2.5, 9, 5.5, 3, 3.5, 150, 'vg'],
  ['Aloo sabzi', 120, 2, 15, 6, 2, 1.5, 150, 'vg'],
  ['Palak paneer', 150, 7, 6, 11, 2, 2, 150, 'v'],
  ['Paneer', 265, 18, 3.5, 20.5, 0, 2.5, 50, 'v'],
  ['Chicken curry', 145, 15, 4, 8, 1, 1.5, 150, ''],
  ['Egg curry', 140, 8.5, 5, 9.5, 1, 2, 150, 'v'],
  ['Poha', 130, 2.6, 23, 3.2, 1.5, 1.5, 150, 'vg'],
  ['Upma', 120, 3, 18, 4, 1.5, 1, 150, 'v'],
  ['Idli', 130, 4, 27, 0.5, 1.2, 0.5, 40, 'vg'],
  ['Dosa, plain', 165, 4, 28, 4, 1, 0.5, 80, 'vg'],
  ['Raita', 70, 3, 5, 4, 0.5, 4, 100, 'v'],
  ['Ghee', 900, 0, 0, 99.8, 0, 0, 5, 'v'],
];

const KATORI: PortionUnit = { label: 'katori', grams: 150 };
const TBSP = (grams: number): PortionUnit => ({ label: 'tbsp', grams });
const TSP = (grams: number): PortionUnit => ({ label: 'tsp', grams });

/** Household portions by food name. */
const UNITS: Record<string, PortionUnit[]> = {
  'Oats (Haferflocken)': [{ label: 'cup (dry)', grams: 80 }, TBSP(10)],
  'Wholegrain bread (Vollkornbrot)': [{ label: 'slice', grams: 45 }],
  'Bread roll (Semmel)': [{ label: 'roll', grams: 50 }],
  Egg: [{ label: 'egg', grams: 50 }],
  'Plain yogurt 3.5%': [KATORI, TBSP(15)],
  'Greek yogurt 2%': [KATORI, TBSP(15)],
  'Milk 1.5%': [{ label: 'glass', grams: 250 }, { label: 'cup', grams: 200 }],
  'Lentils, cooked': [KATORI],
  'Chickpeas, cooked': [KATORI],
  'Rice, cooked': [KATORI, { label: 'plate', grams: 250 }],
  'Potatoes, boiled': [{ label: 'potato', grams: 150 }],
  Banana: [{ label: 'banana', grams: 120 }],
  Apple: [{ label: 'apple', grams: 180 }],
  Orange: [{ label: 'orange', grams: 150 }],
  Tomato: [{ label: 'tomato', grams: 120 }],
  Almonds: [{ label: 'handful', grams: 30 }],
  Walnuts: [{ label: 'handful', grams: 30 }],
  'Peanut butter': [TBSP(16)],
  'Olive oil': [TBSP(13), TSP(5)],
  Butter: [TSP(5), TBSP(14)],
  Honey: [TSP(7), TBSP(21)],
  'Whey protein powder': [{ label: 'scoop', grams: 30 }],
  'Egg, boiled': [{ label: 'egg', grams: 50 }],
  'Egg white, boiled': [{ label: 'egg white', grams: 33 }],
  'Egg yolk, boiled': [{ label: 'yolk', grams: 17 }],
  'Fried egg': [{ label: 'egg', grams: 46 }],
  'Omelette (masala)': [{ label: 'omelette (2 eggs)', grams: 120 }],
  'Chapati / roti (whole wheat)': [{ label: 'roti', grams: 40 }],
  'Paratha, plain': [{ label: 'paratha', grams: 80 }],
  'Aloo paratha': [{ label: 'paratha', grams: 120 }],
  Puri: [{ label: 'puri', grams: 30 }],
  'Dal, plain boiled (toor / moong / masoor)': [KATORI],
  'Dal tadka (with ghee / oil)': [KATORI],
  'Rajma curry': [KATORI],
  'Chole (chickpea curry)': [KATORI],
  Sambar: [KATORI],
  Khichdi: [KATORI, { label: 'plate', grams: 250 }],
  'Jeera rice': [KATORI, { label: 'plate', grams: 250 }],
  'Vegetable sabzi (mixed, dry)': [KATORI],
  'Aloo sabzi': [KATORI],
  'Palak paneer': [KATORI],
  Paneer: [{ label: 'cube (2 cm)', grams: 10 }, { label: 'katori (cubes)', grams: 100 }],
  'Chicken curry': [KATORI],
  'Egg curry': [KATORI],
  Poha: [KATORI, { label: 'plate', grams: 200 }],
  Upma: [KATORI, { label: 'plate', grams: 200 }],
  Idli: [{ label: 'idli', grams: 40 }],
  'Dosa, plain': [{ label: 'dosa', grams: 80 }],
  Raita: [KATORI],
  Ghee: [TSP(5), TBSP(13)],
};

/** Other names people search for (Hindi words, spellings). */
const ALIASES: Record<string, string> = {
  Egg: 'anda raw',
  'Egg, boiled': 'anda hard boiled',
  'Egg white, boiled': 'anda safedi albumen',
  'Egg yolk, boiled': 'anda zardi',
  'Fried egg': 'anda half fry bullseye',
  'Omelette (masala)': 'omelet anda',
  'Plain yogurt 3.5%': 'curd dahi',
  'Rice, cooked': 'chawal plain rice boiled rice steamed',
  'Lentils, cooked': 'dal daal dhal',
  'Chickpeas, cooked': 'chana kabuli',
  'Chapati / roti (whole wheat)': 'chappati phulka fulka rotli',
  'Paratha, plain': 'parantha parotta',
  'Aloo paratha': 'aloo parantha potato paratha',
  Puri: 'poori',
  'Dal, plain boiled (toor / moong / masoor)': 'daal dhal arhar lentil soup',
  'Dal tadka (with ghee / oil)': 'daal dhal fry tarka lentil',
  'Rajma curry': 'kidney beans rajma chawal',
  'Chole (chickpea curry)': 'chana masala chhole',
  Khichdi: 'khichri kichdi',
  'Vegetable sabzi (mixed, dry)': 'sabji subzi bhaji veg curry',
  'Aloo sabzi': 'aloo sabji potato curry',
  'Palak paneer': 'spinach paneer saag',
  Paneer: 'cottage cheese',
  'Chicken curry': 'murgh',
  'Egg curry': 'anda curry',
  Idli: 'idly',
  'Dosa, plain': 'dosai',
  Raita: 'raitha',
  Ghee: 'clarified butter',
};

export const GENERIC_FOODS: Food[] = ROWS.map(([name, kcal, protein, carbs, fat, fiber, sugar, servingG, tags], i) => ({
  id: `gen:${i}`,
  name,
  per100g: { kcal, protein, carbs, fat, fiber, sugar },
  servingG,
  units: UNITS[name],
  source: 'generic',
  labels: tags === 'vg' ? [V, VG] : tags === 'v' ? [V] : [],
}));

const searchText = new Map(GENERIC_FOODS.map((f) => [f.id, `${f.name} ${ALIASES[f.name] ?? ''}`.toLowerCase()]));

/** Every word of the search must appear in the name or an alias ("boiled egg" finds "Egg, boiled"). */
export function searchGeneric(term: string): Food[] {
  const words = term.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (words.length === 0) return GENERIC_FOODS;
  const hits = GENERIC_FOODS.filter((f) => words.every((w) => searchText.get(f.id)!.includes(w)));
  // Names that start with the first word come first.
  return hits.sort((a, b) => Number(!a.name.toLowerCase().startsWith(words[0])) - Number(!b.name.toLowerCase().startsWith(words[0])));
}
