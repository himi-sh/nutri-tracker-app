import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { productsForStore } from '@/lib/api/openFoodFacts';
import { allIngredients, matchIngredient } from '@/lib/api/mealdb';
import { directionsUrl } from '@/lib/api/osm';
import { putFood } from '@/lib/foodCache';
import { combineDiets } from '@/lib/diets';
import { REGIONS, regionAt } from '@/lib/regions';
import { uid } from '@/lib/dates';
import { useAsync } from '@/lib/useAsync';
import { useToast } from '@/lib/useToast';
import type { Food } from '@/lib/types';
import { useApp } from '@/state/AppContext';
import { FoodRow } from '@/components/FoodRow';
import { ChainBadge } from '@/components/ChainBadge';
import { BottomBar, Button, Card, ErrorBox, H1, Loading, Muted, Screen, Toast } from '@/components/ui';
import { colors, fonts } from '@/components/theme';

export default function StoreProducts() {
  const p = useLocalSearchParams<{ key: string; name: string; lat: string; lon: string; address?: string; hours?: string }>();
  const { profile, basket, addToBasket, region: appRegion } = useApp();
  const [toast, showToast] = useToast();
  const diet = combineDiets(profile?.diets ?? ['balanced']);
  const storeKey = p.key === 'any' ? undefined : p.key;
  // The store's own position decides the country; the app setting covers stores outside known regions.
  const region = regionAt(Number(p.lat), Number(p.lon)) ?? appRegion;
  const products = useAsync(
    () => productsForStore(storeKey, diet.ids, region),
    `${storeKey}|${diet.ids.join(',')}|${region}`,
  );
  const foods = products.data?.foods;
  const storeOnly = products.data?.storeOnly ?? true;
  const inBasket = new Set(basket.map((b) => b.name));
  // Recipe ingredient for each product, so "Cook" only shows where recipes exist.
  const ingredientList = useAsync(allIngredients, 'ingredients');
  const names = ingredientList.data;

  const cookWith = (food: Food, ingredient: string) => {
    addToBasket({ id: uid(), name: food.name, ingredient, store: p.name });
    showToast(`Added ${ingredient.toLowerCase()} to your recipe basket`);
  };

  return (
    <Screen
      overlay={<Toast message={toast} />}
      footer={
        basket.length > 0 ? (
          <BottomBar>
            <Button
              title={`See recipes with ${basket.length} ingredient${basket.length > 1 ? 's' : ''}`}
              onPress={() => router.push('/recipes')}
            />
          </BottomBar>
        ) : null
      }
    >
      <View style={s.head}>
        <ChainBadge name={p.name ?? ''} chain={storeKey} size={56} />
        <View style={{ flex: 1 }}>
          <H1>{p.name}</H1>
          {p.address ? <Muted>{p.address}</Muted> : null}
        </View>
      </View>
      {p.hours ? <Muted style={{ marginBottom: 8 }}>Open: {p.hours}</Muted> : null}
      <Pressable
        onPress={() => Linking.openURL(directionsUrl({ lat: Number(p.lat), lon: Number(p.lon) }))}
        accessibilityRole="button"
        style={s.directions}
      >
        <Ionicons name="navigate" size={16} color={colors.primary} />
        <Text style={s.directionsText}>Directions</Text>
      </Pressable>

      <Text style={s.section}>Good for your {diet.label.toLowerCase()} diet</Text>
      <Muted style={{ marginBottom: 8, marginLeft: 4 }}>
        {foods && !storeOnly
          ? `No product list for this shop yet, so these are matching products sold across ${REGIONS[region].label}.`
          : 'Values per 100 g. Tap a product to log it, or Cook to find recipes with it.'}
      </Muted>

      {products.error ? <ErrorBox message="Products couldn’t load. Check your connection." onRetry={products.reload} /> : null}
      {products.loading ? <Loading text="Finding products…" /> : null}
      {foods?.length === 0 ? <Muted>No matching products found for this shop.</Muted> : null}
      {foods && foods.length > 0 ? (
        <Card style={{ paddingVertical: 0 }}>
          {foods.map((f) => {
            const ingredient = names ? matchIngredient(f, names) : null;
            const added = inBasket.has(f.name);
            return (
              <FoodRow
                key={f.id}
                food={f}
                onPress={() => {
                  putFood(f);
                  router.push({ pathname: '/food/[id]', params: { id: f.id } });
                }}
                right={
                  ingredient ? (
                    <Pressable
                      onPress={() => cookWith(f, ingredient)}
                      disabled={added}
                      accessibilityLabel={`Find recipes with ${f.name}`}
                      style={[s.cook, added && s.cookDone]}
                    >
                      <Text style={[s.cookText, added && { color: colors.primary }]}>{added ? 'Added' : 'Cook'}</Text>
                    </Pressable>
                  ) : null
                }
              />
            );
          })}
        </Card>
      ) : null}
      <Muted style={{ textAlign: 'center' }}>Product data © Open Food Facts. Stock can differ per shop.</Muted>
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 },
  directions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 16,
  },
  directionsText: { color: colors.primary, fontWeight: '700' },
  section: { fontSize: 18, fontFamily: fonts.display, color: colors.text, marginLeft: 4, marginBottom: 2 },
  cook: {
    backgroundColor: colors.accent,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minWidth: 64,
    alignItems: 'center',
  },
  cookDone: { backgroundColor: colors.primarySoft },
  cookText: { color: '#fff', fontWeight: '800' },
});
