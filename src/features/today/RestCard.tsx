import { StyleSheet, View } from 'react-native';

import { todayIsoDate } from '@/domain/dates';
import { relativeDayLabel } from '@/domain/planning/calendar';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

type Props = {
  /** The routine with the closest planned day, or none when no routine has a known day. */
  next: { routineName: string; date: string } | null;
};

/** Today when nothing is planned: "Dia de descanso" and, when known, the next workout. */
export function RestCard({ next }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="rest-card" style={styles.card}>
      <View style={styles.tile}>
        <Icon name="rest" size={22} color={colors.textMuted} />
      </View>
      <View style={styles.text}>
        <AppText variant="title" numberOfLines={1}>
          Dia de descanso
        </AppText>
        {next ? (
          <AppText variant="label" color={colors.textSecondary}>
            {`próximo treino: ${next.routineName}, ${relativeDayLabel(next.date, todayIsoDate())}`}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      // 8 dp under the date in every state of the day (mockup 150, D11).
      marginTop: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.lg,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    tile: {
      width: 44,
      height: 44,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1 },
  });
