import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ValueDiff } from '@/domain/workouts/lastTimeLine';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { DiffTriangle } from '@/ui/DiffTriangle';
import { Icon } from '@/ui/Icon';

import type { PadMode } from './numberPadInput';
import { shownOf, spokenOf, WORDS } from './valueFields';

type Props = {
  mode: PadMode;
  value: number | null; // grams, reps or seconds
  /** Opens the edit screen for this number. */
  onPressValue: () => void;
  /** Adds the measure selector footer to 'reps' and 'seconds' to open the choice of measure. */
  onPressUnit?: () => void;
  /** How this value differs from the same one last time; absent or null: nothing is shown. */
  diff?: ValueDiff | null;
  /** The lower band inside the block (the load sum and load-type footer on the load block). */
  under?: ReactNode;
  /** The part on the card, said after the kicker: "CARGA · 3ª PARTE" (mockup 224). */
  part?: string | null;
  /**
   * The colour of a part's number still to type (mockup 240 · Tela 2): with no value, the block is
   * outlined in it and its subline says "toque para digitar".
   */
  awaitColor?: string;
  /** 0 repetitions on a part before the last: the subline says "encerra a série" in it (mockup 243). */
  endsColor?: string;
};

const KICKER: Record<PadMode, string> = {
  load: 'CARGA',
  reps: 'REPS',
  seconds: 'TEMPO',
  hold: 'TEMPO',
};

const SUBLINE: Record<PadMode, string> = {
  load: 'quilos',
  reps: 'repetições',
  seconds: 'minutos',
  hold: 'segundos',
};

/**
 * The micro-header (kicker, unit hint and difference) keeps its drawn size at any system font
 * scale so both blocks stay level and never wrap inside half of a 360 dp card.
 */
const META_MAX_FONT_SCALE = 1;
/** The height of the micro-header row, with or without a difference. */
const META_HEIGHT = 18;
/** The footer button is 34 dp high and reaches 44 dp of touch height by its vertical slop. */
const FOOTER_HIT_SLOP = { top: 5, bottom: 5 } as const;
/** Keeps the footer selector label on one line at large system font scales. */
const FOOTER_MAX_FONT_SCALE = 1.15;
/**
 * How far the number may shrink to fit its block. Without a selector beside it, "102,5" and
 * "44:44" fit at 46 pt inside the 117 dp inner width of a 360 dp screen; 0,6 keeps them on one
 * line even with a larger system font or an inline unit alongside a difference.
 */
const MIN_NUMBER_SCALE = 0.6;

/**
 * One tactile metric block of the set card (mockup 74): a recessed dark well (`surface0` with a
 * subtle `line1` border) whose whole upper body opens the edit screen with tactile pressed
 * feedback. At the top sits the micro-header (kicker on the left; unit hint or difference to last
 * time on the right), in the middle the big number, and at the bottom a separated hairline footer
 * for the secondary selector (load type or measure).
 */
export function SetValue({
  mode,
  value,
  onPressValue,
  onPressUnit,
  diff = null,
  under,
  part = null,
  awaitColor,
  endsColor,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { title, unit } = WORDS[mode];
  const color = mode === 'reps' ? colors.reps : colors.text;
  // A load is always "kg": only reps and time offer a measure selector in the footer.
  const selector = mode !== 'load' && onPressUnit !== undefined;
  // When a difference occupies the top-right slot, keep "kg" or "min" beside the number so the unit stays visible.
  // A part on the card says its name at the top, so its difference goes under the number, in place
  // of the unit word (mockup 241 · Tela 2).
  const below = part !== null && diff !== null;
  const showInlineUnit = diff !== null && !below && (mode === 'load' || mode === 'seconds');
  const awaiting = awaitColor !== undefined && value === null;

  // The difference is spoken with the value: the screen reader reads the whole block body as one button.
  const spoken = [
    title,
    spokenOf(mode, value),
    ...(diff ? [`${diff.spoken} que na última vez`] : []),
    'toque para digitar',
  ].join(', ');

  return (
    <View
      testID={`${mode}-column`}
      style={[styles.column, awaiting && [styles.awaiting, { borderColor: awaitColor }]]}
    >
      <Pressable
        testID={`${mode}-value`}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        onPress={onPressValue}
        style={({ pressed }) => [
          styles.body,
          under !== undefined && styles.bodyWithUnder,
          pressed && styles.bodyPressed,
        ]}
      >
        <View style={styles.metaRow}>
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <AppText
              variant="caption"
              color={colors.textMuted}
              maxFontSizeMultiplier={META_MAX_FONT_SCALE}
              numberOfLines={1}
              style={styles.kicker}
            >
              {part ? `${KICKER[mode]} · ${part.toUpperCase()}` : KICKER[mode]}
            </AppText>
          </View>
          {diff && !below ? (
            <View
              testID={`${mode}-diff-room`}
              // Spoken in the label of the block body: read apart, it would be said twice, and without "a mais".
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
              style={styles.diffRoom}
            >
              <DiffMark diff={diff} testID={`${mode}-diff`} />
            </View>
          ) : (
            <View testID={`${mode}-diff-room`} style={styles.diffRoom}>
              <View testID={`${mode}-unit`}>
                <AppText
                  variant="caption"
                  color={colors.textFaint}
                  maxFontSizeMultiplier={META_MAX_FONT_SCALE}
                  numberOfLines={1}
                  style={styles.cornerUnit}
                >
                  {unit}
                </AppText>
              </View>
            </View>
          )}
        </View>

        <View testID={`${mode}-figure`} style={styles.figure}>
          <View testID={`${mode}-digits`} style={styles.number}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={MIN_NUMBER_SCALE}
              style={[styles.numberText, { color }]}
            >
              {shownOf(mode, value)}
            </Text>
          </View>
          {showInlineUnit ? (
            <View testID={`${mode}-unit`} style={styles.inlineUnit}>
              <AppText
                variant="label"
                color={colors.textMuted}
                maxFontSizeMultiplier={META_MAX_FONT_SCALE}
                style={styles.inlineUnitText}
              >
                {unit}
              </AppText>
            </View>
          ) : null}
        </View>

        {under === undefined && endsColor !== undefined ? (
          <View style={styles.sublineRoom}>
            <AppText
              variant="caption"
              color={endsColor}
              numberOfLines={1}
              style={styles.sublineText}
            >
              encerra a série
            </AppText>
          </View>
        ) : under === undefined && below ? (
          <View style={styles.sublineRoom}>
            <DiffMark diff={diff} testID={`${mode}-diff`} />
          </View>
        ) : under === undefined ? (
          <View style={styles.sublineRoom}>
            <AppText
              variant="caption"
              color={colors.textFaint}
              numberOfLines={1}
              style={styles.sublineText}
            >
              {awaiting ? 'toque para digitar' : SUBLINE[mode]}
            </AppText>
          </View>
        ) : null}
      </Pressable>

      {under !== undefined ? (
        <View testID={`${mode}-line`} style={styles.line}>
          {under}
        </View>
      ) : selector ? (
        <Pressable
          testID={`${mode}-measure`}
          accessibilityRole="button"
          accessibilityLabel={`Medida desta série: ${mode === 'seconds' ? 'tempo' : 'repetições'}`}
          onPress={onPressUnit}
          hitSlop={FOOTER_HIT_SLOP}
          style={({ pressed }) => [styles.footerButton, pressed && styles.footerPressed]}
        >
          <AppText
            variant="caption"
            color={colors.textSecondary}
            numberOfLines={1}
            maxFontSizeMultiplier={FOOTER_MAX_FONT_SCALE}
            style={styles.footerText}
          >
            {mode === 'seconds' ? 'tempo' : 'reps'}
          </AppText>
          <Icon name="chevron-down" size={13} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A difference to last time: the app's triangle and the amount, green up and red down. */
export function DiffMark({ diff, testID }: { diff: ValueDiff; testID?: string }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID={testID} style={styles.diff}>
      <DiffTriangle direction={diff.direction} />
      <AppText
        variant="label"
        color={diff.direction === 'up' ? colors.up : colors.danger}
        style={styles.diffText}
        maxFontSizeMultiplier={META_MAX_FONT_SCALE}
        numberOfLines={1}
      >
        {diff.text}
      </AppText>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // Half of the card as a recessed tactile well; `minWidth: 0` lets a wide number shrink instead of pushing.
    column: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
      minWidth: 0,
      backgroundColor: colors.surface0,
      borderWidth: 1,
      borderColor: colors.line1,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    awaiting: { borderWidth: 1.5 },
    body: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingTop: 8,
      paddingBottom: 6,
    },
    // When `under` provides the subline (load sum / "quilos"), keep a tight gap under the digits.
    bodyWithUnder: { paddingBottom: 2 },
    bodyPressed: { backgroundColor: colors.surface2 },
    metaRow: {
      alignSelf: 'stretch',
      minHeight: META_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.xs,
      marginBottom: 2,
    },
    kicker: {
      fontFamily: fontFamilies.medium,
      fontSize: 11,
      lineHeight: 15,
      letterSpacing: 0.6,
    },
    diffRoom: { minHeight: META_HEIGHT, justifyContent: 'center', alignItems: 'flex-end' },
    diff: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    diffText: { fontFamily: fontFamilies.semiBold, fontSize: 12, lineHeight: 16 },
    cornerUnit: { fontSize: 11, lineHeight: 15 },
    figure: {
      alignSelf: 'stretch',
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: spacing.xs,
    },
    number: { flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
    numberText: { ...typography.title, fontSize: 46, lineHeight: 50, flexShrink: 1 },
    inlineUnit: { flexShrink: 0 },
    inlineUnitText: { fontSize: 14, lineHeight: 18 },
    sublineRoom: { minHeight: 17, justifyContent: 'center', alignItems: 'center', marginTop: 2 },
    sublineText: { textAlign: 'center' },
    line: { alignSelf: 'stretch' },
    footerButton: {
      minHeight: 34,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      paddingHorizontal: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
    },
    footerText: { fontFamily: fontFamilies.medium },
    footerPressed: { backgroundColor: colors.surface2 },
  });
