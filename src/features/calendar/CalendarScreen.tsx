import { StyleSheet } from 'react-native';

import { parseIsoDate } from '@/domain/dates';
import {
  formatDayTitle,
  formatMonthTitle,
  formatWeekTitle,
  mondayOf,
} from '@/domain/planning/calendar';
import { spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';

import { CalendarHeader } from './CalendarHeader';
import { DayView } from './DayView';
import { useCalendar, type CalendarView } from './useCalendar';
import { MonthView } from './MonthView';
import { WeekView } from './WeekView';

const VIEW_OPTIONS: { value: CalendarView; label: string }[] = [
  { value: 'day', label: 'Dia' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
];

const ARROW_LABELS: Record<CalendarView, { previous: string; next: string }> = {
  day: { previous: 'Dia anterior', next: 'Próximo dia' },
  week: { previous: 'Semana anterior', next: 'Próxima semana' },
  month: { previous: 'Mês anterior', next: 'Próximo mês' },
};

function titleOf(view: CalendarView, date: string): string {
  if (view === 'day') return formatDayTitle(date);
  if (view === 'week') return formatWeekTitle(mondayOf(date));
  const anchor = parseIsoDate(date);
  return formatMonthTitle(anchor.getFullYear(), anchor.getMonth() + 1);
}

/** The calendar tab: the Dia / Semana / Mês selector, the arrows and the view chosen. */
export default function CalendarScreen() {
  const calendar = useCalendar();
  const { view } = calendar;
  const anchor = parseIsoDate(calendar.date);
  // One day in the day view; none when reading the days failed (reported by the hook).
  const [day] = calendar.days;

  return (
    <Screen inTab scroll>
      <AppText variant="title" style={styles.title}>
        Calendário
      </AppText>
      <Segmented options={VIEW_OPTIONS} value={view} onChange={calendar.setView} />
      <CalendarHeader
        title={titleOf(view, calendar.date)}
        previousLabel={ARROW_LABELS[view].previous}
        nextLabel={ARROW_LABELS[view].next}
        onPrevious={calendar.previous}
        onNext={calendar.next}
      />
      {view === 'day' && day ? <DayView day={day} today={calendar.today} /> : null}
      {view === 'week' ? (
        <WeekView
          days={calendar.days}
          today={calendar.today}
          onPressDay={(date) => calendar.goTo(date, 'day')}
        />
      ) : null}
      {view === 'month' ? (
        <MonthView
          year={anchor.getFullYear()}
          month={anchor.getMonth() + 1}
          days={calendar.days}
          today={calendar.today}
          onPressDay={(date) => calendar.goTo(date, 'day')}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // At the height of the titles of the other tabs (mockup 160, D22).
  title: { paddingTop: spacing.lg, marginBottom: spacing.md },
});
