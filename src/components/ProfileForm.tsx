import { useState } from 'react';
import { Text, View } from 'react-native';
import type { Activity, DietId, Goal, Profile, Sex } from '@/lib/types';
import { ACTIVITY_LABELS } from '@/lib/nutrition';
import { combineDiets, DIET_LIST } from '@/lib/diets';
import { REGION_IDS, REGIONS, type RegionId } from '@/lib/regions';
import { Field, OptionCard, Segmented, styles } from './ui';

export const GOAL_OPTIONS: { value: Goal; title: string; hint: string; icon: string }[] = [
  { value: 'lose', title: 'Lose weight', hint: 'Eat a bit less than you burn', icon: '📉' },
  { value: 'maintain', title: 'Stay at my weight', hint: 'Eat about what you burn', icon: '⚖️' },
  { value: 'gain', title: 'Build muscle', hint: 'Eat a bit more, with extra protein', icon: '💪' },
];

const ACTIVITY_ICONS: Record<Activity, string> = {
  sedentary: '🪑',
  light: '🚶',
  moderate: '🏃',
  active: '🏋️',
  very_active: '⚒️',
};

const DIET_ICONS: Record<DietId, string> = {
  balanced: '🍽️',
  high_protein: '🥩',
  low_carb: '🥑',
  keto: '🧈',
  vegetarian: '🥦',
  vegan: '🌱',
};

/** Form values; numbers are kept as text while typing. */
export interface Draft {
  name: string;
  sex: Sex;
  age: string;
  height: string;
  weight: string;
  target: string;
  activity: Activity;
  goal: Goal;
  diets: DietId[];
}

const toNum = (s: string) => parseFloat(s.replace(',', '.'));

export function useDraft(initial?: Profile | null) {
  return useState<Draft>({
    name: initial?.name ?? '',
    sex: initial?.sex ?? 'female',
    age: initial ? String(initial.age) : '',
    height: initial ? String(initial.heightCm) : '',
    weight: initial ? String(initial.weightKg) : '',
    target: initial?.targetWeightKg ? String(initial.targetWeightKg) : '',
    activity: initial?.activity ?? 'light',
    goal: initial?.goal ?? 'maintain',
    diets: initial?.diets ?? ['balanced'],
  });
}

/** Returns an error message for the body fields, or null when they are valid. */
export function bodyError(d: Draft): string | null {
  const a = toNum(d.age);
  const h = toNum(d.height);
  const w = toNum(d.weight);
  if (!(a >= 14 && a <= 100)) return 'Please enter an age between 14 and 100.';
  if (!(h >= 120 && h <= 230)) return 'Please enter a height between 120 and 230 cm.';
  if (!(w >= 30 && w <= 300)) return 'Please enter a weight between 30 and 300 kg.';
  return null;
}

export function goalError(d: Draft): string | null {
  if (d.goal === 'maintain' || !d.target) return null;
  const t = toNum(d.target);
  const w = toNum(d.weight);
  if (!(t >= 30 && t <= 300)) return 'Target weight must be between 30 and 300 kg.';
  if (d.goal === 'lose' && t >= w) return 'For losing weight, the target should be below your current weight.';
  if (d.goal === 'gain' && t <= w) return 'For building muscle, the target should be above your current weight.';
  return null;
}

export function draftToProfile(d: Draft): Profile {
  return {
    name: d.name.trim(),
    sex: d.sex,
    age: Math.round(toNum(d.age)),
    heightCm: toNum(d.height),
    weightKg: toNum(d.weight),
    targetWeightKg: d.goal !== 'maintain' && d.target ? toNum(d.target) : undefined,
    activity: d.activity,
    goal: d.goal,
    diets: d.diets,
  };
}

type SectionProps = { draft: Draft; set: (patch: Partial<Draft>) => void };

export function BodySection({ draft, set, showName }: SectionProps & { showName?: boolean }) {
  return (
    <View>
      {showName ? (
        <Field label="Name (optional)" value={draft.name} onChangeText={(name) => set({ name })} placeholder="Your name" />
      ) : null}
      <Text style={styles.label}>Sex</Text>
      <Segmented
        value={draft.sex}
        onChange={(sex) => set({ sex })}
        options={[
          { value: 'female', label: 'Female' },
          { value: 'male', label: 'Male' },
        ]}
      />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
        <View style={{ flex: 1 }}>
          <Field label="Age" value={draft.age} onChangeText={(age) => set({ age })} keyboardType="number-pad" placeholder="30" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Height (cm)" value={draft.height} onChangeText={(height) => set({ height })} keyboardType="decimal-pad" placeholder="170" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Weight (kg)" value={draft.weight} onChangeText={(weight) => set({ weight })} keyboardType="decimal-pad" placeholder="70" />
        </View>
      </View>
    </View>
  );
}

export function GoalSection({ draft, set }: SectionProps) {
  return (
    <View>
      {GOAL_OPTIONS.map((g) => (
        <OptionCard
          key={g.value}
          icon={g.icon}
          title={g.title}
          hint={g.hint}
          selected={draft.goal === g.value}
          onPress={() => set({ goal: g.value })}
        />
      ))}
      {draft.goal !== 'maintain' ? (
        <Field
          label="Target weight in kg (optional)"
          value={draft.target}
          onChangeText={(target) => set({ target })}
          keyboardType="decimal-pad"
          placeholder={draft.goal === 'lose' ? 'e.g. 65' : 'e.g. 75'}
        />
      ) : null}
    </View>
  );
}

/** Country for local products and supermarkets. Not part of the profile draft: it's an app setting. */
export function CountrySection({ value, onChange }: { value: RegionId; onChange: (r: RegionId) => void }) {
  return (
    <View>
      {REGION_IDS.map((id) => (
        <OptionCard
          key={id}
          icon={REGIONS[id].flag}
          title={REGIONS[id].label}
          hint={REGIONS[id].hint}
          selected={value === id}
          onPress={() => onChange(id)}
        />
      ))}
    </View>
  );
}

export function ActivitySection({ draft, set }: SectionProps) {
  return (
    <View>
      {(Object.keys(ACTIVITY_LABELS) as Activity[]).map((a) => (
        <OptionCard
          key={a}
          icon={ACTIVITY_ICONS[a]}
          title={ACTIVITY_LABELS[a].label}
          hint={ACTIVITY_LABELS[a].hint}
          selected={draft.activity === a}
          onPress={() => set({ activity: a })}
        />
      ))}
    </View>
  );
}

export function DietSection({ draft, set }: SectionProps) {
  const toggle = (id: DietId) => {
    const next = draft.diets.includes(id) ? draft.diets.filter((x) => x !== id) : [...draft.diets, id];
    // At least one diet stays selected.
    if (next.length > 0) set({ diets: next });
  };
  const combined = combineDiets(draft.diets);
  const merged = draft.diets.length > combined.ids.length;
  return (
    <View>
      <Text style={[styles.muted, { marginBottom: 10 }]}>Pick all that apply.</Text>
      {DIET_LIST.map((d) => (
        <OptionCard
          key={d.id}
          multi
          icon={DIET_ICONS[d.id]}
          title={d.label}
          hint={d.description}
          selected={draft.diets.includes(d.id)}
          onPress={() => toggle(d.id)}
        />
      ))}
      {draft.diets.length > 1 ? (
        <Text style={[styles.muted, { marginTop: 4 }]}>
          Your plan: {combined.label}.
          {merged ? ' Stricter choices include the milder ones (keto covers low carb, vegan covers vegetarian, and the others refine balanced).' : ''}
        </Text>
      ) : null}
    </View>
  );
}
