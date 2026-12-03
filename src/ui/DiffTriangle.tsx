import { StyleSheet, View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { colors, type ColorPalette } from '@/theme/tokens';

/** Width and height of a triangle: wide enough to read as an arrow next to 13-point text. */
const TRIANGLE_WIDTH = 9;
const TRIANGLE_HEIGHT = 8;

/** Returns the colour of a value that went up or down for the given palette. */
export function diffColor(direction: 'up' | 'down', palette: ColorPalette): string {
  return direction === 'up' ? palette.up : palette.danger;
}

/** The colour of a value that went up (the app's only green) or down. */
export const DIFF_COLOR = { up: colors.up, down: colors.danger } as const;

/** A filled triangle drawn with borders: no font glyph, so it looks the same on every phone. */
export function DiffTriangle({ direction }: { direction: 'up' | 'down' }) {
  const color = diffColor(direction, useColors());
  return (
    <View
      testID={`diff-${direction}`}
      style={
        direction === 'up'
          ? { ...styles.triangle, ...styles.pointsUp, borderBottomColor: color }
          : { ...styles.triangle, ...styles.pointsDown, borderTopColor: color }
      }
    />
  );
}

const styles = StyleSheet.create({
  triangle: {
    width: 0,
    height: 0,
    borderLeftWidth: TRIANGLE_WIDTH / 2,
    borderRightWidth: TRIANGLE_WIDTH / 2,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  pointsUp: { borderBottomWidth: TRIANGLE_HEIGHT },
  pointsDown: { borderTopWidth: TRIANGLE_HEIGHT },
});
