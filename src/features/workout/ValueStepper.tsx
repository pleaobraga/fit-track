import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatLoad } from '@/domain/load';
import { colors, fontFamilies, radius, typography } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import type { PadMode } from './numberPadInput';

type Props = {
  mode: PadMode;
  value: number | null; // grams or reps
  stepGrams: number; // used in 'load' mode; reps step is always 1
  editingText: string | null; // not null while the number pad is open for this field
  onChange: (value: number) => void;
  onPressValue: () => void;
};

const MIN_LOAD = 0;
const MAX_LOAD = 999_900;
const MIN_REPS = 1;
const MAX_REPS = 999;
const MINUS = '−';

/**
 * Width of the unit column ("kg", "reps") after the number, left padding included. It is the same
 * in every row, so the digits of all rows end at the same x and the units start at the same x.
 */
export const UNIT_WIDTH = 42;

type Limits = { min: number; max: number; step: number };

function limitsOf(mode: PadMode, stepGrams: number): Limits {
  return mode === 'load'
    ? { min: MIN_LOAD, max: MAX_LOAD, step: stepGrams }
    : { min: MIN_REPS, max: MAX_REPS, step: 1 };
}

type StepButtonProps = { text: string; label: string; disabled: boolean; onPress: () => void };

function StepButton({ text, label, disabled, onPress }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <AppText variant="body" style={styles.buttonText}>
        {text}
      </AppText>
    </Pressable>
  );
}

/** One field of the set card: a big number with a step button on each side. */
export function ValueStepper({
  mode,
  value,
  stepGrams,
  editingText,
  onChange,
  onPressValue,
}: Props) {
  const { min, max, step } = limitsOf(mode, stepGrams);
  const isLoad = mode === 'load';
  const noun = isLoad ? 'carga' : 'repetições';
  const stepText = isLoad ? formatLoad(step) : String(step);
  const unit = isLoad ? 'kg' : 'reps';
  const color = isLoad ? colors.text : colors.reps;
  const shown = value === null ? '–' : isLoad ? formatLoad(value) : String(value);
  const spoken = value === null ? 'sem valor' : isLoad ? `${shown} kg` : shown;
  const editing = editingText !== null;

  // From an empty field "+" lands on the step and "−" on the lowest value.
  const increase = () =>
    onChange(value === null ? Math.max(min, step) : Math.min(max, value + step));
  const decrease = () => onChange(value === null ? min : Math.max(min, value - step));

  return (
    <View style={styles.row}>
      <StepButton
        text={`${MINUS}${stepText}`}
        label={`Diminuir ${noun}`}
        disabled={value !== null && value <= min}
        onPress={decrease}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${isLoad ? 'Carga' : 'Repetições'}, ${spoken}, toque para digitar`}
        onPress={onPressValue}
        style={[styles.value, editing && styles.editing]}
      >
        <View testID={`${mode}-number`} style={styles.numberColumn}>
          <View style={[styles.number, !editing && styles.underline]}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[styles.numberText, { color }]}
            >
              {editing ? editingText : shown}
            </Text>
            {editing ? <View style={styles.caret} /> : null}
          </View>
        </View>
        <View testID={`${mode}-unit`} style={styles.unitColumn}>
          <AppText variant="label" color={colors.textMuted} style={styles.unit}>
            {unit}
          </AppText>
        </View>
      </Pressable>
      <StepButton
        text={`+${stepText}`}
        label={`Aumentar ${noun}`}
        disabled={value !== null && value >= max}
        onPress={increase}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  button: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.surface3 },
  disabled: { opacity: 0.4 },
  buttonText: { fontFamily: fontFamilies.medium, fontSize: 15 },
  value: {
    flex: 1,
    minHeight: 56,
    marginHorizontal: 8,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  editing: { backgroundColor: colors.background, borderColor: colors.accent },
  // The number runs to the right edge of its column: that edge is the axis the rows share.
  numberColumn: { flex: 1, alignItems: 'flex-end' },
  number: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  underline: {
    borderBottomWidth: 2,
    borderBottomColor: colors.textFaint,
    borderStyle: 'dotted',
  },
  numberText: { ...typography.title, fontSize: 46, lineHeight: 52, flexShrink: 1 },
  caret: { width: 2, height: 34, marginLeft: 3, backgroundColor: colors.accent },
  unitColumn: { width: UNIT_WIDTH, paddingLeft: 5 },
  unit: { fontSize: 16, lineHeight: 22 },
});
