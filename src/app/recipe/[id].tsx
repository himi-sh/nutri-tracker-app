import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { estimateTime, formatMinutes, mealById, MEAL_CATEGORIES } from '@/lib/api/mealdb';
import { useAsync } from '@/lib/useAsync';
import { useApp } from '@/state/AppContext';
import { Button, Card, ErrorBox, H1, H2, Loading, Muted, Screen } from '@/components/ui';
import { colors, fonts } from '@/components/theme';

export default function Recipe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { basket } = useApp();
  const { data: meal, error, loading, reload } = useAsync(() => mealById(id), id);

  if (loading) return <Loading text="Loading recipe…" />;
  if (error || !meal) {
    return (
      <Screen>
        <ErrorBox message={error ? 'Could not load this recipe right now.' : 'Recipe not found.'} onRetry={reload} />
      </Screen>
    );
  }

  const have = new Set(basket.map((b) => b.ingredient.toLowerCase()));
  const icon = MEAL_CATEGORIES.find((c) => c.name === meal.strCategory)?.icon ?? '🍽️';
  // Drop the source's own step numbers ("1.", "Step 2:") but keep amounts like "2 cups".
  const steps = meal.strInstructions
    .split(/\r?\n+/)
    .map((s) => s.replace(/^\s*(step\s*\d+[.):]?|\d+[.)])\s*/i, '').trim())
    .filter((s) => s.length > 2 && !/^step\s*\d*$/i.test(s));
  const time = estimateTime(meal);

  return (
    <Screen>
      <Stack.Screen options={{ title: meal.strMeal }} />
      <Image source={{ uri: meal.strMealThumb }} style={s.hero} />
      <H1>{meal.strMeal}</H1>
      <Muted style={{ marginBottom: 12 }}>
        {icon} {meal.strCategory ?? 'Recipe'}
        {meal.strArea || meal.strCountry ? ` · ${meal.strArea ?? meal.strCountry}` : ''}
      </Muted>

      <View style={s.times}>
        <TimeBox label="Prep" value={formatMinutes(time.prepMin)} />
        <TimeBox label="Cook" value={formatMinutes(time.cookMin)} />
        <TimeBox label="Total" value={formatMinutes(time.totalMin)} strong />
      </View>
      <Muted style={{ marginBottom: 12, marginLeft: 4 }}>
        {time.overnight ? 'Plus resting overnight. ' : ''}Times are estimated from the recipe steps.
      </Muted>

      <Card>
        <H2>Ingredients</H2>
        {meal.ingredients.map((ing, i) => {
          const owned = have.has(ing.name.toLowerCase());
          return (
            <View key={`${ing.name}-${i}`} style={s.ing}>
              <Text style={[s.ingName, owned && { color: colors.primary, fontWeight: '700' }]}>
                {owned ? '✓ ' : '• '}
                {ing.name}
              </Text>
              <Text style={s.measure}>{ing.measure}</Text>
            </View>
          );
        })}
        {basket.length > 0 ? <Muted style={{ marginTop: 6 }}>✓ = in your ingredient basket</Muted> : null}
      </Card>

      <Card>
        <H2>Instructions</H2>
        {steps.map((step, i) => (
          <View key={i} style={s.step}>
            <Text style={s.stepNum}>{i + 1}</Text>
            <Text style={s.stepText}>{step}</Text>
          </View>
        ))}
      </Card>

      {meal.strYoutube ? (
        <Button title="▶ Watch video" variant="secondary" onPress={() => Linking.openURL(meal.strYoutube!)} style={{ marginBottom: 8 }} />
      ) : null}
      {meal.strSource ? (
        <Button title="Open original recipe" variant="secondary" onPress={() => Linking.openURL(meal.strSource!)} />
      ) : null}
    </Screen>
  );
}

function TimeBox({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={[s.timeBox, strong && { backgroundColor: colors.primary }]}>
      <Text style={[s.timeValue, strong && { color: colors.onPrimary }]}>{value}</Text>
      <Text style={[s.timeLabel, strong && { color: colors.onPrimaryMuted }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  times: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  timeBox: { flex: 1, backgroundColor: colors.card, borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
  timeValue: { fontFamily: fonts.display, fontSize: 17, color: colors.text },
  timeLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  hero: { width: '100%', aspectRatio: 16 / 10, borderRadius: 14, marginBottom: 12, backgroundColor: colors.primarySoft },
  ing: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  ingName: { color: colors.text, flex: 1 },
  measure: { color: colors.muted, marginLeft: 8 },
  step: { flexDirection: 'row', marginBottom: 10, gap: 10 },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    color: colors.primary,
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '700',
    overflow: 'hidden',
  },
  stepText: { flex: 1, color: colors.text, lineHeight: 21 },
});
