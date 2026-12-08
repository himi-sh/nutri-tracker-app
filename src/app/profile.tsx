import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '@/state/AppContext';
import { bmi, bmiCategory, computeTargets, weeksToTarget } from '@/lib/nutrition';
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
import { BottomBar, Button, Card, H2, Loading, Muted, Screen, Toast } from '@/components/ui';
import type { Profile } from '@/lib/types';
import { colors } from '@/components/theme';
import { useToast } from '@/lib/useToast';

export default function ProfileScreen() {
  const { ready, profile } = useApp();
  // The form copies the saved profile once, so wait until it has loaded.
  if (!ready || !profile) return <Loading />;
  return <ProfileEditor profile={profile} />;
}

function ProfileEditor({ profile }: { profile: Profile }) {
  const { saveProfile, region, setRegion } = useApp();
  const [draft, setDraft] = useDraft(profile);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, showToast] = useToast();

  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    setError(null);
  };

  // Preview targets live while editing (falls back to saved profile if input is invalid).
  const valid = !bodyError(draft) && !goalError(draft);
  const preview = valid ? draftToProfile(draft) : profile;
  const t = computeTargets(preview);
  const b = bmi(preview.weightKg, preview.heightCm);
  const weeks = weeksToTarget(preview, t);

  const save = async () => {
    const err = bodyError(draft) ?? goalError(draft);
    if (err) return setError(err);
    await saveProfile(draftToProfile(draft));
    setDirty(false);
    showToast('Saved. Your targets are updated.');
  };

  return (
    <Screen
      footer={
        dirty ? (
          <BottomBar>
            {error ? <Text style={{ color: colors.danger, marginBottom: 8, textAlign: 'center' }}>{error}</Text> : null}
            <Button title="Save changes" onPress={save} />
          </BottomBar>
        ) : null
      }
      overlay={<Toast message={toast} />}
    >
      <Card style={{ backgroundColor: colors.primarySoft, borderColor: colors.primarySoft }}>
        <Text style={{ fontSize: 32, fontWeight: '800', color: colors.primary }}>{t.kcal} kcal</Text>
        <Text style={{ color: colors.text, marginBottom: 8 }}>
          Protein {t.protein} g · Carbs {t.carbs} g · Fat {t.fat} g
        </Text>
        <Muted>
          BMI {b.toFixed(1)} ({bmiCategory(b)}) · You burn about {t.tdee} kcal a day
          {weeks ? ` · ${preview.targetWeightKg} kg in ~${weeks} weeks` : ''}
        </Muted>
      </Card>

      <Section title="About you">
        <BodySection draft={draft} set={set} showName />
      </Section>
      <Section title="Goal">
        <GoalSection draft={draft} set={set} />
      </Section>
      <Section title="Activity">
        <ActivitySection draft={draft} set={set} />
      </Section>
      <Section title="Diet">
        <DietSection draft={draft} set={set} />
      </Section>
      <Section title="Country">
        <Muted style={{ marginBottom: 8 }}>
          Used to find local products and supermarkets. The Shop tab updates it from your location.
        </Muted>
        <CountrySection value={region} onChange={setRegion} />
      </Section>
      <Muted style={{ textAlign: 'center' }}>Estimates for healthy adults, not medical advice.</Muted>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <H2>{title}</H2>
      {children}
    </View>
  );
}
