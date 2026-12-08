import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CustomRecipe, DietId, Food, LogEntry, Profile, Targets } from '@/lib/types';
import { getJSON, setJSON } from '@/lib/kv';
import { computeTargets } from '@/lib/nutrition';
import { uid } from '@/lib/dates';
import { DEFAULT_REGION, isRegionId, type RegionId } from '@/lib/regions';

export interface BasketItem {
  id: string;
  name: string;
  /** TheMealDB ingredient name used for recipe search. */
  ingredient: string;
  store?: string;
}

interface AppState {
  ready: boolean;
  profile: Profile | null;
  targets: Targets | null;
  saveProfile: (p: Profile) => Promise<void>;
  /** Country used for product search and store lists. */
  region: RegionId;
  setRegion: (r: RegionId) => void;
  logs: Record<string, LogEntry[]>;
  loadDay: (date: string) => Promise<LogEntry[]>;
  addEntry: (e: Omit<LogEntry, 'id' | 'createdAt'>) => Promise<void>;
  removeEntry: (date: string, id: string) => Promise<void>;
  recentFoods: Food[];
  rememberFood: (f: Food) => void;
  favorites: Food[];
  isFavorite: (foodId: string) => boolean;
  toggleFavorite: (f: Food) => void;
  myRecipes: CustomRecipe[];
  saveRecipe: (r: CustomRecipe) => void;
  deleteRecipe: (id: string) => void;
  basket: BasketItem[];
  addToBasket: (item: BasketItem) => void;
  removeFromBasket: (id: string) => void;
  clearBasket: () => void;
}

const Ctx = createContext<AppState | null>(null);

const K = {
  profile: 'profile',
  recent: 'recentFoods',
  favorites: 'favorites',
  myRecipes: 'myRecipes',
  basket: 'basket',
  region: 'region',
  log: (date: string) => `log:${date}`,
};

/** Profiles saved before multi-diet support have a single `diet` instead of `diets`. */
function migrateProfile(p: (Profile & { diet?: DietId }) | null): Profile | null {
  if (!p) return null;
  if (Array.isArray(p.diets) && p.diets.length > 0) return p;
  const { diet, ...rest } = p;
  return { ...rest, diets: [diet ?? 'balanced'] };
}

/** A list kept in state and saved on every change. */
function usePersistedList<T>(key: string) {
  const [list, setList] = useState<T[]>([]);
  const update = useCallback(
    (fn: (prev: T[]) => T[]) => {
      setList((prev) => {
        const next = fn(prev);
        setJSON(key, next).catch(() => {});
        return next;
      });
    },
    [key],
  );
  return [list, setList, update] as const;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [region, setRegionState] = useState<RegionId>(DEFAULT_REGION);
  const [logs, setLogs] = useState<Record<string, LogEntry[]>>({});
  const [recentFoods, setRecent, updateRecent] = usePersistedList<Food>(K.recent);
  const [favorites, setFavorites, updateFavorites] = usePersistedList<Food>(K.favorites);
  const [myRecipes, setMyRecipes, updateMyRecipes] = usePersistedList<CustomRecipe>(K.myRecipes);
  const [basket, setBasket, updateBasket] = usePersistedList<BasketItem>(K.basket);

  useEffect(() => {
    (async () => {
      const [p, r, f, m, b, reg] = await Promise.all([
        getJSON<Profile & { diet?: DietId }>(K.profile).then(migrateProfile),
        getJSON<Food[]>(K.recent),
        getJSON<Food[]>(K.favorites),
        getJSON<CustomRecipe[]>(K.myRecipes),
        getJSON<BasketItem[]>(K.basket),
        getJSON<string>(K.region),
      ]);
      setProfile(p);
      setRecent(r ?? []);
      setFavorites(f ?? []);
      setMyRecipes(m ?? []);
      setBasket(b ?? []);
      if (isRegionId(reg)) setRegionState(reg);
      setReady(true);
    })().catch(() => setReady(true));
  }, [setRecent, setFavorites, setMyRecipes, setBasket]);

  const targets = useMemo(() => (profile ? computeTargets(profile) : null), [profile]);

  const saveProfile = useCallback(async (p: Profile) => {
    setProfile(p);
    await setJSON(K.profile, p);
  }, []);

  const setRegion = useCallback((r: RegionId) => {
    setRegionState(r);
    setJSON(K.region, r).catch(() => {});
  }, []);

  const loadDay = useCallback(async (date: string) => {
    const entries = (await getJSON<LogEntry[]>(K.log(date))) ?? [];
    setLogs((prev) => ({ ...prev, [date]: entries }));
    return entries;
  }, []);

  const writeDay = useCallback(async (date: string, update: (list: LogEntry[]) => LogEntry[]) => {
    const current = (await getJSON<LogEntry[]>(K.log(date))) ?? [];
    const next = update(current);
    await setJSON(K.log(date), next);
    setLogs((prev) => ({ ...prev, [date]: next }));
  }, []);

  const addEntry = useCallback(
    (e: Omit<LogEntry, 'id' | 'createdAt'>) =>
      writeDay(e.date, (list) => [...list, { ...e, id: uid(), createdAt: Date.now() }]),
    [writeDay],
  );

  const removeEntry = useCallback(
    (date: string, id: string) => writeDay(date, (list) => list.filter((x) => x.id !== id)),
    [writeDay],
  );

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  const value: AppState = {
    ready,
    profile,
    targets,
    saveProfile,
    region,
    setRegion,
    logs,
    loadDay,
    addEntry,
    removeEntry,
    recentFoods,
    rememberFood: (food) => updateRecent((prev) => [food, ...prev.filter((f) => f.id !== food.id)].slice(0, 20)),
    favorites,
    isFavorite: (id) => favoriteIds.has(id),
    toggleFavorite: (food) =>
      updateFavorites((prev) =>
        prev.some((f) => f.id === food.id) ? prev.filter((f) => f.id !== food.id) : [food, ...prev],
      ),
    myRecipes,
    saveRecipe: (r) => updateMyRecipes((prev) => [r, ...prev.filter((x) => x.id !== r.id)]),
    deleteRecipe: (id) => updateMyRecipes((prev) => prev.filter((x) => x.id !== id)),
    basket,
    addToBasket: (item) =>
      updateBasket((b) => (b.some((x) => x.ingredient === item.ingredient) ? b : [...b, item])),
    removeFromBasket: (id) => updateBasket((b) => b.filter((x) => x.id !== id)),
    clearBasket: () => updateBasket(() => []),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
