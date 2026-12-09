import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextLayoutEvent, type TextStyle } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { typography, type TypographyVariant } from '@/theme/tokens';

export type AppTextProps = {
  variant: TypographyVariant;
  color?: string;
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  /** What happens to the end of a line cut by `numberOfLines`; "clip" cuts without an ellipsis. */
  ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
  testID?: string;
  /** What a screen reader says in place of the text, e.g. a time in words instead of a clock. */
  accessibilityLabel?: string;
  /** Caps how much a larger system font scale may grow this text; unset, it follows the scale. */
  maxFontSizeMultiplier?: number;
  /** Tells how the text broke into lines, for a caller that has to know if it was cut. */
  onTextLayout?: (event: TextLayoutEvent) => void;
  /**
   * A number that does not fit shrinks until it fits, down to `MIN_FIT_SCALE` (mockup 221, as the
   * set card does). Use with `numberOfLines={1}`.
   */
  fit?: boolean;
  /** The text can be selected and copied (the whole text of a cut name, mockup 223). */
  selectable?: boolean;
};

/** The smallest a number shrinks to fit: that of the set card (`SetValue`). */
export const MIN_FIT_SCALE = 0.6;

export function AppText({
  variant,
  color,
  children,
  style,
  numberOfLines,
  ellipsizeMode,
  testID,
  accessibilityLabel,
  maxFontSizeMultiplier,
  onTextLayout,
  fit = false,
  selectable,
}: AppTextProps) {
  const colors = useColors();
  return (
    <Text
      style={[typography[variant], { color: color ?? colors.text }, style]}
      numberOfLines={numberOfLines}
      ellipsizeMode={ellipsizeMode}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      onTextLayout={onTextLayout}
      adjustsFontSizeToFit={fit || undefined}
      minimumFontScale={fit ? MIN_FIT_SCALE : undefined}
      selectable={selectable}
    >
      {children}
    </Text>
  );
}
