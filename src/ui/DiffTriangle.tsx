import { StyleSheet, View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import type { ColorPalette } from '@/theme/tokens';

/** Width and height of a triangle: wide enough to read as an arrow next to 13-point text. */
const TRIANGLE_WIDTH = 9;
const TRIANGLE_HEIGHT = 8;

/** Returns the colour of a value that went up or down for the given palette. */
export function diffColor(direction: 'up' | 'down', palette: ColorPalette): string {
  return direction === 'up' ? palette.up : palette.danger;
}

/**
 * A filled triangle drawn with borders: no font glyph, so it looks the same on every phone.
 * `color` replaces the colour of up and down where neither is better (the watch's numbers).
 */
export function DiffTriangle({ direction, color }: { direction: 'up' | 'down'; color?: string }) {
  const palette = useColors();
  const fill = color ?? diffColor(direction, palette);
  return (
    <View
      testID={`diff-${direction}`}
      style={
        direction === 'up'
          ? { ...styles.triangle, ...styles.pointsUp, borderBottomColor: fill }
          : { ...styles.triangle, ...styles.pointsDown, borderTopColor: fill }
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
