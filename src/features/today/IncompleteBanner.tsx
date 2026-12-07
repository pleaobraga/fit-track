import { Pressable, StyleSheet, Text } from 'react-native';

import type { WorkoutListItem } from '@/db/repositories/workoutQueries';
import { formatDayMonth, parseIsoDate, weekdayName } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

const DAY_MS = 24 * 60 * 60 * 1000;
// From this many days back, the weekday no longer says which day it was.
const WEEKDAY_LIMIT_DAYS = 7;

/** The part in bold and the rest, which only a single workout has. */
function bannerParts(items: WorkoutListItem[], today: Date): { lead: string; rest: string } {
  const [only] = items;
  if (items.length !== 1 || !only)
    return { lead: `${items.length} treinos não concluídos`, rest: '' };

  const day = parseIsoDate(only.date);
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysAgo = Math.round((todayStart.getTime() - day.getTime()) / DAY_MS);
  const when =
    daysAgo <= 0
      ? 'hoje'
      : daysAgo === 1
        ? 'ontem'
        : daysAgo >= WEEKDAY_LIMIT_DAYS
          ? formatDayMonth(day.getTime())
          : weekdayName(day);
  return { lead: '1 treino não concluído', rest: `, de ${when}` };
}

/** "1 treino não concluído, de sexta" ("de hoje", "de ontem"), or "N treinos não concluídos" for several. */
export function incompleteBannerText(items: WorkoutListItem[], today: Date): string {
  const { lead, rest } = bannerParts(items, today);
  return lead + rest;
}

type Props = { items: WorkoutListItem[]; today: Date; onPress: () => void };

/** The warning at the top of Today: there are workouts ended without being concluded. */
export function IncompleteBanner({ items, today, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (items.length === 0) return null;
  const { lead, rest } = bannerParts(items, today);
  return (
    <Pressable
      testID="incomplete-banner"
      accessibilityRole="button"
      accessibilityLabel={lead + rest}
      onPress={onPress}
      style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
    >
      <Icon name="alert" size={18} color={colors.accent} />
      <AppText variant="label" style={styles.text}>
        <Text style={styles.lead}>{lead}</Text>
        {rest}
      </AppText>
      <Icon name="chevron-right" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    banner: {
      // 48 dp as mockup 122 draws it (validation point F).
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginTop: spacing.lg,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.accentDim,
      backgroundColor: colors.surface0,
    },
    pressed: { backgroundColor: colors.surface1 },
    text: { flex: 1 },
    lead: { color: colors.accent, fontFamily: fontFamilies.semiBold },
  });
