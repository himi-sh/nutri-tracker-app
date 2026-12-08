import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useApp } from '@/state/AppContext';
import { addDays, dateKey, formatDay } from '@/lib/dates';
import { KJ_PER_KCAL, sum } from '@/lib/nutrition';
import { MEALS } from '@/lib/meals';
import type { Meal } from '@/lib/types';
import { Card, Fab, Muted, ProgressBar, Screen } from '@/components/ui';
import { Ring } from '@/components/Ring';
import { colors, fonts } from '@/components/theme';

function confirm(message: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onYes();
    return;
  }
  Alert.alert('Remove entry', message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: onYes },
  ]);
}

export default function Today() {
  const { targets, logs, loadDay, removeEntry } = useApp();
  const [day, setDay] = useState(dateKey());
  const [more, setMore] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadDay(day);
    }, [day, loadDay]),
  );

  if (!targets) return null;
  const today = dateKey();
  const entries = logs[day] ?? [];
  const total = sum(entries.map((e) => e.nutrients));
  const left = targets.kcal - total.kcal;
  const over = left < 0;

  const addFood = (meal?: Meal) => router.push({ pathname: '/log', params: { meal, date: day } });

  return (
    <Screen overlay={<Fab label="Add food" onPress={() => addFood()} />}>
      {/* Day switcher */}
      <View style={s.dayNav}>
        <Pressable onPress={() => setDay(addDays(day, -1))} hitSlop={14} accessibilityLabel="Previous day">
          <Text style={s.arrow}>‹</Text>
        </Pressable>
        <Text style={s.day}>{formatDay(day)}</Text>
        <Pressable
          onPress={() => setDay(addDays(day, 1))}
          hitSlop={14}
          disabled={day >= today}
          accessibilityLabel="Next day"
        >
          <Text style={[s.arrow, day >= today && { opacity: 0.15 }]}>›</Text>
        </Pressable>
      </View>

      {/* Calories: the one bold element of the app */}
      <View style={s.hero}>
        <Ring
          size={200}
          stroke={18}
          progress={total.kcal / targets.kcal}
          color={over ? '#FF8A80' : colors.accent}
          trackColor="rgba(255,255,255,0.12)"
        >
          <Text style={s.big}>{Math.abs(Math.round(left))}</Text>
          <Text style={s.bigLabel}>{over ? 'kcal over goal' : 'kcal left'}</Text>
        </Ring>
        <View style={s.heroStats}>
          <HeroStat value={Math.round(total.kcal)} label="Eaten" />
          <View style={s.heroDivider} />
          <HeroStat value={targets.kcal} label="Daily goal" />
        </View>
      </View>

      <Card style={{ alignItems: 'center' }}>
        {/* Main nutrients */}
        <View style={s.macros}>
          <MacroRing label="Protein" value={total.protein} target={targets.protein} color={colors.protein} />
          <MacroRing label="Carbs" value={total.carbs} target={targets.carbs} color={colors.carbs} />
          <MacroRing label="Fat" value={total.fat} target={targets.fat} color={colors.fat} />
        </View>

        <Pressable onPress={() => setMore(!more)} hitSlop={8} accessibilityRole="button">
          <Text style={s.more}>{more ? 'Less ▲' : 'More nutrients ▼'}</Text>
        </Pressable>
        {more ? (
          <View style={{ alignSelf: 'stretch', marginTop: 12 }}>
            <ProgressBar label="Fiber" value={total.fiber} target={targets.fiber} unit="g" color={colors.fiber} />
            <ProgressBar label="Sugar" value={total.sugar} target={targets.sugar} unit="g" color={colors.sugar} isLimit />
            <Muted>
              Energy {Math.round(total.kcal * KJ_PER_KCAL)} of {Math.round(targets.kcal * KJ_PER_KCAL)} kJ
            </Muted>
          </View>
        ) : null}
      </Card>

      {/* Meals */}
      <Card style={{ paddingVertical: 4 }}>
        {MEALS.map((meal, i) => {
          const list = entries.filter((e) => e.meal === meal.id);
          const kcal = sum(list.map((e) => e.nutrients)).kcal;
          return (
            <View key={meal.id} style={[s.meal, i > 0 && s.mealBorder]}>
              <View style={s.mealHead}>
                <Text style={s.mealName}>{meal.label}</Text>
                <Text style={s.mealKcal}>{kcal > 0 ? `${Math.round(kcal)} kcal` : ''}</Text>
                <Pressable
                  onPress={() => addFood(meal.id)}
                  hitSlop={10}
                  accessibilityLabel={`Add to ${meal.label}`}
                  style={s.addBtn}
                >
                  <Text style={s.addBtnText}>+</Text>
                </Pressable>
              </View>
              {list.map((e) => (
                <Pressable
                  key={e.id}
                  style={s.entry}
                  onLongPress={() => confirm(`Remove ${e.foodName}?`, () => removeEntry(day, e.id))}
                >
                  <Text style={s.entryName} numberOfLines={1}>
                    {e.foodName}
                  </Text>
                  <Text style={s.entryMeta}>
                    {e.grams} g · {Math.round(e.nutrients.kcal)} kcal
                  </Text>
                  <Pressable
                    hitSlop={10}
                    accessibilityLabel={`Remove ${e.foodName}`}
                    onPress={() => confirm(`Remove ${e.foodName}?`, () => removeEntry(day, e.id))}
                  >
                    <Text style={s.remove}>✕</Text>
                  </Pressable>
                </Pressable>
              ))}
            </View>
          );
        })}
      </Card>
      {entries.length === 0 ? (
        <Muted style={{ textAlign: 'center' }}>Nothing logged yet. Tap “+ Add food” to start.</Muted>
      ) : null}
    </Screen>
  );
}

function HeroStat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={s.heroValue}>{value}</Text>
      <Text style={s.heroLabel}>{label}</Text>
    </View>
  );
}

function MacroRing({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Ring size={68} stroke={7} progress={target ? value / target : 0} color={color}>
        <Text style={s.macroVal}>{Math.round(value)}</Text>
      </Ring>
      <Text style={s.macroLabel}>{label}</Text>
      <Text style={s.macroTarget}>of {target} g</Text>
    </View>
  );
}

const s = StyleSheet.create({
  dayNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 8, gap: 20 },
  arrow: { fontSize: 30, color: colors.primary, paddingHorizontal: 10 },
  day: { fontSize: 17, fontWeight: '700', color: colors.text, minWidth: 130, textAlign: 'center' },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 28,
    paddingTop: 28,
    paddingBottom: 20,
    alignItems: 'center',
    marginBottom: 12,
  },
  big: { fontSize: 52, fontFamily: fonts.displayHeavy, color: colors.onPrimary, lineHeight: 58 },
  bigLabel: { color: colors.onPrimaryMuted, fontSize: 15 },
  heroStats: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 20, paddingHorizontal: 24 },
  heroDivider: { width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.25)' },
  heroValue: { fontSize: 22, fontFamily: fonts.display, color: colors.onPrimary },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13 },
  macros: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 4, marginBottom: 12 },
  macroVal: { fontSize: 17, fontFamily: fonts.display, color: colors.text },
  macroLabel: { fontWeight: '600', color: colors.text, marginTop: 6 },
  macroTarget: { color: colors.muted, fontSize: 12 },
  more: { color: colors.primary, fontWeight: '600', paddingVertical: 4 },
  meal: { paddingVertical: 10 },
  mealBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  mealHead: { flexDirection: 'row', alignItems: 'center' },
  mealName: { flex: 1, fontSize: 17, fontFamily: fonts.display, color: colors.text },
  mealKcal: { color: colors.muted, marginRight: 12 },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { color: colors.primary, fontSize: 20, fontWeight: '700', lineHeight: 22 },
  entry: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 8 },
  entryName: { flex: 1, color: colors.text },
  entryMeta: { color: colors.muted, fontSize: 13 },
  remove: { color: colors.muted, fontSize: 14, paddingHorizontal: 4 },
});
