import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Fills the selected option with this colour instead of the neutral one. */
  selectedColor?: string;
  /** Draws the selected option on a neutral surface pill with its text in this colour (a set's kind on its card). */
  selectedTextColor?: string;
  /** Recessed track for a control sitting inside a surface1 card, so the track stays visible. */
  recessed?: boolean;
  /** Smaller text and padding, sized to its content: the "Comparar com" control of the numbers view. */
  compact?: boolean;
  /** Four options in one row of a 360 dp screen (the analyses tab): 2 dp each side of a label instead of 8, and the label on one line. */
  dense?: boolean;
  /** 34 dp high instead of 44, for the kind of the set on its card (mockup 42, option C). The touch still reaches 44 dp by its slop. */
  low?: boolean;
};

/** The options of a compact control are short, so each one reaches 48 dp of height by its slop. */
const COMPACT_HIT_SLOP = { top: 11, bottom: 11 } as const;

/** A low option is 34 dp high and reaches 44 dp of touch by its slop. */
const LOW_HIT_SLOP = { top: 5, bottom: 5 } as const;

/** Mockup 30 puts 9 dp each side of a compact label: 1 dp of slack in the label box, the rest here. */
const COMPACT_LABEL_SLACK = 1;
const COMPACT_OPTION_PADDING = 9 - COMPACT_LABEL_SLACK;

/** A dense option keeps 2 dp each side of its label, so "Exercícios" fits in a quarter of the row. */
const DENSE_OPTION_PADDING = 2;

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  selectedColor,
  selectedTextColor,
  recessed,
  compact,
  dense,
  low,
}: Props<T>) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const textColor = (selected: boolean) => {
    if (!selected) return colors.textMuted;
    if (selectedColor !== undefined) return colors.background;
    if (selectedTextColor !== undefined) return selectedTextColor;
    return colors.accent;
  };

  return (
    <View
      accessibilityRole="radiogroup"
      style={[
        styles.container,
        recessed && styles.recessedContainer,
        compact && styles.compactContainer,
      ]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={compact ? option.label : undefined}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            hitSlop={compact ? COMPACT_HIT_SLOP : low ? LOW_HIT_SLOP : undefined}
            style={[
              styles.option,
              compact && styles.compactOption,
              dense && !compact && styles.denseOption,
              low && !compact && styles.lowOption,
              selected && styles.selected,
              selected && selectedColor !== undefined && { backgroundColor: selectedColor },
            ]}
          >
            {compact ? (
              <CompactLabel label={option.label} selected={selected} color={textColor(selected)} />
            ) : (
              <AppText
                variant="label"
                color={textColor(selected)}
                numberOfLines={dense ? 1 : undefined}
                style={[styles.text, selected && styles.textSelected]}
              >
                {option.label}
              </AppText>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The label of a compact option. The option is as wide as its label, and two things made the label
 * read "vez" for "vez anterior": (1) the selected label is heavier, hence wider, than the others, so
 * an option sized by whichever label was drawn changed its width with the selection; (2) a label
 * laid out in a box of exactly its own measured width can end up a fraction narrower than the text
 * Android draws (pixel rounding), and then breaks at the space onto a second line that the
 * one-line option clips. The remedies: (1) the box is sized by a hidden copy in the heavy weight,
 * the same in every state; (2) that box carries 1 dp of slack on each side (taken from the option's
 * own padding, so the control is not wider), and the visible label is stretched over all of it, its
 * text centred by `textAlign`, so no label is ever laid out in a box of exactly its own width.
 */
function CompactLabel({
  label,
  selected,
  color,
}: {
  label: string;
  selected: boolean;
  color: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View>
      <View
        style={styles.sizing}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <AppText
          variant="label"
          numberOfLines={1}
          ellipsizeMode="clip"
          style={[styles.text, styles.compactText, styles.textSelected]}
        >
          {label}
        </AppText>
      </View>
      <View style={styles.overlay}>
        <AppText
          variant="label"
          color={color}
          numberOfLines={1}
          ellipsizeMode="clip"
          style={[styles.text, styles.compactText, selected && styles.textSelected]}
        >
          {label}
        </AppText>
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      padding: 3,
      borderRadius: radius.md,
      backgroundColor: colors.surface0,
      borderWidth: 1,
      borderColor: colors.line1,
    },
    recessedContainer: {
      backgroundColor: colors.surface0,
      borderWidth: 1,
      borderColor: colors.line1,
    },
    option: {
      flex: 1,
      // 48 dp, the smallest touch (validation point F: the tabs grow 4 dp).
      minHeight: 48,
      paddingHorizontal: spacing.sm,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    denseOption: { paddingHorizontal: DENSE_OPTION_PADDING },
    lowOption: { minHeight: 34 },
    selected: { backgroundColor: colors.surface2 },
    text: { textAlign: 'center' },
    textSelected: { fontFamily: fontFamilies.semiBold },
    // Mockup 30, ".v30-cmp .seg3 span": 5 × 9 padding, 11.5 pt text, no stretching.
    compactContainer: { alignSelf: 'flex-start' },
    compactOption: {
      flex: 0,
      minHeight: 0,
      paddingVertical: 5,
      paddingHorizontal: COMPACT_OPTION_PADDING,
    },
    compactText: { fontSize: 11.5, lineHeight: 16 },
    sizing: { opacity: 0, paddingHorizontal: COMPACT_LABEL_SLACK },
    // No `alignItems`: the label is stretched over the whole box and centres its own text.
    overlay: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  });
