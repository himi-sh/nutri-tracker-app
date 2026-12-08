// OpenStreetMap store lookup (free, no API key): Overpass API with several mirrors,
// falling back to Nominatim search when all Overpass servers are busy.
import type { Store } from '../types';
import { fetchJson } from './http';

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

// `grocery` is deprecated in OSM but widely used for kirana and grocery shops in India.
const SHOP_TYPES = 'supermarket|convenience|grocery|health_food|greengrocer|organic|deli|butcher|bakery';

interface OsmElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export function distanceM(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Resolves with the first promise that succeeds; rejects only if all fail (like Promise.any). */
function firstSuccess<T>(promises: Promise<T>[]): Promise<T> {
  return new Promise((resolve, reject) => {
    let failed = 0;
    for (const p of promises) {
      p.then(resolve, () => {
        if (++failed === promises.length) reject(new Error('Store search failed'));
      });
    }
  });
}

/** Nearby stores from OpenStreetMap: Overpass first, Nominatim as a fallback. */
export async function findNearbyStores(lat: number, lon: number, radiusM: number): Promise<Store[]> {
  try {
    return await overpassStores(lat, lon, radiusM);
  } catch {
    return nominatimStores(lat, lon, radiusM);
  }
}

async function overpassStores(lat: number, lon: number, radiusM: number): Promise<Store[]> {
  const query = `[out:json][timeout:15];nwr["shop"~"^(${SHOP_TYPES})$"](around:${radiusM},${lat.toFixed(5)},${lon.toFixed(5)});out center 80;`;
  const body = `data=${encodeURIComponent(query)}`;

  // Race the mirrors, starting each a little later, and take the first good answer,
  // so a busy server costs the user at most ~15 s before we fall back.
  const attempt = (url: string, delayMs: number) =>
    new Promise<{ elements: OsmElement[] }>((resolve, reject) => {
      setTimeout(() => {
        fetchJson<{ elements: OsmElement[] }>(url, {
          method: 'POST',
          body,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          retries: 0,
          timeoutMs: 12000,
        }).then((d) => (Array.isArray(d?.elements) ? resolve(d) : reject(new Error('Bad response'))), reject);
      }, delayMs);
    });

  const data = await firstSuccess(MIRRORS.map((url, i) => attempt(url, i * 1000)));
  return data.elements
    .map((e): Store | null => {
      const pLat = e.lat ?? e.center?.lat;
      const pLon = e.lon ?? e.center?.lon;
      const t = e.tags ?? {};
      if (pLat == null || pLon == null || !(t.name || t.brand)) return null;
      const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
      return {
        id: `${e.type}/${e.id}`,
        name: t.name || t.brand,
        brand: t.brand,
        shopType: t.shop ?? 'shop',
        lat: pLat,
        lon: pLon,
        distanceM: distanceM(lat, lon, pLat, pLon),
        address: [street, t['addr:city']].filter(Boolean).join(', ') || undefined,
        openingHours: t.opening_hours,
      };
    })
    .filter((s): s is Store => s !== null)
    .sort((a, b) => a.distanceM - b.distanceM);
}

interface NominatimPlace {
  osm_type: string;
  osm_id: number;
  lat: string;
  lon: string;
  name?: string;
  type: string;
  address?: Record<string, string>;
  extratags?: Record<string, string> | null;
}

/** Fallback: Nominatim search for supermarkets inside a box around the user (one request per tap). */
async function nominatimStores(lat: number, lon: number, radiusM: number): Promise<Store[]> {
  const dLat = radiusM / 111320;
  const dLon = radiusM / (111320 * Math.cos((lat * Math.PI) / 180));
  const params = new URLSearchParams({
    q: 'supermarket',
    format: 'jsonv2',
    limit: '50',
    bounded: '1',
    addressdetails: '1',
    extratags: '1',
    viewbox: [lon - dLon, lat + dLat, lon + dLon, lat - dLat].map((n) => n.toFixed(5)).join(','),
  });
  const places = await fetchJson<NominatimPlace[]>(`https://nominatim.openstreetmap.org/search?${params}`, {
    retries: 1,
    timeoutMs: 15000,
  });
  return places
    .filter((p) => p.name)
    .map((p): Store => {
      const pLat = parseFloat(p.lat);
      const pLon = parseFloat(p.lon);
      const a = p.address ?? {};
      const street = [a.road, a.house_number].filter(Boolean).join(' ');
      return {
        id: `${p.osm_type}/${p.osm_id}`,
        name: p.name!,
        brand: p.extratags?.brand,
        shopType: p.type,
        lat: pLat,
        lon: pLon,
        distanceM: distanceM(lat, lon, pLat, pLon),
        address: [street, a.city ?? a.town ?? a.village].filter(Boolean).join(', ') || undefined,
        openingHours: p.extratags?.opening_hours,
      };
    })
    .filter((s) => s.distanceM <= radiusM)
    .sort((a, b) => a.distanceM - b.distanceM);
}

/**
 * Map an OSM store name/brand to the store keyword used in Open Food Facts (`stores:<key>`).
 * Keys are not tied to a country: the search adds the country filter separately.
 */
const CHAINS: [RegExp, string][] = [
  // Austria
  [/billa/i, 'billa'],
  [/spar/i, 'spar'], // Spar, Eurospar, Interspar, Spar Gourmet
  [/hofer|\baldi\b/i, 'hofer'], // \b so "Haldiram's" doesn't match
  [/lidl/i, 'lidl'],
  [/penny/i, 'penny'],
  [/m-?preis/i, 'mpreis'],
  [/unimarkt/i, 'unimarkt'],
  [/merkur/i, 'billa'], // Merkur was rebranded to Billa Plus
  [/denn'?s/i, 'denns'],
  [/\bdm\b/i, 'dm'],
  [/adeg/i, 'adeg'],
  [/nah\s*&\s*frisch/i, 'nah-frisch'],
  // India
  [/\bd[\s-]?mart\b/i, 'dmart'], // DMart (Avenue Supermarts)
  [/reliance|smart\s*bazaar|big\s*bazaar/i, 'reliance-fresh'], // Reliance Fresh/Smart; Big Bazaar became Smart Bazaar
  [/spencer'?s/i, 'spencers'],
  [/^more(\s|$)/i, 'more'], // More Supermarket / More Megastore
  [/star\s*(bazaar|market)/i, 'star-bazaar'],
  [/nature'?s\s*basket/i, 'nature-s-basket'],
  [/ratnadeep/i, 'ratnadeep'],
  [/nilgiris/i, 'nilgiris'],
  [/heritage\s*fresh/i, 'heritage-fresh'],
  [/vishal\s*mega\s*mart/i, 'vishal-mega-mart'],
  [/lulu/i, 'lulu'],
];

export function storeKeyFor(store: Pick<Store, 'name' | 'brand'>): string | undefined {
  // Test brand and name separately so anchored patterns like /^more/ work.
  const texts = [store.brand, store.name].filter((t): t is string => !!t);
  return CHAINS.find(([re]) => texts.some((t) => re.test(t)))?.[1];
}

export function mapsUrl(store: Pick<Store, 'lat' | 'lon' | 'name'>): string {
  return `https://www.openstreetmap.org/?mlat=${store.lat}&mlon=${store.lon}#map=18/${store.lat}/${store.lon}`;
}

export function directionsUrl(store: Pick<Store, 'lat' | 'lon'>): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lon}`;
}

export function searchStoresInMapsUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps/search/supermarket/@${lat},${lon},15z`;
}
