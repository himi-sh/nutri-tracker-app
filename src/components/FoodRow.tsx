import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { DietId, Food } from '@/lib/types';
import { fitsDiets, isBalancedOnly } from '@/lib/diets';
import { colors } from './theme';

export function FoodRow({
  food,
  diets,
  onPress,
  right,
}: {
  food: Food;
  diets?: DietId[];
  onPress: () => void;
  right?: ReactNode;
}) {
  const n = food.per100g;
  const fits = diets && !isBalancedOnly(diets) && fitsDiets(food, diets);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      {food.image ? (
        <Image source={{ uri: food.image }} style={styles.img} />
      ) : (
        <View style={[styles.img, styles.placeholder]}>
          <Text style={{ fontSize: 18 }}>🥗</Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {food.name}
        </Text>
        {food.brand ? (
          <Text style={styles.brand} numberOfLines={1}>
            {food.brand}
          </Text>
        ) : null}
        <Text style={styles.meta} numberOfLines={1}>
          <Text style={styles.kcal}>{Math.round(n.kcal)} kcal</Text>
          {'   '}
          <Text style={{ color: colors.protein }}>{Math.round(n.protein)} g protein</Text>
        </Text>
      </View>
      {fits ? <Text style={styles.badge} accessibilityLabel="Fits your diet">✓</Text> : null}
      {right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 12,
  },
  img: { width: 44, height: 44, borderRadius: 10, backgroundColor: colors.primarySoft },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  name: { fontWeight: '600', color: colors.text, fontSize: 15 },
  brand: { color: colors.muted, fontSize: 12 },
  meta: { color: colors.muted, fontSize: 13, marginTop: 2 },
  kcal: { color: colors.text, fontWeight: '600' },
  badge: {
    color: colors.primary,
    fontWeight: '800',
    fontSize: 13,
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    overflow: 'hidden',
  },
});
