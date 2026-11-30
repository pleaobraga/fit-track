import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

import { colors, typography, type TypographyVariant } from '@/theme/tokens';

type Props = {
  variant: TypographyVariant;
  color?: string;
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
};

export function AppText({ variant, color = colors.text, children, style, numberOfLines }: Props) {
  return (
    <Text style={[typography[variant], { color }, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}
