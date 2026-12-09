import { StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Props = {
  secondsLeft: number;
  /** "2ª parte · 33,8 kg × 4": the part that comes next. */
  next: string;
};

/** "0:12": minutes and two-digit seconds. */
export function formatPause(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * The short pause between two parts (mockup 225 · opção 1): it takes the place of the two numbers,
 * with the look of the stopwatch of a timed set: the seconds left, large, and what comes next.
 */
export function PauseClock({ secondsLeft, next }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View
      testID="pause-clock"
      accessible
      accessibilityLabel={`Pausa curta, faltam ${Math.ceil(secondsLeft)} segundos. A seguir: ${next}`}
      style={styles.box}
    >
      <AppText variant="label" color={colors.textMuted} style={styles.kicker}>
        PAUSA CURTA
      </AppText>
      <AppText variant="title" color={colors.workSet} style={styles.clock}>
        {formatPause(secondsLeft)}
      </AppText>
      <AppText variant="caption" color={colors.textSecondary} style={styles.next} numberOfLines={1}>
        {`a seguir: ${next}`}
      </AppText>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    box: {
      height: 140,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    kicker: { fontFamily: fontFamilies.medium, fontSize: 11, lineHeight: 14, letterSpacing: 0.6 },
    clock: { fontSize: 80, lineHeight: 78, letterSpacing: 0.5 },
    next: { fontSize: 12.5, lineHeight: 17 },
  });
