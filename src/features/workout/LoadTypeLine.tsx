import type { ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatLoad } from '@/domain/load';
import type { ValueDiff } from '@/domain/workouts/lastTimeLine';
import { LOAD_TYPE_WORDS, workLoadGrams, type LoadType } from '@/domain/loadType';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { DiffMark } from './SetValue';

/** The footer button is 34 dp high and reaches 44 dp of touch height by its vertical slop. */
const FOOTER_HIT_SLOP = { top: 5, bottom: 5 } as const;
/** Keeps the selector label on one line in half of a 360 dp card even at large system font scales. */
const SELECTOR_MAX_FONT_SCALE = 1.15;

type Props = {
  loadType: LoadType;
  /** The number written, in the type given; null while there is none. */
  loadGrams: number | null;
  /** Opens the choice of the load type. */
  onPress: () => void;
  /** Colour of the total sum for a per-side load (the set's kind colour; defaults to accent). */
  accentColor?: string;
  /** The difference of a part on the card, drawn in place of the line above the hairline (mockup 241 · Tela 2). */
  diff?: ValueDiff | null;
};

/**
 * The lower band of the load block on the set card (mockup 74): above the hairline, the total sum
 * for a per-side load above zero ("42,6 kg no total") or the quiet unit word ("quilos") so both
 * blocks share the same rhythm; below the hairline, the full-width "cada lado ⌄" / "peso total ⌄"
 * button that opens the choice of load type.
 */
export function LoadTypeLine({
  loadType,
  loadGrams,
  onPress,
  accentColor,
  diff = null,
}: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const resolvedAccentColor = accentColor ?? colors.accent;
  const word = LOAD_TYPE_WORDS[loadType];
  const sum =
    loadType === 'per_side' && loadGrams !== null && loadGrams > 0
      ? `${formatLoad(workLoadGrams(loadGrams, loadType))} kg`
      : null;

  return (
    <View testID="load-type-line" style={styles.column}>
      <View style={styles.sublineRoom}>
        {diff !== null ? (
          <DiffMark diff={diff} testID="load-diff" />
        ) : sum === null ? (
          <AppText
            variant="caption"
            color={colors.textFaint}
            numberOfLines={1}
            style={styles.quiet}
          >
            quilos
          </AppText>
        ) : (
          <Text
            testID="load-type-sum"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={styles.sumLine}
          >
            <Text style={[styles.sum, { color: resolvedAccentColor }]}>{sum}</Text>
            {' no total'}
          </Text>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tipo de carga: ${word}${sum === null ? '' : `, ${sum} no total`}`}
        onPress={onPress}
        hitSlop={FOOTER_HIT_SLOP}
        style={({ pressed }) => [styles.selector, pressed && styles.pressed]}
      >
        <AppText
          variant="caption"
          color={colors.textSecondary}
          numberOfLines={1}
          maxFontSizeMultiplier={SELECTOR_MAX_FONT_SCALE}
          style={styles.selectorText}
        >
          {word}
        </AppText>
        <Icon name="chevron-down" size={13} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    column: { alignSelf: 'stretch' },
    sublineRoom: {
      minHeight: 17,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
      marginBottom: spacing.sm,
    },
    quiet: { textAlign: 'center' },
    sumLine: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
    sum: { ...typography.caption, fontFamily: fontFamilies.semiBold },
    selector: {
      minHeight: 34,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      paddingHorizontal: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
    },
    selectorText: { fontFamily: fontFamilies.medium },
    pressed: { backgroundColor: colors.surface2 },
  });
