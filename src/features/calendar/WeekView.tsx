import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { CalendarDay, DayEntry, WorkoutEntry } from '@/db/repositories/planning';
import { shortWeekday } from '@/domain/planning/calendar';
import { formatMinutes } from '@/domain/workouts/estimate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { PlaceLine } from '../places/PlaceLine';
import { DayMark } from './DayMark';

type Props = {
  days: CalendarDay[];
  today: string;
  onPressDay: (date: string) => void;
};

const SECOND_MS = 1000;

function dayNumber(iso: string): string {
  return String(Number(iso.slice(8, 10)));
}

function Detail({ children, color }: { children: string; color?: string }) {
  const colors = useColors();
  return (
    <AppText variant="caption" color={color ?? colors.textMuted}>
      {children}
    </AppText>
  );
}

/** The detail line of a workout: its time text, then (when it has one) the place, on the same line. */
function WorkoutDetail({ entry }: { entry: WorkoutEntry }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const minutes = entry.timesKnown ? formatMinutes(entry.durationMs / SECOND_MS) : null;
  let time: ReactNode = null;
  if (entry.status === 'incomplete') {
    time = (
      <>
        <Icon name="alert" size={13} color={colors.accent} />
        <Detail color={colors.accent}>
          {minutes === null ? 'não concluído' : `não concluído, ${minutes}`}
        </Detail>
      </>
    );
  } else if (entry.status === 'in_progress') {
    time = <Detail>em andamento</Detail>;
  } else if (minutes !== null) {
    time = (
      <>
        <Icon name="clock" size={13} color={colors.textMuted} />
        <Detail>{minutes}</Detail>
      </>
    );
  }
  if (time === null && entry.placeName === null) return null;
  return (
    <View testID={`week-detail-${entry.workoutId}`} style={styles.workoutDetail}>
      {time === null ? null : <View style={styles.time}>{time}</View>}
      {entry.placeName === null ? null : (
        <View style={styles.place}>
          <PlaceLine name={entry.placeName} variant="caption" color={colors.textMuted} />
        </View>
      )}
    </View>
  );
}

function EntryContent({ entry, isToday }: { entry: DayEntry; isToday: boolean }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.entry}>
      <View style={styles.entryText}>
        <AppText variant="heading" numberOfLines={1}>
          {entry.title}
        </AppText>
        {entry.kind === 'workout' ? <WorkoutDetail entry={entry} /> : null}
        {entry.kind === 'absence' ? (
          <View style={styles.detail}>
            <Detail color={colors.danger}>não fui</Detail>
          </View>
        ) : null}
        {entry.kind === 'planned' ? (
          <View style={styles.detail}>
            {isToday ? <Detail>hoje</Detail> : null}
            <Icon name="clock" size={13} color={colors.textMuted} />
            <Detail>{`cerca de ${formatMinutes(entry.estimatedSeconds)}`}</Detail>
          </View>
        ) : null}
      </View>
      <DayMark entry={entry} size="row" />
    </View>
  );
}

function Rest() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.rest}>
      <View testID="rest-icon">
        <Icon name="rest" size={14} color={colors.textFaint} />
      </View>
      <AppText variant="label" color={colors.textFaint}>
        descanso
      </AppText>
    </View>
  );
}

/**
 * The week, one row per day from Monday to Sunday: the number and weekday on the left and, for
 * each workout of the day, its title, a detail line and its mark; or the rest. Today is highlighted.
 */
export function WeekView({ days, today, onPressDay }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.week}>
      {days.map((day, index) => {
        const isToday = day.date === today;
        return (
          <Pressable
            key={day.date}
            testID={`week-day-${day.date}`}
            accessibilityRole="button"
            onPress={() => onPressDay(day.date)}
            style={[styles.row, index > 0 && styles.rowSeparator, isToday && styles.today]}
          >
            <View style={styles.date}>
              <AppText variant="number" color={isToday ? colors.accent : colors.text}>
                {dayNumber(day.date)}
              </AppText>
              <AppText variant="caption" color={isToday ? colors.accent : colors.textMuted}>
                {shortWeekday(day.date)}
              </AppText>
            </View>
            <View style={styles.content}>
              {day.entries.length === 0 ? (
                <Rest />
              ) : (
                day.entries.map((entry, entryIndex) => (
                  <EntryContent
                    key={entry.kind === 'workout' ? entry.workoutId : `${entry.kind}-${entryIndex}`}
                    entry={entry}
                    isToday={isToday}
                  />
                ))
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    week: {
      marginTop: spacing.md,
      borderWidth: 1,
      borderColor: colors.line2,
      borderRadius: radius.xl,
      overflow: 'hidden',
    },
    row: { flexDirection: 'row', minHeight: 56, backgroundColor: 'transparent' },
    rowSeparator: { borderTopWidth: 1, borderTopColor: colors.line1 },
    today: { backgroundColor: colors.surface1 },
    date: {
      width: 52,
      alignItems: 'center',
      justifyContent: 'center',
      borderRightWidth: 1,
      borderRightColor: colors.line1,
    },
    content: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.md, gap: spacing.sm },
    entry: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.sm,
    },
    entryText: { flex: 1 },
    detail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    // The time text never shrinks; the place takes what is left and is cut with an ellipsis.
    workoutDetail: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    time: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
    place: { flexShrink: 1 },
    rest: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  });
