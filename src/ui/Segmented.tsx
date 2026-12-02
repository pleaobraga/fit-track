import { Pressable, StyleSheet, View } from 'react-native';

import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';

import { AppText } from './AppText';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Fills the selected option with this colour instead of the neutral one (a set's kind). */
  selectedColor?: string;
  /** Smaller text and padding, sized to its content: the "Comparar com" control of the numbers view. */
  compact?: boolean;
};

/** The options of a compact control are short, so each one reaches 48 dp of height by its slop. */
const COMPACT_HIT_SLOP = { top: 11, bottom: 11 } as const;

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  selectedColor,
  compact,
}: Props<T>) {
  const textColor = (selected: boolean) =>
    selected ? (selectedColor !== undefined ? colors.background : colors.text) : colors.textMuted;

  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.container, compact && styles.compactContainer]}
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
            hitSlop={compact ? COMPACT_HIT_SLOP : undefined}
            style={[
              styles.option,
              compact && styles.compactOption,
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
 * The label of a compact option. The option is as wide as its label, and the selected label is
 * heavier, hence wider, than the others: sized by whichever was drawn, the width changed with the
 * selection, and a label drawn into a box a fraction narrower than itself broke its last word onto
 * a second line the one-line option clips ("vez anterior" read "vez"). So the box is sized by a
 * hidden copy in the heavy weight, the same in every state, and the visible label is laid over it,
 * on one line, in the weight of its state.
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

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.md,
    backgroundColor: colors.surface1,
  },
  option: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: colors.surface3 },
  text: { textAlign: 'center' },
  textSelected: { fontFamily: fontFamilies.semiBold },
  // Mockup 30, ".v30-cmp .seg3 span": 5 × 9 padding, 11.5 pt text, no stretching.
  compactContainer: { alignSelf: 'flex-start' },
  compactOption: {
    flex: 0,
    minHeight: 0,
    paddingVertical: 5,
    paddingHorizontal: 9,
  },
  compactText: { fontSize: 11.5, lineHeight: 16 },
  sizing: { opacity: 0 },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
