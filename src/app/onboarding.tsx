import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ActivitySection,
  bodyError,
  BodySection,
  CountrySection,
  DietSection,
  draftToProfile,
  goalError,
  GoalSection,
  useDraft,
  type Draft,
} from '@/components/ProfileForm';
import { BottomBar, Button, H1, Muted, Screen } from '@/components/ui';
import { colors } from '@/components/theme';
import { computeTargets, weeksToTarget } from '@/lib/nutrition';
import { guessRegion, type RegionId } from '@/lib/regions';
import { useApp } from '@/state/AppContext';

const STEPS = [
  { title: 'About you', subtitle: 'We use this to calculate how much energy your body needs.' },
  { title: 'What’s your goal?', subtitle: 'You can change this any time.' },
  { title: 'How active are you?', subtitle: 'Think of a normal week.' },
  { title: 'How do you eat?', subtitle: 'Choose one or more. We’ll suggest products and recipes that fit.' },
  { title: 'Where do you shop?', subtitle: 'We’ll show products and supermarkets from this country.' },
  { title: 'Your daily plan', subtitle: 'Based on your answers. Everything stays on this phone.' },
];

export default function Onboarding() {
  const { saveProfile, setRegion } = useApp();
  const [draft, setDraft] = useDraft();
  const [region, setDraftRegion] = useState<RegionId>(guessRegion);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
  };

  const next = async () => {
    const err = step === 0 ? bodyError(draft) : step === 1 ? goalError(draft) : null;
    if (err) return setError(err);
    if (step < STEPS.length - 1) return setStep(step + 1);
    setRegion(region);
    await saveProfile(draftToProfile(draft));
    router.replace('/');
  };

  const isLast = step === STEPS.length - 1;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
    <Screen
      footer={
        <BottomBar>
          {error ? <Text style={s.error}>{error}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {step > 0 ? (
              <Button title="Back" variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />
            ) : null}
            <Button title={isLast ? 'Start tracking' : 'Next'} onPress={next} style={{ flex: 2 }} />
          </View>
        </BottomBar>
      }
    >
      <View style={s.dots} accessibilityLabel={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((_, i) => (
          <View key={i} style={[s.dot, i <= step && s.dotOn]} />
        ))}
      </View>
      <H1>{STEPS[step].title}</H1>
      <Muted style={{ marginBottom: 20 }}>{STEPS[step].subtitle}</Muted>

      {step === 0 ? <BodySection draft={draft} set={set} /> : null}
      {step === 1 ? <GoalSection draft={draft} set={set} /> : null}
      {step === 2 ? <ActivitySection draft={draft} set={set} /> : null}
      {step === 3 ? <DietSection draft={draft} set={set} /> : null}
      {step === 4 ? <CountrySection value={region} onChange={setDraftRegion} /> : null}
      {step === 5 ? <PlanSummary draft={draft} /> : null}
    </Screen>
    </SafeAreaView>
  );
}

function PlanSummary({ draft }: { draft: Draft }) {
  const profile = draftToProfile(draft);
  const t = computeTargets(profile);
  const weeks = weeksToTarget(profile, t);
  return (
    <View>
      <View style={s.kcalBox}>
        <Text style={s.kcal}>{t.kcal}</Text>
        <Text style={s.kcalUnit}>kcal per day</Text>
      </View>
      <View style={s.macros}>
        <Macro label="Protein" value={t.protein} color={colors.protein} />
        <Macro label="Carbs" value={t.carbs} color={colors.carbs} />
        <Macro label="Fat" value={t.fat} color={colors.fat} />
      </View>
      {weeks ? (
        <Muted style={{ textAlign: 'center', marginTop: 16 }}>
          You could reach {profile.targetWeightKg} kg in about {weeks} weeks.
        </Muted>
      ) : null}
      <Muted style={{ textAlign: 'center', marginTop: 16 }}>
        Estimates for healthy adults, not medical advice.
      </Muted>
    </View>
  );
}

function Macro({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={s.macro}>
      <Text style={[s.macroValue, { color }]}>{value} g</Text>
      <Text style={s.macroLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 6, marginTop: 8, marginBottom: 24 },
  dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.primary },
  error: { color: colors.danger, marginBottom: 10, textAlign: 'center' },
  kcalBox: { alignItems: 'center', paddingVertical: 24, backgroundColor: colors.primarySoft, borderRadius: 20 },
  kcal: { fontSize: 56, fontWeight: '800', color: colors.primary },
  kcalUnit: { fontSize: 16, color: colors.muted },
  macros: { flexDirection: 'row', gap: 10, marginTop: 12 },
  macro: { flex: 1, alignItems: 'center', backgroundColor: colors.card, borderRadius: 14, paddingVertical: 14 },
  macroValue: { fontSize: 22, fontWeight: '800' },
  macroLabel: { color: colors.muted, marginTop: 2 },
});
