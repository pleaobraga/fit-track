import type { ReactElement } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { spacing } from '@/theme/tokens';

import { Chip } from './Chip';

type Props = {
  testID: string;
  choices: readonly { key: string; label: string }[];
  /** The key of the chosen one. */
  value: string;
  onChange: (key: string) => void;
};

/** A horizontal row of chips, one chosen, in the order given; the bar of the scroll hidden. */
export function ChipStrip({ testID, choices, value, onChange }: Props): ReactElement {
  return (
    <ScrollView
      testID={testID}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.strip}
      contentContainerStyle={styles.content}
    >
      {choices.map((choice) => (
        <Chip
          key={choice.key}
          label={choice.label}
          selected={choice.key === value}
          onPress={() => onChange(choice.key)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // A horizontal ScrollView may shrink by default, which cut the chips; keep its content height.
  strip: {
    flexGrow: 0,
    flexShrink: 0,
    marginHorizontal: -spacing.xl,
    marginVertical: spacing.xs,
  },
  // 8 dp above and below the 32 dp chips: the strip is 48 dp, so the chips' slop reaches 48 dp
  // inside it (validation point F).
  content: { gap: 6, paddingHorizontal: spacing.xl, paddingVertical: 8 },
});
