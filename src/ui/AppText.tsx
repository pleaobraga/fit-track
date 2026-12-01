import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextLayoutEvent, type TextStyle } from 'react-native';

import { colors, typography, type TypographyVariant } from '@/theme/tokens';

type Props = {
  variant: TypographyVariant;
  color?: string;
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  testID?: string;
  /** Tells how the text broke into lines, for a caller that has to know if it was cut. */
  onTextLayout?: (event: TextLayoutEvent) => void;
};

export function AppText({
  variant,
  color = colors.text,
  children,
  style,
  numberOfLines,
  testID,
  onTextLayout,
}: Props) {
  return (
    <Text
      style={[typography[variant], { color }, style]}
      numberOfLines={numberOfLines}
      testID={testID}
      onTextLayout={onTextLayout}
    >
      {children}
    </Text>
  );
}
