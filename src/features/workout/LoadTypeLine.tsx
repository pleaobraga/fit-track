import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatLoad } from '@/domain/load';
import { LOAD_TYPE_WORDS, workLoadGrams, type LoadType } from '@/domain/loadType';
import { colors, fontFamilies, radius } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

/** The selector is under the touch size: this much more is touchable on every side. */
const HIT_SLOP = 8;

type SelectorProps = {
  /** What it says: "peso total" or "cada lado", in the words of the screen. */
  text: string;
  accessibilityLabel: string;
  onPress: () => void;
  /** The smaller one that sits in a column title (caption type, tighter insets). */
  compact?: boolean;
};

/** The bordered "peso total ⌄" / "cada lado ⌄" that opens the choice of the load type. */
export function LoadTypeSelector({
  text,
  accessibilityLabel,
  onPress,
  compact = false,
}: SelectorProps): ReactElement {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={HIT_SLOP}
      style={({ pressed }) => [
        styles.selector,
        compact && styles.selectorCompact,
        pressed && styles.pressed,
      ]}
    >
      <AppText
        variant={compact ? 'caption' : 'label'}
        color={colors.textSecondary}
        numberOfLines={compact ? 1 : undefined}
      >
        {text}
      </AppText>
      <Icon name="chevron-down" size={compact ? 12 : 14} color={colors.textSecondary} />
    </Pressable>
  );
}

type Props = {
  loadType: LoadType;
  /** The number written, in the type given; null while there is none. */
  loadGrams: number | null;
  /** Makes the type a selector that opens its choice. Left out, the line is plain text. */
  onPress?: () => void;
};

/**
 * The line under the load of the set card (mockup 38): the selector of the load type and, for a
 * load per side above zero, the sum in the accent colour ("40 kg no total"). Without `onPress` it is plain text.
 */
export function LoadTypeLine({ loadType, loadGrams, onPress }: Props): ReactElement {
  const word = LOAD_TYPE_WORDS[loadType];
  const sum =
    loadType === 'per_side' && loadGrams !== null && loadGrams > 0
      ? `${formatLoad(workLoadGrams(loadGrams, loadType))} kg`
      : null;

  return (
    <View style={styles.row}>
      {onPress ? (
        <LoadTypeSelector
          text={word}
          accessibilityLabel={`Tipo de carga: ${word}${sum === null ? '' : `, ${sum} no total`}`}
          onPress={onPress}
        />
      ) : (
        <AppText variant="label" color={colors.textSecondary}>
          {word}
        </AppText>
      )}
      {sum === null ? null : (
        <AppText variant="label" color={colors.textMuted}>
          <AppText variant="label" color={colors.accent} style={styles.sum}>
            {sum}
          </AppText>
          {' no total'}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  // The drawing of the unit selector of the numbers, but with its own insets: the line is not
  // aligned with any column, so it does not take the inset of the unit text.
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    paddingVertical: 3,
    paddingLeft: 8,
    paddingRight: 4,
    borderWidth: 1,
    borderColor: colors.line3,
    borderRadius: radius.sm,
  },
  selectorCompact: { paddingVertical: 2, paddingLeft: 6, paddingRight: 2 },
  pressed: { backgroundColor: colors.surface2 },
  sum: { fontFamily: fontFamilies.semiBold },
});
