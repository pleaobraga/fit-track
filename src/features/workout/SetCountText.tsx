import type { StyleProp, TextStyle } from 'react-native';

import { describeSetCount } from '@/domain/workouts/progress';
import type { SetKind } from '@/domain/workouts/types';
import { useColors } from '@/theme/ThemeProvider';
import type { TypographyVariant } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Props = {
  sets: { kind: SetKind }[];
  variant: Extract<TypographyVariant, 'label' | 'caption'>;
  /** Written before the count in the same line, e.g. "trocado, era Leg press. ". */
  prefix?: string;
  style?: StyleProp<TextStyle>;
  /** "2 aquec. + 4 trab.", with no "N séries:" (beside the group tag, mockup 231). */
  short?: boolean;
  numberOfLines?: number;
};

/** "4 séries: 1 aquec. + 3 trab." with each count in the colour of its kind. */
export function SetCountText({ sets, variant, prefix = '', style, short, numberOfLines }: Props) {
  const colors = useColors();
  const [head = '', counts = ''] = describeSetCount(sets).split(': ');
  return (
    <AppText
      variant={variant}
      color={colors.textSecondary}
      style={style}
      numberOfLines={numberOfLines}
    >
      {prefix}
      {short ? '' : `${head}: `}
      {counts.split(' + ').map((part, index) => (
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
