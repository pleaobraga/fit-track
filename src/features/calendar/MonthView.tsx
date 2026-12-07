import { Pressable, StyleSheet, View } from 'react-native';

import type { CalendarDay, DayEntry } from '@/db/repositories/planning';
import { monthGrid, shortWeekday } from '@/domain/planning/calendar';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { DayMark } from './DayMark';

type Props = {
  /** The month shown; `month` is 1-12. */
  year: number;
  month: number;
  /** The days of the full weeks of the month, as `useCalendar` gives them. */
  days: CalendarDay[];
  today: string;
  onPressDay: (date: string) => void;
};

/** A cell shows at most this many marks: the day has at most two workouts. */
const MAX_MARKS = 2;
const DIMMED_OPACITY = 0.4;

// The legend draws only the marks, which read the kind, the status and the letter.
const NO_TITLE = { name: '', variation: null };

const WORKOUT_SAMPLE = {
  kind: 'workout',
  workoutId: '',
  title: '',
  titleParts: NO_TITLE,
  letter: 'A',
  timesKnown: false,
  startedAt: 0,
  endedAt: null,
  durationMs: 0,
  estimatedSeconds: 0,
  placeName: null,
} as const;

const LEGEND: { label: string; entry: DayEntry }[] = [
  { label: 'feito', entry: { ...WORKOUT_SAMPLE, status: 'completed' } },
  {
    label: 'planejado',
    entry: {
      kind: 'planned',
      routineId: '',
      variationIndex: 0,
      title: '',
      titleParts: NO_TITLE,
      letter: 'A',
      groups: [],
      exerciseCount: 0,
      estimatedSeconds: 0,
    },
  },
  { label: 'não concluído', entry: { ...WORKOUT_SAMPLE, letter: 'B', status: 'incomplete' } },
  {
    label: 'não fui',
    entry: { kind: 'absence', routineId: '', title: '', titleParts: NO_TITLE, letter: 'C' },
  },
];

function dayNumber(iso: string): string {
  return String(Number(iso.slice(8, 10)));
}

function Legend() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="month-legend" style={styles.legend}>
      {LEGEND.map(({ label, entry }) => (
        <View key={label} style={styles.legendItem}>
          <DayMark entry={entry} size="row" />
          <AppText variant="caption" color={colors.textMuted}>
            {label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/**
 * The month in full weeks, Monday to Sunday, bordered outside and divided inside: each cell has
 * the number of the day and the mark of its workouts (two side by side when there are two). The
 * days of the neighbouring months are dimmed, with their marks; today is highlighted. A legend of
 * the four marks sits below.
 */
export function MonthView({ year, month, days, today, onPressDay }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const weeks = monthGrid(year, month);
  const byDate = new Map(days.map((day) => [day.date, day.entries]));
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;

  return (
    <View>
      <View style={styles.grid}>
        <View style={[styles.week, styles.headerStrip]}>
          {(weeks[0] ?? []).map((date) => (
            <View key={date} style={[styles.cell, styles.headerCell]}>
              <AppText variant="caption" color={colors.textMuted} style={styles.headerLabel}>
                {shortWeekday(date)}
              </AppText>
            </View>
          ))}
        </View>
        {weeks.map((week) => (
          <View key={week[0]} style={[styles.week, styles.weekSeparator]}>
            {week.map((date, index) => {
              const isToday = date === today;
              const inMonth = date.startsWith(monthPrefix);
              const entries = (byDate.get(date) ?? []).slice(0, MAX_MARKS);
              return (
                <Pressable
                  key={date}
                  testID={`month-day-${date}`}
                  accessibilityRole="button"
                  onPress={() => onPressDay(date)}
                  style={[
                    styles.cell,
                    styles.dayCell,
                    index > 0 && styles.cellSeparator,
                    isToday && styles.today,
                  ]}
                >
                  <View
                    testID="month-day-content"
                    style={[styles.content, !inMonth && styles.dimmed]}
                  >
                    <AppText variant="label" color={isToday ? colors.accent : colors.textSecondary}>
                      {dayNumber(date)}
                    </AppText>
                    <View testID="month-day-marks" style={styles.marks}>
                      {entries.map((entry, entryIndex) => (
                        <DayMark
                          key={
                            entry.kind === 'workout'
                              ? entry.workoutId
                              : `${entry.kind}-${entryIndex}`
                          }
                          entry={entry}
                          size="cell"
                        />
                      ))}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Legend />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    grid: {
      marginTop: spacing.md,
      borderWidth: 1,
      borderColor: colors.line2,
      borderRadius: radius.xl,
      overflow: 'hidden',
    },
    week: { flexDirection: 'row' },
    headerStrip: { backgroundColor: colors.surface1 },
    weekSeparator: { borderTopWidth: 1, borderTopColor: colors.line1 },
    cell: { flex: 1 },
    headerCell: { alignItems: 'center', paddingVertical: spacing.sm },
    headerLabel: {
      fontFamily: fontFamilies.semiBold,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    dayCell: { minHeight: 58, alignItems: 'center', paddingTop: spacing.sm },
    cellSeparator: { borderLeftWidth: 1, borderLeftColor: colors.line1 },
    today: { backgroundColor: colors.surface1 },
    content: { alignItems: 'center', gap: 4 },
    dimmed: { opacity: DIMMED_OPACITY },
    marks: { flexDirection: 'row', gap: 2, minHeight: 20 },
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: spacing.sm,
      marginTop: spacing.md,
    },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, width: '50%' },
  });
