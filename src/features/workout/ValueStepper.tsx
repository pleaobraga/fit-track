import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatLoad } from '@/domain/load';
import { MAX_LOAD_GRAMS } from '@/domain/loadType';
import {
  formatSetTime,
  MAX_SET_SECONDS,
  MIN_SET_SECONDS,
  spokenSetTime,
  TIME_STEP_SECONDS,
} from '@/domain/measure';
import type { ValueDiff } from '@/domain/workouts/lastTimeLine';
import { colors, fontFamilies, radius, spacing, typography } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { DIFF_COLOR, DiffTriangle } from '@/ui/DiffTriangle';
import { Icon } from '@/ui/Icon';

import { clockFromDigits, type PadMode } from './numberPadInput';
import { useLoadLine } from './useLoadLine';

type Props = {
  mode: PadMode;
  value: number | null; // grams, reps or seconds
  stepGrams: number; // used in 'load' mode; the reps step is 1 and the seconds step is 5
  editingText: string | null; // not null while the number pad is open for this field; for a time, the digits typed
  onChange: (value: number) => void;
  onPressValue: () => void;
  /** Makes the unit of 'reps' and 'seconds' a selector that opens the choice of measure. */
  onPressUnit?: () => void;
  /** How this value differs from the same one last time; absent or null: nothing is shown. */
  diff?: ValueDiff | null;
  /** The line under the load number (the load type): placed under the number, never past "kg". */
  under?: ReactNode;
};

const MIN_LOAD = 0;
const MIN_REPS = 1;
const MAX_REPS = 999;
/**
 * The difference keeps its drawn size at any system font scale: it cannot shrink, and the number
 * beside it can (`adjustsFontSizeToFit`, down to 0,8). With the difference fixed, the number's 0,8
 * is enough at 1,3x: "44:44" is 96,0 x 1,3 x 0,8 = 99,8 plus the 55,3 of "▲ 0:05" with its margin,
 * 155,1 of the 156 dp column. Letting the difference grow too would push the number past it.
 */
const DIFF_MAX_FONT_SCALE = 1;
const PLUS = '+';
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
  if (mode === 'seconds') return formatSetTime(value);
  return mode === 'load' ? formatLoad(value) : String(value);
}

/** The number typed on the pad as the field shows it: a time is the clock its digits read. */
function typedOf(mode: PadMode, text: string): string {
  return mode === 'seconds' ? clockFromDigits(text) : text;
}

function spokenOf(mode: PadMode, value: number | null): string {
  if (value === null) return 'sem valor';
  if (mode === 'load') return `${formatLoad(value)} kg`;
  return mode === 'seconds' ? spokenSetTime(value) : String(value);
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

type StepHalfProps = { sign: string; label: string; disabled: boolean; onPress: () => void };

/** One half of the step block: 56 wide and 48 high, the Android minimum for a touch. */
function StepHalf({ sign, label, disabled, onPress }: StepHalfProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.half, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <AppText variant="body" color={colors.accent} style={styles.sign}>
        {sign}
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
  diff = null,
  under,
}: Props) {
  const { min, max, step } = limitsOf(mode, stepGrams);
  const { noun, title, unit, color } = WORDS[mode];
  const shown = shownOf(mode, value);
  const editing = editingText !== null;
  // A load is always "kg": only the unit of reps and seconds can be a selector, and not while the
  // number pad is open on the field: the measure is not changed in the middle of typing.
  const selector = mode !== 'load' && onPressUnit !== undefined && !editing;

  // From an empty field "+" lands on the step and "−" on the lowest value.
  const increase = () =>
    onChange(value === null ? Math.max(min, step) : Math.min(max, value + step));
  const decrease = () => onChange(value === null ? min : Math.max(min, value - step));

  // The difference is spoken with the value: the screen reader reads the number as one button.
  const spoken = [
    title,
    spokenOf(mode, value),
    ...(diff ? [`${diff.spoken} que na última vez`] : []),
    'toque para digitar',
  ].join(', ');
  const loadLine = useLoadLine(under !== undefined);

  const numberColumn = (
    <View testID={`${mode}-number`} style={styles.numberColumn}>
      <View testID={`${mode}-content`} style={styles.content}>
        {diff ? (
          <View testID={`${mode}-diff`} style={styles.diff}>
            <DiffTriangle direction={diff.direction} />
            <AppText
              variant="label"
              color={DIFF_COLOR[diff.direction]}
              style={styles.diffText}
              maxFontSizeMultiplier={DIFF_MAX_FONT_SCALE}
            >
              {diff.text}
            </AppText>
          </View>
        ) : null}
        <View
          testID={`${mode}-digits`}
          onLayout={loadLine.onNumberLayout}
          style={[styles.number, !editing && styles.underline]}
        >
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
    </View>
  );
  const unitColumn = (
    <View testID={`${mode}-unit`} onLayout={loadLine.onUnitLayout} style={styles.unitColumn}>
      {selector ? (
        <UnitSelector unit={mode === 'seconds' ? 'min' : 'reps'} onPress={onPressUnit} />
      ) : (
        <View
          testID={`${mode}-unit-text`}
          onLayout={loadLine.onUnitTextLayout}
          style={styles.plainUnit}
        >
          <AppText variant="label" color={colors.textMuted} style={styles.plainUnitText}>
            {unit}
          </AppText>
        </View>
      )}
    </View>
  );

  return (
    <View testID={`${mode}-row`} style={styles.row}>
      <View testID={`${mode}-group`} style={styles.group}>
        {selector ? (
          // The selector is a button of its own, so it cannot sit inside the button of the number.
          <View testID={`${mode}-value`} style={[styles.value, editing && styles.editing]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={spoken}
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
            accessibilityLabel={spoken}
            onPress={onPressValue}
            style={[styles.value, editing && styles.editing]}
          >
            {numberColumn}
            {unitColumn}
          </Pressable>
        )}
        {under === undefined ? null : (
          <View
            testID={`${mode}-line`}
            onLayout={loadLine.onLineLayout}
            // Not read, and not focusable, until it has its place.
            importantForAccessibility={loadLine.ready ? 'auto' : 'no-hide-descendants'}
            accessibilityElementsHidden={!loadLine.ready}
            style={[styles.line, loadLine.lineStyle]}
          >
            {under}
          </View>
        )}
      </View>
      <View testID={`${mode}-steps`} style={styles.steps}>
        <StepHalf
          sign={PLUS}
          label={`Aumentar ${noun}`}
          disabled={value !== null && value >= max}
          onPress={increase}
        />
        <View testID={`${mode}-steps-line`} style={styles.stepsLine} />
        <StepHalf
          sign={MINUS}
          label={`Diminuir ${noun}`}
          disabled={value !== null && value <= min}
          onPress={decrease}
        />
      </View>
    </View>
  );
}

/*
 * The widths at 360 dp (the S23), measured on the Barlow files: the screen's 20 on each side and the
 * card's 16 leave 288; the step block takes 56 and the gap before it 8, so the value box is 224
 * wide, 220 inside its 2 dp border, and without the unit column (64) the number column is 156.
 *  - "102,5" (81,7 at 46 pt) with "▼ 2,5 kg" (9 + 4 + 39,3 at 15 pt, then the margin of 12): 146,0.
 *  - "44:44" (96,0) with "▲ 0:05" (9 + 4 + 30,3, then 12): 151,3. Both fit; a wider difference
 *    next to a wider number shrinks the number (down to 0,8), never the unit column.
 *  - The line under the load ends at "kg", at 186,9 in the box: "cada lado ⌄" (83,2) and
 *    "102,5 kg no total" (8 + 92,0) are 183,2 wide and fit; only a sum of four digits (a side of
 *    500 kg or more) is wider, and its "no total" goes to a second line.
 */
const styles = StyleSheet.create({
  // The step block is centred on the height of everything beside it: the number and, for the
  // load, the line under it.
  row: { flexDirection: 'row', alignItems: 'center' },
  group: { flex: 1, marginRight: spacing.sm },
  // One grey piece: "+" over "−", each half 56 x 48, with a thin line inset from the sides.
  steps: {
    width: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.surface2,
    overflow: 'hidden',
  },
  half: { width: 56, height: 48, alignItems: 'center', justifyContent: 'center' },
  stepsLine: { height: 1, marginHorizontal: 10, backgroundColor: colors.line3 },
  sign: { fontFamily: fontFamilies.medium, fontSize: 26, lineHeight: 30 },
  pressed: { backgroundColor: colors.surface3 },
  disabled: { opacity: 0.4 },
  value: {
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Placed by `useLoadLine` once measured; the sum goes along on the same line.
  line: { alignSelf: 'flex-start', marginTop: 6 },
  numberPress: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  editing: { backgroundColor: colors.background, borderColor: colors.accent },
  // The number runs to the right edge of its column: that edge is the axis the rows share.
  numberColumn: { flex: 1, alignItems: 'flex-end' },
  // The difference to last time hangs left of the number: the number keeps the axis of the rows.
  content: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  diff: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginRight: spacing.md,
    flexShrink: 0,
  },
  diffText: { fontFamily: fontFamilies.semiBold, fontSize: 15 },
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
  // The wrapper is what is measured (the end of "kg"): its text sits at the inset of the selector's.
  plainUnit: { marginLeft: UNIT_TEXT_INSET },
  plainUnitText: { fontSize: 16, lineHeight: 22 },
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
