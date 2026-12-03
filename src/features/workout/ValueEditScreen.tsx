import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatLoad } from '@/domain/load';
import { TIME_STEP_SECONDS } from '@/domain/measure';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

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
  /** A step button was pressed: the number it lands on. */
  onStep: (value: number) => void;
  onKey: (key: PadKey) => void;
  onConfirm: () => void;
  /** The back button: leaves without keeping what was typed or stepped. */
  onBack: () => void;
};

const MINUS = '−';
const PLUS = '+';

/** What a step button says: the step of the load like a load, "1" for reps, "5 s" for time. */
function stepText(field: PadMode, stepGrams: number): string {
  if (field === 'load') return formatLoad(stepGrams);
  return field === 'reps' ? '1' : `${TIME_STEP_SECONDS} s`;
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
        {`${sign}${text}`}
      </AppText>
    </Pressable>
  );
}

/**
 * The screen that edits one number of the set card (mockups 68 and 70): the back button on top,
 * "−step", the number big with its unit and "+step" in the middle, and the number pad under. It
 * holds nothing of the set: the caller keeps what is typed and decides what OK and back do.
 */
export function ValueEditScreen({
  field,
  text,
  value,
  stepGrams,
  canConfirm,
  onStep,
  onKey,
  onConfirm,
  onBack,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { min, max, step } = limitsOf(field, stepGrams);
  const { noun, title, unit } = WORDS[field];
  // The figure is one thing to a screen reader, and says the number as it stands.
  const spoken = `${title}, ${text === '' ? 'sem valor' : spokenOf(field, value)}`;
  const stepWord = stepText(field, stepGrams);

  // From an empty field "+" lands on the step and "−" on the lowest value.
  const increase = () => onStep(value === null ? Math.max(min, step) : Math.min(max, value + step));
  const decrease = () => onStep(value === null ? min : Math.max(min, value - step));

  return (
    <View style={styles.screen}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar sem guardar"
        onPress={onBack}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      >
        <Icon name="back" size={22} />
      </Pressable>

      <View style={styles.room}>
        <StepButton
          sign={MINUS}
          text={stepWord}
          label={`Diminuir ${noun}`}
          disabled={value !== null && value <= min}
          onPress={decrease}
        />
        <View
          accessible
          accessibilityLabel={spoken}
          accessibilityLiveRegion="polite"
          style={styles.figure}
        >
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
        <StepButton
          sign={PLUS}
          text={stepWord}
          label={`Aumentar ${noun}`}
          disabled={value !== null && value >= max}
          onPress={increase}
        />
      </View>

      <View style={styles.pad}>
        <NumberPad mode={field} canConfirm={canConfirm} onKey={onKey} onConfirm={onConfirm} />
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    screen: { flex: 1 },
    back: {
      width: 44,
      height: 44,
      marginTop: spacing.sm,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.line2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { backgroundColor: colors.surface2 },
    // The room above the pad, with the number and its buttons on its middle.
    room: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    step: {
      width: 76,
      height: 64,
      borderRadius: radius.lg,
      backgroundColor: colors.surface2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: { opacity: 0.4 },
    stepText: { fontFamily: fontFamilies.semiBold, fontSize: 20, lineHeight: 24 },
    figure: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: spacing.sm,
      minWidth: 0,
      paddingHorizontal: spacing.xs,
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
    // The pad runs to the edges of the screen, outside the padding of the screen itself.
    pad: { marginHorizontal: -spacing.xl, marginBottom: -spacing.xl },
  });
