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
            <AppText
              variant="label"
              color={
                selected
                  ? selectedColor !== undefined
                    ? colors.background
                    : colors.text
                  : colors.textMuted
              }
              style={[styles.text, compact && styles.compactText, selected && styles.textSelected]}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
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
});
