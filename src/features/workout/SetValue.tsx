import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ValueDiff } from '@/domain/workouts/lastTimeLine';
import { colors, fontFamilies, spacing, typography } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { DIFF_COLOR, DiffTriangle } from '@/ui/DiffTriangle';

import type { PadMode } from './numberPadInput';
import { UnitSelector } from './UnitSelector';
import { shownOf, spokenOf, WORDS } from './valueFields';

type Props = {
  mode: PadMode;
  value: number | null; // grams, reps or seconds
  /** Opens the edit screen for this number. */
  onPressValue: () => void;
  /** Makes the unit of 'reps' and 'seconds' a selector that opens the choice of measure. */
  onPressUnit?: () => void;
  /** How this value differs from the same one last time; absent or null: nothing is shown. */
  diff?: ValueDiff | null;
  /** The line under the number and its unit (the load type of the load), centred under them. */
  under?: ReactNode;
};

/**
 * The difference keeps its drawn size at any system font scale: it cannot shrink, and the number
 * under it can (`adjustsFontSizeToFit`, down to `MIN_NUMBER_SCALE`).
 */
const DIFF_MAX_FONT_SCALE = 1;
/** The height the difference line takes, with or without a difference: the label line (18) and 2 under it. */
const DIFF_ROOM = 20;
/**
 * How far the number may shrink to fit its half. At 360 dp the half is 140 wide: "44:44" is 96,0 at
 * 46 pt and its "min ⌄" selector is about 52 with the 6 before it, so the number gets 82 and shrinks
 * to 0,85. At a system font of 1,3x the number is 124,8 wide and the selector, capped at 1,15x
 * (`UnitSelector`), is about 56 with the 6 before it: the number gets 78 and needs 0,63, so 0,6
 * keeps it on one line.
 */
const MIN_NUMBER_SCALE = 0.6;

/**
 * One number of the set card, in its half of the card (mockup 71): the difference to last time on
 * top, the number with its unit in the middle, and under them whatever `under` holds. It has no
 * step buttons: a press on the number opens the edit screen, where the steps are.
 */
export function SetValue({ mode, value, onPressValue, onPressUnit, diff = null, under }: Props) {
  const { title, unit, color } = WORDS[mode];
  // A load is always "kg": only the unit of reps and time can be a selector.
  const selector = mode !== 'load' && onPressUnit !== undefined;

  // The difference is spoken with the value: the screen reader reads the number as one button.
  const spoken = [
    title,
    spokenOf(mode, value),
    ...(diff ? [`${diff.spoken} que na última vez`] : []),
    'toque para digitar',
  ].join(', ');

  const number = (
    <View testID={`${mode}-digits`} style={[styles.number, styles.underline]}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={MIN_NUMBER_SCALE}
        style={[styles.numberText, { color }]}
      >
        {shownOf(mode, value)}
      </Text>
    </View>
  );

  return (
    <View testID={`${mode}-column`} style={styles.column}>
      <View
        testID={`${mode}-diff-room`}
        // It is in the label of the number: read apart, it would be said twice, and without "a mais".
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={styles.diffRoom}
      >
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
      </View>
      <View testID={`${mode}-figure`} style={styles.figure}>
        {selector ? (
          // The selector is a button of its own, so it cannot sit inside the button of the number.
          <>
            <Pressable
              testID={`${mode}-value`}
              accessibilityRole="button"
              accessibilityLabel={spoken}
              onPress={onPressValue}
              style={styles.numberPress}
            >
              {number}
            </Pressable>
            <View testID={`${mode}-unit`} style={styles.selectorBox}>
              <UnitSelector unit={mode === 'seconds' ? 'min' : 'reps'} onPress={onPressUnit} />
            </View>
          </>
        ) : (
          <Pressable
            testID={`${mode}-value`}
            accessibilityRole="button"
            accessibilityLabel={spoken}
            onPress={onPressValue}
            style={styles.numberPress}
          >
            {number}
            <View testID={`${mode}-unit`} style={styles.plainUnit}>
              <AppText variant="label" color={colors.textMuted} style={styles.plainUnitText}>
                {unit}
              </AppText>
            </View>
          </Pressable>
        )}
      </View>
      {under === undefined ? null : (
        <View testID={`${mode}-line`} style={styles.line}>
          {under}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Half of the card, its contents centred in it; `minWidth: 0` lets the half be narrower than what it holds.
  // Both halves have the same width whatever they hold: a wide number shrinks instead of pushing.
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, alignItems: 'center' },
  diffRoom: { minHeight: DIFF_ROOM, justifyContent: 'center', alignItems: 'center' },
  diff: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
  },
  diffText: { fontFamily: fontFamilies.semiBold, fontSize: 15 },
  // The number and its unit on one line, centred; the number shrinks before the unit does.
  figure: {
    alignSelf: 'stretch',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberPress: { flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
  number: { flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
  underline: {
    borderBottomWidth: 2,
    borderBottomColor: colors.textFaint,
    borderStyle: 'dotted',
  },
  numberText: { ...typography.title, fontSize: 46, lineHeight: 52, flexShrink: 1 },
  plainUnit: { marginLeft: 7, flexShrink: 0 },
  plainUnitText: { fontSize: 16, lineHeight: 22 },
  selectorBox: { marginLeft: 6, flexShrink: 0 },
  // Under the number and its unit, centred on them.
  line: { alignSelf: 'center', marginTop: spacing.sm },
});
