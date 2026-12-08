import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { findNearbyStores, searchStoresInMapsUrl, storeKeyFor } from '@/lib/api/osm';
import { chainHasProducts } from '@/lib/api/openFoodFacts';
import { getJSON, setJSON } from '@/lib/kv';
import { combineDiets } from '@/lib/diets';
import { REGIONS, regionAt } from '@/lib/regions';
import type { Store } from '@/lib/types';
import { useApp } from '@/state/AppContext';
import { Button, Card, Chip, Loading, Muted, Screen, styles as ui } from '@/components/ui';
import { ChainBadge } from '@/components/ChainBadge';
import { colors, fonts } from '@/components/theme';

type Radius = '1000' | '3000' | '5000';

interface Cached {
  lat: number;
  lon: number;
  stores: Store[];
}

type Coords = { lat: number; lon: number };

type Result =
  | { kind: 'ok'; stores: Store[]; coords: Coords }
  /** Permission refused. When `canAskAgain` is false the system no longer shows the prompt. */
  | { kind: 'denied'; canAskAgain: boolean }
  /** Location services (GPS) are switched off on the device. */
  | { kind: 'off' }
  /** Permission is fine but no position could be found. */
  | { kind: 'noFix' }
  | { kind: 'busy'; stores: Store[] | null; coords: Coords | null };

const fmtDist = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

const timeout = (ms: number) => new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));

async function currentCoords(): Promise<Coords | null> {
  let loc: Location.LocationObject | null = null;
  try {
    // A fresh fix can take long indoors, so don't wait forever.
    loc = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), timeout(15000)]);
  } catch {
    loc = null;
  }
  if (!loc && Platform.OS !== 'web') {
    loc = await Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000 }).catch(() => null);
  }
  return loc ? { lat: loc.coords.latitude, lon: loc.coords.longitude } : null;
}

async function lookup(radius: Radius): Promise<Result> {
  let perm: Location.LocationPermissionResponse;
  try {
    perm = await Location.requestForegroundPermissionsAsync();
  } catch {
    return { kind: 'denied', canAskAgain: false };
  }
  // Browsers don't prompt again once location is blocked, but expo-location always reports canAskAgain there.
  if (perm.status !== 'granted') return { kind: 'denied', canAskAgain: Platform.OS !== 'web' && perm.canAskAgain };
  if (Platform.OS !== 'web' && !(await Location.hasServicesEnabledAsync().catch(() => true))) {
    // Android can show a system dialog to switch location on; iOS can't.
    if (Platform.OS !== 'android') return { kind: 'off' };
    try {
      await Location.enableNetworkProviderAsync();
    } catch {
      return { kind: 'off' };
    }
  }
  const coords = await currentCoords();
  if (!coords) return { kind: 'noFix' };
  try {
    const stores = await findNearbyStores(coords.lat, coords.lon, Number(radius));
    await setJSON('storesCache', { ...coords, stores } satisfies Cached);
    return { kind: 'ok', stores, coords };
  } catch {
    // Map servers are sometimes busy: fall back to the last list if it was for about the same place.
    const cached = await getJSON<Cached>('storesCache');
    const near = cached && Math.abs(cached.lat - coords.lat) + Math.abs(cached.lon - coords.lon) < 0.05;
    return { kind: 'busy', stores: near ? cached.stores : null, coords };
  }
}

export default function Shop() {
  const { profile, region, setRegion } = useApp();
  const [radius, setRadius] = useState<Radius>('3000');
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  // Last saved list, shown instantly while a fresh search runs.
  const [saved, setSaved] = useState<Store[] | null>(null);

  const show = useCallback(
    (res: Result) => {
      setResult(res);
      setLoading(false);
      // Follow the user's country, so product search and store lists match where they shop.
      const here = (res.kind === 'ok' || res.kind === 'busy') && res.coords ? regionAt(res.coords.lat, res.coords.lon) : undefined;
      if (here) setRegion(here);
    },
    [setRegion],
  );

  const reload = (r: Radius) => {
    setLoading(true);
    lookup(r).then(show);
  };

  // Search right away when the tab opens, showing the last list meanwhile.
  useEffect(() => {
    getJSON<Cached>('storesCache').then((c) => c && setSaved(c.stores));
    lookup('3000').then(show);
  }, [show]);

  // Coming back from the phone's settings: try again if location was blocked or off.
  const blocked = result?.kind === 'denied' || result?.kind === 'off';
  useEffect(() => {
    if (!blocked) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setLoading(true);
        lookup(radius).then(show);
      }
    });
    return () => sub.remove();
  }, [blocked, radius, show]);

  const diet = combineDiets(profile?.diets ?? ['balanced']);
  const fresh = result && (result.kind === 'ok' || result.kind === 'busy') ? result.stores : null;
  const stores = loading ? (fresh ?? saved) : fresh;
  // Which nearby chains have their own products in Open Food Facts for this country.
  // Until a check answers, a known chain stays in the first section.
  const [hasList, setHasList] = useState<Record<string, boolean>>({});
  const chainKeys = [...new Set((stores ?? []).map(storeKeyFor).filter((k): k is string => !!k))].sort().join(',');
  useEffect(() => {
    if (!chainKeys) return;
    let live = true;
    for (const key of chainKeys.split(',')) {
      chainHasProducts(key, region)
        .then((has) => live && setHasList((prev) => ({ ...prev, [`${key}|${region}`]: has })))
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [chainKeys, region]);
  const withList = (st: Store) => {
    const key = storeKeyFor(st);
    return !!key && hasList[`${key}|${region}`] !== false;
  };
  const chains = stores?.filter(withList) ?? [];
  const others = stores?.filter((st) => !withList(st)) ?? [];

  return (
    <Screen>
      <Muted style={{ marginBottom: 10 }}>
        Supermarkets near you, with products that fit your {diet.label.toLowerCase()} diet.
      </Muted>
      <View style={ui.row}>
        {(['1000', '3000', '5000'] as Radius[]).map((r) => (
          <Chip
            key={r}
            label={`${Number(r) / 1000} km`}
            selected={radius === r}
            onPress={() => {
              setRadius(r);
              reload(r);
            }}
          />
        ))}
      </View>

      {loading && !stores ? <Loading text="Looking for stores near you…" /> : null}
      {loading && stores ? <Muted style={{ margin: 4 }}>Updating the list…</Muted> : null}

      {!loading && result?.kind === 'denied' ? (
        <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
          <Ionicons name="location-outline" size={40} color={colors.primary} />
          <Text style={s.emptyTitle}>Allow location to find stores</Text>
          <Muted style={{ textAlign: 'center', marginBottom: 16 }}>
            {result.canAskAgain
              ? 'Your location is only used to search nearby shops and is not saved.'
              : Platform.OS === 'web'
                ? 'Location is blocked for this page. Allow it in your browser’s site settings (the icon next to the address), then tap Try again. Browsers only share location on https pages.'
                : 'Location is turned off for NutriTrack. Open Settings → Permissions → Location and choose “Allow only while using the app”.'}
          </Muted>
          {result.canAskAgain ? (
            <Button title="Allow location" onPress={() => reload(radius)} />
          ) : (
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
              {Platform.OS !== 'web' ? (
                <Button title="Open settings" onPress={() => Linking.openSettings()} style={{ flex: 1 }} />
              ) : null}
              <Button title="Try again" variant="secondary" onPress={() => reload(radius)} style={{ flex: 1 }} />
            </View>
          )}
        </Card>
      ) : null}

      {!loading && (result?.kind === 'off' || result?.kind === 'noFix') ? (
        <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
          <Ionicons name="navigate-circle-outline" size={40} color={colors.primary} />
          <Text style={s.emptyTitle}>{result.kind === 'off' ? 'Turn on location' : 'Couldn’t find your position'}</Text>
          <Muted style={{ textAlign: 'center', marginBottom: 16 }}>
            {result.kind === 'off'
              ? 'Location (GPS) is switched off on this phone. Turn it on in the quick settings, then tap Try again.'
              : 'Your phone didn’t report a position in time. Try again, ideally near a window or outside.'}
          </Muted>
          <Button title="Try again" onPress={() => reload(radius)} />
        </Card>
      ) : null}

      {!loading && result?.kind === 'busy' ? (
        <Card style={{ backgroundColor: colors.accentSoft }}>
          <Text style={{ color: colors.text, marginBottom: 10 }}>
            {stores ? 'The map service is busy, so this is your last saved list.' : 'The map service is busy right now.'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Try again" variant="secondary" onPress={() => reload(radius)} style={{ flex: 1 }} />
            {result.coords ? (
              <Button
                title="Open in Maps"
                variant="secondary"
                onPress={() => Linking.openURL(searchStoresInMapsUrl(result.coords!.lat, result.coords!.lon))}
                style={{ flex: 1 }}
              />
            ) : null}
          </View>
        </Card>
      ) : null}

      {!loading && stores?.length === 0 ? (
        <Muted style={{ textAlign: 'center', marginTop: 20 }}>
          No stores within {Number(radius) / 1000} km. Try a bigger distance.
        </Muted>
      ) : null}

      {chains.length > 0 ? (
        <>
          <Text style={s.section}>With diet product lists</Text>
          <Card style={s.list}>{chains.map((st) => <StoreRow key={st.id} store={st} />)}</Card>
        </>
      ) : null}
      {others.length > 0 ? (
        <>
          <Text style={s.section}>Other shops nearby</Text>
          <Muted style={{ marginLeft: 4, marginBottom: 6 }}>
            No product list for these yet, so we show matching products sold across {REGIONS[region].label}.
          </Muted>
          <Card style={s.list}>{others.map((st) => <StoreRow key={st.id} store={st} />)}</Card>
        </>
      ) : null}
      {stores?.length ? <Muted style={{ textAlign: 'center' }}>Map data © OpenStreetMap contributors</Muted> : null}
    </Screen>
  );
}

function StoreRow({ store }: { store: Store }) {
  const key = storeKeyFor(store);
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
      onPress={() =>
        router.push({
          pathname: '/store/[key]',
          params: {
            key: key ?? 'any',
            name: store.name,
            lat: String(store.lat),
            lon: String(store.lon),
            address: store.address ?? '',
            hours: store.openingHours ?? '',
          },
        })
      }
    >
      <ChainBadge name={store.name} chain={key} />
      <View style={{ flex: 1 }}>
        <Text style={s.name} numberOfLines={1}>
          {store.name}
        </Text>
        {store.address ? (
          <Text style={s.address} numberOfLines={1}>
            {store.address}
          </Text>
        ) : null}
      </View>
      <Text style={s.dist}>{fmtDist(store.distanceM)}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  section: { fontSize: 15, fontFamily: fonts.display, color: colors.text, margin: 4, marginTop: 12 },
  list: { paddingVertical: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  name: { fontSize: 16, fontFamily: fonts.displayMedium, color: colors.text },
  address: { color: colors.muted, fontSize: 13, marginTop: 1 },
  dist: { fontWeight: '700', color: colors.primary },
  emptyTitle: { fontSize: 18, fontFamily: fonts.display, color: colors.text, marginTop: 10, marginBottom: 4 },
});
