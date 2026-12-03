import { Pressable, StyleSheet, View } from 'react-native';

import type { HistoryItem } from '@/db/repositories/workoutQueries';
import { shortWeekday } from '@/domain/planning/calendar';
import { formatWork } from '@/domain/analysis/work';
import { formatMinutes } from '@/domain/workouts/estimate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { PlaceLine } from '../places/PlaceLine';

const SECOND_MS = 1000;

type Props = { item: HistoryItem; onPress: () => void };

/** One ended workout (mockup 09, ".hrow"): its day, title, duration, warning and work. */
export function HistoryRow({ item, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      testID={`history-row-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.day}>
        <AppText variant="number" style={styles.dayNumber}>
          {String(Number(item.date.slice(8, 10)))}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={styles.weekday}>
          {shortWeekday(item.date)}
        </AppText>
      </View>
      <View style={styles.main}>
        <AppText variant="body" numberOfLines={2} style={styles.title}>
          {item.title}
        </AppText>
        {item.timesKnown || item.status === 'incomplete' || item.placeName !== null ? (
          <View style={styles.meta}>
            {item.timesKnown ? (
              <View style={styles.metaItem}>
                <Icon name="clock" size={14} color={colors.textMuted} />
                <AppText variant="caption" color={colors.textMuted}>
                  {formatMinutes(item.durationMs / SECOND_MS)}
                </AppText>
              </View>
            ) : null}
            {item.status === 'incomplete' ? (
              <View style={styles.metaItem}>
                <Icon name="alert" size={14} color={colors.accent} />
                <AppText variant="caption" color={colors.accent}>
                  não concluído
                </AppText>
              </View>
            ) : null}
            {item.placeName === null ? null : <PlaceLine name={item.placeName} variant="caption" />}
          </View>
        ) : null}
      </View>
      <View style={styles.work}>
        <AppText variant="number" style={styles.workValue}>
          {formatWork(item.work)}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={styles.workLabel}>
          trabalho
        </AppText>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // "grid-template-columns: 40px 1fr auto; gap: 12px; padding: 9px 0".
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    pressed: { opacity: 0.6 },
    day: { width: 40, alignItems: 'center' },
    dayNumber: { fontSize: 22, lineHeight: 22 },
    weekday: { fontSize: 11, lineHeight: 15 },
    main: { flex: 1 },
    title: { fontFamily: fontFamilies.semiBold },
    meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 2, marginTop: 2 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    work: { alignItems: 'flex-end' },
    workValue: { fontSize: 17, lineHeight: 19 },
    workLabel: { fontSize: 11, lineHeight: 15 },
  });
