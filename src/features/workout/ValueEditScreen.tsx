import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatLoadStep, roundLoad } from '@/domain/load';
import { LOAD_TYPE_WORDS, type LoadType } from '@/domain/loadType';
import { TIME_STEP_SECONDS } from '@/domain/measure';
import type { ValueDiff } from '@/domain/workouts/lastTimeLine';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { TapText } from '@/ui/fullText/TapToReadWhole';
import { DiffTriangle } from '@/ui/DiffTriangle';
import { Icon } from '@/ui/Icon';
import { slopTo48 } from '@/ui/touch';

import { NumberPad } from './NumberPad';
import type { PadKey, PadMode } from './numberPadInput';
import { limitsOf, spokenOf, typedOf, WORDS } from './valueFields';

type Props = {
  field: PadMode;
  /** What is typed: a load or whole reps as written, the digits that type the clock for a time. */
  text: string;
  /** The number the step buttons start from: the typed number, else the field's own. */
  value: number | null;
  /** The step of the load of the exercise, in grams. */
  stepGrams: number;
  /** False while what is typed is not a number. */
  canConfirm: boolean;
  /** Optional header context showing what field, set and exercise are being edited (mockup 79 3+). */
  context?: { title: string; subtitle?: string };
  /** How the load is written, named at the left of the display. Absent: 'total'. */
  loadType?: LoadType;
  /** How the number now typed differs from the same one last time; absent or null: nothing. */
  diff?: ValueDiff | null;
  /** The kicker at the left of the display; null leaves it out. Absent: the load type or the field. */
  kicker?: string | null;
  /** The lowest repetitions the field takes: 0 for a part after the first (mockup 243). Default 1. */
  minReps?: number;
  /** One line under the display ("0 encerra a série nesta parte", mockup 243); absent or null: none. */
  hint?: string | null;
  /** A step button was pressed: the number it lands on. Absent: no step buttons (mockup 174). */
  onStep?: (value: number) => void;
  onKey: (key: PadKey) => void;
  onConfirm: () => void;
  /** The back button: leaves without keeping what was typed or stepped. */
  onBack: () => void;
};

const MINUS = '−';
const PLUS = '+';

/** What a step button says after its sign: "2,5 kg" for the load, "1" for reps, "5 s" for time. */
function stepText(field: PadMode, stepGrams: number): string {
  if (field === 'load') return `${formatLoadStep(stepGrams)} kg`;
  return field === 'reps' ? '1' : `${TIME_STEP_SECONDS} s`;
}

/** The kicker at the left of the display: the load type for a load, else the field (mockup 79). */
function kickerOf(field: PadMode, loadType: LoadType): string {
  if (field === 'load') return LOAD_TYPE_WORDS[loadType].toUpperCase();
  return field === 'reps' ? 'REPS' : 'TEMPO';
}

type StepButtonProps = {
  sign: string;
  text: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
};

function StepButton({ sign, text, label, disabled, onPress }: StepButtonProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <AppText variant="heading" color={colors.accent} style={styles.stepText}>
        {`${sign} ${text}`}
      </AppText>
    </Pressable>
  );
}

/**
 * The screen that edits one number of the set card (mockup 79 3+): context header on top,
 * full-width recessed display card in the middle, wide − / + bar above the tactile number pad.
 * It holds nothing of the set: the caller keeps what is typed and decides what OK and back do.
 */
export function ValueEditScreen({
  field,
  text,
  value,
  stepGrams,
  canConfirm,
  context,
  loadType = 'total',
  diff = null,
  kicker,
  minReps,
  hint = null,
  onStep,
  onKey,
  onConfirm,
  onBack,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { min, max, step } = limitsOf(field, stepGrams, minReps);
  const { noun, title, unit } = WORDS[field];
  // The figure is one thing to a screen reader, and says the number as it stands.
  const spoken = [
    `${title}, ${text === '' ? 'sem valor' : spokenOf(field, value)}`,
    ...(diff ? [`${diff.spoken} que na última vez`] : []),
  ].join(', ');
  const stepWord = stepText(field, stepGrams);

  // A step of two decimals (1,25 kg) still leaves a load of 0,1 kg (user, 07/12/2026).
  const snap = (next: number) => (field === 'load' ? roundLoad(next) : next);
  // From an empty field "+" lands on the step and "−" on the lowest value.
  const increase = () =>
    onStep?.(value === null ? snap(Math.max(min, step)) : Math.min(max, snap(value + step)));
  const decrease = () => onStep?.(value === null ? min : Math.max(min, snap(value - step)));
  const kickerText = kicker === undefined ? kickerOf(field, loadType) : kicker;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar sem guardar"
          hitSlop={slopTo48(44)}
          onPress={onBack}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Icon name="back" size={22} />
        </Pressable>
        {context ? (
          <View style={styles.context}>
            <AppText variant="heading" numberOfLines={1} style={styles.contextTitle}>
              {context.title}
            </AppText>
            {context.subtitle ? (
              // The exercise of the value; cut, a tap shows it whole (mockup 223).
              <TapText
                testID="value-edit-subtitle"
                fullText={{ kind: 'exercise', name: context.subtitle }}
                variant="caption"
                color={colors.textMuted}
                numberOfLines={1}
              >
                {context.subtitle}
              </TapText>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={styles.room}>
        <View
          accessible
          accessibilityLabel={spoken}
          accessibilityLiveRegion="polite"
          style={styles.display}
        >
          <View style={styles.displayHead}>
            {kickerText === null ? (
              <View />
            ) : (
              <AppText variant="caption" color={colors.textMuted} style={styles.kicker}>
                {kickerText}
              </AppText>
            )}
            {diff ? (
              <View testID="edit-diff" style={styles.diff}>
                <DiffTriangle direction={diff.direction} />
                <AppText
                  variant="caption"
                  color={diff.direction === 'up' ? colors.up : colors.danger}
                  style={styles.kicker}
                >
                  {diff.text}
                </AppText>
              </View>
            ) : null}
          </View>
          <View style={styles.figure}>
            <View style={styles.numberBox}>
              <Text
                testID="edit-number"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.5}
                style={styles.number}
              >
                {typedOf(field, text)}
              </Text>
              <View testID="edit-caret" style={styles.caret} />
            </View>
            <AppText variant="heading" color={colors.textMuted} style={styles.unit}>
              {unit}
            </AppText>
          </View>
        </View>
        {hint ? (
          <AppText
            testID="edit-hint"
            variant="caption"
            color={colors.textMuted}
            style={styles.hint}
          >
            {hint}
          </AppText>
        ) : null}
      </View>

      {onStep ? (
        <View style={styles.stepRow}>
          <StepButton
            sign={MINUS}
            text={stepWord}
            label={`Diminuir ${noun}`}
            disabled={value !== null && value <= min}
            onPress={decrease}
          />
          <StepButton
            sign={PLUS}
            text={stepWord}
            label={`Aumentar ${noun}`}
            disabled={value !== null && value >= max}
            onPress={increase}
          />
        </View>
      ) : null}

      <View style={styles.pad}>
        <NumberPad mode={field} canConfirm={canConfirm} onKey={onKey} onConfirm={onConfirm} />
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    screen: { flex: 1 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    back: {
      width: 44,
      height: 44,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.line2,
      backgroundColor: colors.surface1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    context: { flex: 1, gap: 1 },
    contextTitle: { fontFamily: fontFamilies.semiBold },
    pressed: { backgroundColor: colors.surface2 },
    // The room above the step bar and pad, holding the recessed full-width display card.
    room: { flex: 1, justifyContent: 'center', paddingVertical: spacing.md },
    hint: { marginTop: spacing.md, textAlign: 'center' },
    display: {
      minHeight: 132,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
    },
    displayHead: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 17,
    },
    kicker: {
      fontFamily: fontFamilies.semiBold,
      fontSize: 10.5,
      lineHeight: 15,
      letterSpacing: 0.5,
    },
    diff: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    figure: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: spacing.sm,
      minWidth: 0,
    },
    numberBox: { flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
    number: {
      ...typography.title,
      fontSize: 64,
      lineHeight: 72,
      color: colors.text,
      flexShrink: 1,
    },
    caret: { width: 3, height: 48, marginLeft: 4, backgroundColor: colors.accent },
    unit: { fontFamily: fontFamilies.medium, fontSize: 20, lineHeight: 24 },
    stepRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    step: {
      flex: 1,
      minHeight: 54,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: { opacity: 0.4 },
    stepText: { fontFamily: fontFamilies.semiBold, fontSize: 20, lineHeight: 24 },
    // The pad runs to the edges of the screen, outside the padding of the screen itself.
    pad: { marginHorizontal: -spacing.xl, marginBottom: -spacing.xl },
  });
