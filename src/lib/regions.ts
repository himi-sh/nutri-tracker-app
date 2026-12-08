// Countries the app knows supermarkets and products for. Single place to add a country.

export type RegionId = 'at' | 'in';

export interface Region {
  id: RegionId;
  label: string;
  flag: string;
  /** Adjective for the local cuisine, e.g. "Indian". */
  cuisine: string;
  /** TheMealDB area for local dishes (`filter.php?a=`). TheMealDB uses country names here. */
  mealArea: string;
  /** Example shops, shown when choosing the country. */
  hint: string;
  /** IANA time zones used to guess the country without location access. */
  timeZones: string[];
  /** Open Food Facts country tag, used as `countries:"<tag>"` in search queries. */
  offCountry: string;
  /** Rough bounding box [minLat, minLon, maxLat, maxLon] to detect the country from GPS without a request. */
  bbox: [number, number, number, number];
}

export const REGIONS: Record<RegionId, Region> = {
  at: {
    id: 'at',
    label: 'Austria',
    flag: '🇦🇹',
    cuisine: 'Austrian',
    mealArea: 'Austria',
    hint: 'Billa, Spar, Hofer, Lidl, Penny…',
    timeZones: ['Europe/Vienna'],
    offCountry: 'en:austria',
    bbox: [46.37, 9.53, 49.02, 17.17],
  },
  in: {
    id: 'in',
    label: 'India',
    flag: '🇮🇳',
    cuisine: 'Indian',
    mealArea: 'India',
    hint: 'DMart, Reliance, More, Spencer’s, local kirana shops…',
    timeZones: ['Asia/Kolkata', 'Asia/Calcutta'],
    offCountry: 'en:india',
    bbox: [6.5, 68.1, 35.7, 97.4],
  },
};

export const REGION_IDS = Object.keys(REGIONS) as RegionId[];

export const DEFAULT_REGION: RegionId = 'at';

/**
 * The region whose box contains the position, or undefined if none.
 * The boxes are approximate (India's also covers border areas of its neighbours).
 */
export function regionAt(lat: number, lon: number): RegionId | undefined {
  return REGION_IDS.find((id) => {
    const [minLat, minLon, maxLat, maxLon] = REGIONS[id].bbox;
    return lat >= minLat && lat <= maxLat && lon >= minLon && lon <= maxLon;
  });
}

/** Best guess from the phone's time zone (no permission or request needed), else the default. */
export function guessRegion(): RegionId {
  let tz: string | undefined;
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    tz = undefined;
  }
  return REGION_IDS.find((id) => tz && REGIONS[id].timeZones.includes(tz)) ?? DEFAULT_REGION;
}

export function isRegionId(v: unknown): v is RegionId {
  return typeof v === 'string' && v in REGIONS;
}
