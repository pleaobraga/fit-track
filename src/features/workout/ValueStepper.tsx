import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatLoad } from '@/domain/load';
import { MAX_LOAD_GRAMS } from '@/domain/loadType';
import {
  formatSetTime,
  MAX_SET_SECONDS,
  MIN_SET_SECONDS,
  TIME_STEP_SECONDS,
} from '@/domain/measure';
import { formatClock } from '@/domain/workouts/estimate';
import { colors, fontFamilies, radius, typography } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { clockFromDigits, type PadMode } from './numberPadInput';

type Props = {
  mode: PadMode;
  value: number | null; // grams, reps or seconds
  stepGrams: number; // used in 'load' mode; the reps step is 1 and the seconds step is 5
  editingText: string | null; // not null while the number pad is open for this field; for a time, the digits typed
  onChange: (value: number) => void;
  onPressValue: () => void;
  /** Makes the unit of 'reps' and 'seconds' a selector that opens the choice of measure. */
  onPressUnit?: () => void;
};

const MIN_LOAD = 0;
const MIN_REPS = 1;
const MAX_REPS = 999;
const MINUS = '−';
/** The selector is 30 × 56 dp, under the touch size: this much more is touchable on every side. */
const UNIT_HIT_SLOP = 8;

/**
 * Width of the unit column ("kg", "reps ▾", "min ▾") after the number, left padding included. It
 * fits the widest unit, the "reps" selector, and is the same in every row, with a selector or
 * not, so the digits of all rows end at the same x and the units start at the same x.
 */
export const UNIT_WIDTH = 64;

/** Border plus left padding of the unit selector: a plain unit starts its text this far in, so every unit's text starts at the same x. */
export const UNIT_TEXT_INSET = 7;

type Limits = { min: number; max: number; step: number };

function limitsOf(mode: PadMode, stepGrams: number): Limits {
  switch (mode) {
    case 'load':
      return { min: MIN_LOAD, max: MAX_LOAD_GRAMS, step: stepGrams };
    case 'reps':
      return { min: MIN_REPS, max: MAX_REPS, step: 1 };
    case 'seconds':
      return { min: MIN_SET_SECONDS, max: MAX_SET_SECONDS, step: TIME_STEP_SECONDS };
  }
}

type Words = { noun: string; title: string; unit: string; color: string };

const WORDS: Record<PadMode, Words> = {
  load: { noun: 'carga', title: 'Carga', unit: 'kg', color: colors.text },
  reps: { noun: 'repetições', title: 'Repetições', unit: 'reps', color: colors.reps },
  seconds: { noun: 'tempo', title: 'Tempo', unit: 'min', color: colors.text },
};

function shownOf(mode: PadMode, value: number | null): string {
  if (value === null) return '–';
  if (mode === 'seconds') return formatClock(value);
  return mode === 'load' ? formatLoad(value) : String(value);
}

/** The number typed on the pad as the field shows it: a time is the clock its digits read. */
function typedOf(mode: PadMode, text: string): string {
  return mode === 'seconds' ? clockFromDigits(text) : text;
}

function spokenOf(mode: PadMode, value: number | null): string {
  if (value === null) return 'sem valor';
  if (mode === 'load') return `${formatLoad(value)} kg`;
  return mode === 'seconds' ? formatSetTime(value) : String(value);
}

type UnitSelectorProps = { unit: 'reps' | 'min'; onPress: () => void };

/** The unit beside a number as a button with a chevron: it opens the choice of measure. */
export function UnitSelector({ unit, onPress }: UnitSelectorProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Medida desta série: ${unit === 'min' ? 'tempo' : 'repetições'}`}
      onPress={onPress}
      hitSlop={UNIT_HIT_SLOP}
      style={({ pressed }) => [styles.selector, pressed && styles.pressed]}
    >
      <AppText variant="label" color={colors.textSecondary} style={styles.unit}>
        {unit}
      </AppText>
      <Icon name="chevron-down" size={14} color={colors.textSecondary} />
    </Pressable>
  );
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
  onPressUnit,
}: Props) {
  const { min, max, step } = limitsOf(mode, stepGrams);
  const { noun, title, unit, color } = WORDS[mode];
  const stepText = mode === 'load' ? formatLoad(step) : String(step);
  const shown = shownOf(mode, value);
  const editing = editingText !== null;
  // A load is always "kg": only the unit of reps and seconds can be a selector, and not while the
  // number pad is open on the field: the measure is not changed in the middle of typing.
  const selector = mode !== 'load' && onPressUnit !== undefined && !editing;

  // From an empty field "+" lands on the step and "−" on the lowest value.
  const increase = () =>
    onChange(value === null ? Math.max(min, step) : Math.min(max, value + step));
  const decrease = () => onChange(value === null ? min : Math.max(min, value - step));

  const numberColumn = (
    <View testID={`${mode}-number`} style={styles.numberColumn}>
      <View style={[styles.number, !editing && styles.underline]}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[styles.numberText, { color }]}
        >
          {editing ? typedOf(mode, editingText) : shown}
        </Text>
        {editing ? <View style={styles.caret} /> : null}
      </View>
    </View>
  );
  const unitColumn = (
    <View testID={`${mode}-unit`} style={styles.unitColumn}>
      {selector ? (
        <UnitSelector unit={mode === 'seconds' ? 'min' : 'reps'} onPress={onPressUnit} />
      ) : (
        <AppText variant="label" color={colors.textMuted} style={styles.plainUnit}>
          {unit}
        </AppText>
      )}
    </View>
  );

  return (
    <View style={styles.row}>
      <StepButton
        text={`${MINUS}${stepText}`}
        label={`Diminuir ${noun}`}
        disabled={value !== null && value <= min}
        onPress={decrease}
      />
      {selector ? (
        // The selector is a button of its own, so it cannot sit inside the button of the number.
        <View testID={`${mode}-value`} style={[styles.value, editing && styles.editing]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${spokenOf(mode, value)}, toque para digitar`}
            onPress={onPressValue}
            style={styles.numberPress}
          >
            {numberColumn}
          </Pressable>
          {unitColumn}
        </View>
      ) : (
        <Pressable
          testID={`${mode}-value`}
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${spokenOf(mode, value)}, toque para digitar`}
          onPress={onPressValue}
          style={[styles.value, editing && styles.editing]}
        >
          {numberColumn}
          {unitColumn}
        </Pressable>
      )}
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberPress: { flex: 1, flexDirection: 'row', alignItems: 'center' },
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
  // The unit sits on the vertical centre of the row, level with the step buttons; the selector
  // keeps the width of its content instead of stretching across the column.
  unitColumn: {
    width: UNIT_WIDTH,
    paddingLeft: 5,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  unit: { fontSize: 16, lineHeight: 22 },
  plainUnit: { fontSize: 16, lineHeight: 22, marginLeft: UNIT_TEXT_INSET },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    paddingVertical: 3,
    paddingLeft: 6,
    paddingRight: 2,
    borderWidth: 1,
    borderColor: colors.line3,
    borderRadius: radius.sm,
  },
});
