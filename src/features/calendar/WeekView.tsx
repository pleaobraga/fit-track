import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { CalendarDay, DayEntry, WorkoutEntry } from '@/db/repositories/planning';
import { shortWeekday } from '@/domain/planning/calendar';
import { formatEstimate, formatMinutes } from '@/domain/workouts/estimate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useFullText } from '@/ui/fullText/FullTextProvider';
import { Icon } from '@/ui/Icon';
import { RoutineTitle } from '@/ui/RoutineTitle';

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

function EntryContent({
  entry,
  isToday,
  testID,
  onCutChange,
}: {
  entry: DayEntry;
  isToday: boolean;
  testID: string;
  onCutChange: (cut: boolean) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.entry}>
      <View style={styles.entryText}>
        {/* The variation tag goes below a name that leaves no room for it (mockup 219). */}
        <RoutineTitle
          testID={testID}
          parts={entry.titleParts}
          variant="heading"
          numberOfLines={1}
          tagWraps
          onCutChange={onCutChange}
        />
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
            <Detail>{formatEstimate(entry.estimatedSeconds)}</Detail>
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
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.week}>
      {days.map((day, index) => (
        <WeekDayRow
          key={day.date}
          day={day}
          index={index}
          isToday={day.date === today}
          onPressDay={onPressDay}
        />
      ))}
    </View>
  );
}

/**
 * One day of the week. Held, the first cut name of the day is shown whole (mockup 223); a day
 * rarely has two.
 */
function WeekDayRow({
  day,
  index,
  isToday,
  onPressDay,
}: {
  day: CalendarDay;
  index: number;
  isToday: boolean;
  onPressDay: (date: string) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [cutEntries, setCutEntries] = useState<readonly number[]>([]);
  const showWhole = useFullText();
  const firstCut = day.entries.find((_, entryIndex) => cutEntries.includes(entryIndex));
  const markCut = (entryIndex: number, cut: boolean) =>
    setCutEntries((current) =>
      cut
        ? current.includes(entryIndex)
          ? current
          : [...current, entryIndex]
        : current.filter((item) => item !== entryIndex),
    );
  return (
    <Pressable
      testID={`week-day-${day.date}`}
      accessibilityRole="button"
      onPress={() => onPressDay(day.date)}
      onLongPress={
        firstCut ? () => showWhole({ kind: 'routine', parts: firstCut.titleParts }) : undefined
      }
      style={[styles.row, index > 0 && styles.rowSeparator, isToday && styles.today]}
    >
      <View style={styles.dateWrap}>
        <View style={[styles.dateSquare, isToday && styles.dateSquareToday]}>
          <AppText
            variant="number"
            color={isToday ? colors.accent : colors.text}
            style={styles.dateNumber}
          >
            {dayNumber(day.date)}
          </AppText>
          <AppText
            variant="caption"
            color={isToday ? colors.accent : colors.textMuted}
            style={styles.dateWeekday}
          >
            {shortWeekday(day.date)}
          </AppText>
        </View>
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
              testID={`week-title-${day.date}-${entryIndex}`}
              onCutChange={(cut) => markCut(entryIndex, cut)}
            />
          ))
        )}
      </View>
    </Pressable>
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
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 58,
      paddingHorizontal: 11,
      paddingVertical: 8,
      gap: 10,
      backgroundColor: 'transparent',
    },
    rowSeparator: { borderTopWidth: 1, borderTopColor: colors.line1 },
    today: { backgroundColor: colors.surface1 },
    dateWrap: { justifyContent: 'center' },
    dateSquare: {
      width: 40,
      height: 42,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dateSquareToday: {
      borderColor: colors.accent,
      backgroundColor: colors.accentTile,
    },
    dateNumber: { fontSize: 16, lineHeight: 18 },
    dateWeekday: { fontSize: 9.5, lineHeight: 12, textTransform: 'uppercase' },
    content: { flex: 1, justifyContent: 'center', gap: spacing.xs },
    entry: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: 2,
    },
    entryText: { flex: 1 },
    detail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    // The time text never shrinks; the place takes what is left and is cut with an ellipsis.
    workoutDetail: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    time: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
    place: { flexShrink: 1 },
    rest: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  });
