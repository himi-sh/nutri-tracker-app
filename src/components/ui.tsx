import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { colors, fonts, radius, space } from './theme';

export function Screen({
  children,
  scroll = true,
  footer,
  overlay,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** Pinned below the scroll area (main action). */
  footer?: ReactNode;
  /** Floating content on top (FAB, toast). */
  overlay?: ReactNode;
}) {
  if (!scroll) return <View style={styles.screen}>{children}</View>;
  return (
    <View style={styles.screen}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, overlay ? { paddingBottom: 100 } : null]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer}
      {overlay}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function H1({ children }: { children: ReactNode }) {
  return <Text style={styles.h1}>{children}</Text>;
}

export function H2({ children }: { children: ReactNode }) {
  return <Text style={styles.h2}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : colors.primarySoft;
  const fg = variant === 'secondary' ? colors.primary : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  onRemove,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      <Text style={[styles.chipText, selected && { color: '#fff' }]}>{label}</Text>
      {onRemove ? (
        <Text
          onPress={onRemove}
          accessibilityLabel={`Remove ${label}`}
          style={[styles.chipText, { marginLeft: 8, fontWeight: '700' }, selected && { color: '#fff' }]}
        >
          ✕
        </Text>
      ) : null}
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.row}>
      {options.map((o) => (
        <Chip key={o.value} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
      ))}
    </View>
  );
}

export function ProgressBar({
  label,
  value,
  target,
  unit,
  color,
  isLimit,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  color: string;
  /** For limits (e.g. sugar) going over is bad; for goals going over is fine. */
  isLimit?: boolean;
}) {
  const pct = target > 0 ? value / target : 0;
  const over = pct > 1.05;
  const barColor = over && (isLimit || label === 'Calories') ? colors.danger : color;
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={styles.between}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={styles.barValue}>
          {Math.round(value)} / {Math.round(target)} {unit}
          {isLimit ? ' max' : ''}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(100, pct * 100)}%`, backgroundColor: barColor }]} />
      </View>
    </View>
  );
}

/** A tappable card for picking an option, with a short explanation. `multi` shows a checkbox instead of a radio. */
export function OptionCard({
  title,
  hint,
  icon,
  selected,
  onPress,
  multi,
}: {
  title: string;
  hint?: string;
  icon?: string;
  selected: boolean;
  onPress: () => void;
  multi?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={multi ? { checked: selected } : { selected }}
      style={[styles.option, selected && styles.optionSelected]}
    >
      {icon ? <Text style={{ fontSize: 24, marginRight: 12 }}>{icon}</Text> : null}
      <View style={{ flex: 1 }}>
        <Text style={[styles.optionTitle, selected && { color: colors.primary }]}>{title}</Text>
        {hint ? <Text style={styles.muted}>{hint}</Text> : null}
      </View>
      {multi ? (
        <View style={[styles.radio, styles.checkbox, selected && styles.checkboxOn]}>
          {selected ? <Text style={styles.checkMark}>✓</Text> : null}
        </View>
      ) : (
        <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
      )}
    </Pressable>
  );
}

/** − value + control for amounts. With `decimals`, values like 1.5 can be entered. */
export function Stepper({
  value,
  onChange,
  step,
  min = 0,
  unit,
  decimals,
}: {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min?: number;
  unit: string;
  decimals?: boolean;
}) {
  // While typing, keep the raw text so "1." or "0," don't get reformatted mid-entry.
  const [text, setText] = useState<string | null>(null);
  const round = (v: number) => (decimals ? Math.round(v * 10) / 10 : Math.round(v));
  const bump = (v: number) => {
    setText(null);
    onChange(round(v));
  };
  const shown = text ?? (value ? String(value) : '');
  return (
    <View style={styles.stepper}>
      <Pressable accessibilityLabel="Less" onPress={() => bump(Math.max(min, value - step))} style={styles.stepBtn} hitSlop={6}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <View style={styles.stepValue}>
        <TextInput
          value={shown}
          onChangeText={(t) => {
            setText(t);
            onChange(Math.max(0, round(parseFloat(t.replace(',', '.')) || 0)));
          }}
          onBlur={() => setText(null)}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          style={[styles.stepInput, { width: Math.max(2, shown.length) * 24 + 12 }]}
          selectTextOnFocus
          accessibilityLabel={`Amount in ${unit}`}
        />
        <Text style={styles.stepUnit}>{unit}</Text>
      </View>
      <Pressable accessibilityLabel="More" onPress={() => bump(value + step)} style={styles.stepBtn} hitSlop={6}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

/** Bar pinned to the bottom of the screen for the main action. */
export function BottomBar({ children }: { children: ReactNode }) {
  return <View style={styles.bottomBar}>{children}</View>;
}

/** Round floating action button. */
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
    >
      <Text style={styles.fabPlus}>+</Text>
      <Text style={styles.fabText}>{label}</Text>
    </Pressable>
  );
}

/** Short confirmation message. */
export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.toast} pointerEvents="none">
      <Text style={styles.toastText}>{message}</Text>
    </View>
  );
}

export function Loading({ text }: { text?: string }) {
  return (
    <View style={{ padding: 24, alignItems: 'center' }}>
      <ActivityIndicator color={colors.primary} />
      {text ? <Muted style={{ marginTop: 8 }}>{text}</Muted> : null}
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card style={{ borderColor: colors.danger, borderWidth: 1 }}>
      <Text style={{ color: colors.danger, marginBottom: onRetry ? 10 : 0 }}>{message}</Text>
      {onRetry ? <Button title="Try again" variant="secondary" onPress={onRetry} /> : null}
    </Card>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space, paddingBottom: 40 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: space,
    marginBottom: 12,
  },
  h1: { fontSize: 30, fontFamily: fonts.displayHeavy, color: colors.text, marginBottom: 6, lineHeight: 36 },
  h2: { fontSize: 19, fontFamily: fonts.display, color: colors.text, marginBottom: 8 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 6 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
  button: { borderRadius: 28, paddingVertical: 15, paddingHorizontal: 20, alignItems: 'center' },
  buttonText: { fontSize: 17, fontFamily: fonts.display },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    marginRight: 8,
    marginBottom: 8,
  },
  chipText: { color: colors.text, fontSize: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barLabel: { fontWeight: '600', color: colors.text },
  barValue: { color: colors.muted, fontSize: 13 },
  track: { height: 10, backgroundColor: colors.border, borderRadius: 5, marginTop: 6, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.card,
    borderRadius: radius,
    padding: 14,
    marginBottom: 10,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionTitle: { fontSize: 17, fontFamily: fonts.displayMedium, color: colors.text },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  radioOn: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  checkbox: { borderRadius: 6 },
  checkboxOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  checkMark: { color: colors.onPrimary, fontSize: 14, fontWeight: '800', lineHeight: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 26, color: colors.primary, fontWeight: '600', lineHeight: 30 },
  stepValue: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  stepInput: {
    textAlign: 'right',
    fontSize: 36,
    fontFamily: fonts.displayHeavy,
    color: colors.text,
    paddingVertical: 4,
  },
  stepUnit: { fontSize: 22, color: colors.muted, marginLeft: 4, marginTop: 6 },
  bottomBar: {
    padding: space,
    paddingBottom: space + 4,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  fab: {
    position: 'absolute',
    right: space,
    bottom: space,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 28,
    paddingHorizontal: 20,
    height: 56,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  fabPlus: { color: '#fff', fontSize: 26, fontWeight: '600', marginRight: 6, lineHeight: 28 },
  fabText: { color: '#fff', fontSize: 17, fontFamily: fonts.display },
  toast: {
    position: 'absolute',
    left: space,
    right: space,
    bottom: 90,
    backgroundColor: colors.text,
    borderRadius: 12,
    padding: 12,
  },
  toastText: { color: '#fff', textAlign: 'center' },
});
