import type { StyleProp, TextStyle } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import type { TypographyVariant } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Props = {
  /** describeSets: "1 aquec. + 2 trab.". */
  text: string;
  variant: Extract<TypographyVariant, 'body' | 'label' | 'caption'>;
  /** Struck through and muted: what the routine stops having. */
  struck?: boolean;
  style?: StyleProp<TextStyle>;
};

/** "1 aquec. + 2 trab." with each count in the colour of its kind (warm-up blue, work yellow). */
export function SetCounts({ text, variant, struck = false, style }: Props) {
  const colors = useColors();
  return (
    <AppText
      variant={variant}
      color={colors.textSecondary}
      style={[struck && { textDecorationLine: 'line-through', opacity: 0.55 }, style]}
    >
      {text.split(' + ').map((part, index) => (
        <AppText
          key={part}
          variant={variant}
          color={part.endsWith('aquec.') ? colors.warmupSet : colors.workSet}
        >
          {index > 0 ? ' + ' : ''}
          {part}
        </AppText>
      ))}
    </AppText>
  );
}
