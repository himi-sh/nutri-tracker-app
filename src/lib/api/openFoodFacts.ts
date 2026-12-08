// Open Food Facts: free, open database of food products (no API key needed).
// Search: https://search.openfoodfacts.org  Product: https://world.openfoodfacts.org/api/v2
import type { DietId, Food } from '../types';
import { combineDiets, fitsDiets } from '../diets';
import { REGIONS, type RegionId } from '../regions';
import { fetchJson } from './http';

const SEARCH_URL = 'https://search.openfoodfacts.org/search';
const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product';
const FIELDS =
  'code,product_name,product_name_en,product_name_de,brands,nutriments,serving_quantity,image_front_small_url,categories_tags,labels_tags';

type Num = number | string | undefined;

interface OffProduct {
  code: string;
  product_name?: string;
  product_name_en?: string;
  product_name_de?: string;
  brands?: string | string[];
  nutriments?: Record<string, Num>;
  serving_quantity?: Num;
  image_front_small_url?: string;
  categories_tags?: string[];
  labels_tags?: string[];
}

const num = (v: Num): number => {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return typeof n === 'number' && isFinite(n) ? n : 0;
};

export function mapProduct(p: OffProduct): Food | null {
  const n = p.nutriments ?? {};
  let kcal = num(n['energy-kcal_100g']);
  if (!kcal && n['energy_100g'] != null) kcal = num(n['energy_100g']) / 4.184; // kJ → kcal
  // Some labels only list macros: estimate energy with Atwater factors (4/4/9 kcal per g).
  if (!kcal) kcal = 4 * num(n.proteins_100g) + 4 * num(n.carbohydrates_100g) + 9 * num(n.fat_100g);
  const name = p.product_name || p.product_name_en || p.product_name_de;
  if (!name || (!kcal && !num(n.proteins_100g) && !num(n.carbohydrates_100g))) return null;
  const brand = Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(',')[0];
  const serving = num(p.serving_quantity);
  return {
    id: `off:${p.code}`,
    name: name.trim(),
    brand: brand?.trim() || undefined,
    per100g: {
      kcal,
      protein: num(n.proteins_100g),
      carbs: num(n.carbohydrates_100g),
      fat: num(n.fat_100g),
      fiber: num(n.fiber_100g),
      sugar: num(n.sugars_100g),
    },
    incomplete: ['proteins_100g', 'carbohydrates_100g', 'fat_100g'].some((k) => n[k] == null || n[k] === ''),
    servingG: serving > 0 && serving < 2000 ? serving : undefined,
    image: p.image_front_small_url,
    source: 'openfoodfacts',
    categories: p.categories_tags,
    labels: p.labels_tags,
  };
}

interface SearchResponse {
  hits: OffProduct[];
  count: number;
}

async function search(q: string, pageSize = 30, page = 1): Promise<Food[]> {
  const params = new URLSearchParams({
    q,
    page: String(page),
    page_size: String(pageSize),
    fields: FIELDS,
    sort_by: '-unique_scans_n',
  });
  const data = await fetchJson<SearchResponse>(`${SEARCH_URL}?${params}`);
  const seen = new Set<string>();
  return (data.hits ?? [])
    .map(mapProduct)
    .filter((f): f is Food => !!f && !seen.has(f.id) && !!seen.add(f.id));
}

/** Search filter for products sold in a country. */
const countryQ = (region: RegionId) => `countries:"${REGIONS[region].offCountry}"`;

/** Free-text food search, preferring products sold in the given country. */
export async function searchFoods(term: string, region: RegionId): Promise<Food[]> {
  const clean = term.replace(/[:"()]/g, ' ').trim();
  if (!clean) return [];
  const local = await search(`${clean} ${countryQ(region)}`, 25);
  if (local.length >= 8) return local;
  const global = await search(clean, 25);
  const ids = new Set(local.map((f) => f.id));
  return [...local, ...global.filter((f) => !ids.has(f.id))];
}

const chainChecks = new Map<string, Promise<boolean>>();

/**
 * Whether Open Food Facts lists any products for a chain in the country, i.e. whether the store
 * screen can show the chain's own products instead of country-wide ones. Cached per session.
 */
export function chainHasProducts(storeKey: string, region: RegionId): Promise<boolean> {
  const key = `${storeKey}|${region}`;
  let check = chainChecks.get(key);
  if (!check) {
    const params = new URLSearchParams({ q: `stores:${storeKey} ${countryQ(region)}`, page_size: '1', fields: 'code' });
    check = fetchJson<SearchResponse>(`${SEARCH_URL}?${params}`).then((d) => (d.count ?? 0) > 0);
    // Don't cache failures, so the next visit tries again.
    check.catch(() => chainChecks.delete(key));
    chainChecks.set(key, check);
  }
  return check;
}

export async function getProductByBarcode(code: string): Promise<Food | null> {
  const data = await fetchJson<{ status: number; product?: OffProduct }>(
    `${PRODUCT_URL}/${encodeURIComponent(code)}?fields=${FIELDS}`,
  );
  if (data.status !== 1 || !data.product) return null;
  return mapProduct({ ...data.product, code });
}

/**
 * Products sold at a store chain that match the diet.
 * `storeOnly` is false when the chain has no products in the database and we fell back to
 * diet-matching products sold anywhere in the country.
 */
export async function productsForStore(
  storeKey: string | undefined,
  diets: readonly DietId[],
  region: RegionId,
): Promise<{ foods: Food[]; storeOnly: boolean }> {
  // Label filters (vegan/vegetarian) work well server-side. Nutrient range filters
  // miss many products, so for those we fetch the popular products and filter here.
  const labelQ = combineDiets(diets).productQuery;
  const run = async (q: string) => {
    const pages = await Promise.all([search(q, 100, 1), search(q, 100, 2)]);
    const seen = new Set<string>();
    return pages
      .flat()
      .filter((f) => !seen.has(f.id) && !!seen.add(f.id))
      .filter((f) => fitsDiets(f, diets))
      .slice(0, 60);
  };
  if (storeKey) {
    const foods = await run(`stores:${storeKey} ${countryQ(region)} ${labelQ}`.trim());
    if (foods.length > 0) return { foods, storeOnly: true };
  }
  const foods = await run(`${countryQ(region)} ${labelQ}`.trim());
  return { foods, storeOnly: false };
}
