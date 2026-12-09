import { StyleSheet, View, type TextLayoutEvent } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';

import { CutText } from './CutText';

type Props = {
  label: string;
  /** The whole label, on as many lines as it takes (the full-text sheet). Default: one line, cut with "…". */
  whole?: boolean;
  /** The lines of the label, for whoever measures it. */
  onTextLayout?: (event: TextLayoutEvent) => void;
  /** Told whether the one line cuts the label (mockup 223); its hidden copy is `${testID}-measure`. */
  onCutChange?: (cut: boolean) => void;
  testID?: string;
};

/**
 * A small label, such as a muscle group: a filled pill one shade above the card, as in the list of
 * routines (mockup 187 · option 1), the same on raised and on recessed cards. It never grows past
 * its container: a long label is cut at one line with "…" (mockups 217 and 221).
 */
export function Tag({ label, whole = false, onTextLayout, onCutChange, testID }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="tag" style={styles.tag}>
      <CutText
        testID={testID}
        variant="caption"
        color={colors.textSecondary}
        numberOfLines={whole ? undefined : 1}
        onTextLayout={onTextLayout}
        onCutChange={onCutChange}
      >
        {label}
      </CutText>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // The border keeps the size of before, in the colour of the fill, so nothing moves.
    tag: {
      alignSelf: 'flex-start',
      maxWidth: '100%',
      flexShrink: 1,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.surface2,
      backgroundColor: colors.surface2,
    },
  });
