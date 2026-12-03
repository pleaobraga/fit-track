import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextLayoutEvent, type TextStyle } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { typography, type TypographyVariant } from '@/theme/tokens';

type Props = {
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
};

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
}: Props) {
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
    >
      {children}
    </Text>
  );
}
