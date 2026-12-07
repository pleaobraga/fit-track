import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { registerAbsence, undoAbsence } from '@/db/repositories/planning';
import type { StartOption } from '@/db/repositories/workoutQueries';
import { formatLongDate, formatTimeRange, todayIsoDate } from '@/domain/dates';
import { formatMinutes } from '@/domain/workouts/estimate';
import { elapsedNow } from '@/domain/workouts/timing';
import { workoutTitleParts } from '@/domain/workouts/titles';
import { useAttempt } from '@/errors/useAttempt';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';

import { useFootGuard } from '../workout/useFootGuard';
import { notifyWorkoutsChanged } from '../workout/useWorkout';
import { AbsenceCard } from './AbsenceCard';
import { IncompleteBanner } from './IncompleteBanner';
import { PlannedCard } from './PlannedCard';
import { RestCard } from './RestCard';
import { StartRow } from './StartRow';
import { openWorkoutExercise, useToday } from './useToday';
import { WorkoutCard } from './WorkoutCard';

const SECOND_MS = 1000;

function SectionLabel({ children }: { children: string }) {
  const colors = useColors();
  return (
    <AppText variant="label" color={colors.textMuted} style={styles.section}>
      {children}
    </AppText>
  );
}

/** The routine whose planned day is the closest, the first in the list on a tie; none when no routine has one. */
function closestNext(
  options: StartOption[],
  nextDates: Record<string, string>,
): { routineName: string; date: string } | null {
  let closest: { routineName: string; date: string } | null = null;
  for (const option of options) {
    const date = nextDates[option.routineId];
    if (date !== undefined && (closest === null || date < closest.date)) {
      closest = { routineName: option.routineName, date };
    }
  }
  return closest;
}

/**
 * The routines by their next planned day, the closest first (validation point A7). Two routines of
 * the same day keep the order of the routine list, and one with no known day goes last.
 */
function byNextDate(options: StartOption[], nextDates: Record<string, string>): StartOption[] {
  // A `yyyy-mm-dd` date sorts as text; the sort is stable, so ties stay as they came.
  const dateOf = (option: StartOption) => nextDates[option.routineId] ?? '9999-12-31';
  return [...options].sort((one, other) => dateOf(one).localeCompare(dateOf(other)));
}

export default function TodayScreen() {
  const colors = useColors();
  const router = useRouter();
  const db = useDb();
  const toast = useToast();
  const attempt = useAttempt('Treinos');
  const { active, incomplete, doneToday, options, nextDates, ...day } = useToday();
  // A workout of today settles the day: no planned card, absence, rest card or "Não fui hoje".
  const dayOpen = doneToday.length === 0;
  const planned = dayOpen ? day.planned : null;
  const absenceToday = dayOpen ? day.absenceToday : null;
  const now = new Date();
  const [onlyIncomplete] = incomplete;

  // Registering or undoing an absence swaps the card of the day for one of another height, so the
  // rows and the buttons move under the finger: for a moment after it, they take no press (the
  // second tap of a double tap on "Não fui hoje" used to open the routine that slid under it).
  const justChanged = useFootGuard(planned ? 'planned' : absenceToday ? 'absence' : 'open', false, {
    atMount: false,
  });

  // Set from the press until the screen shows the absence, so a double tap writes and says it once.
  const registering = useRef(false);
  useEffect(() => {
    registering.current = false;
  }, [planned, absenceToday]);

  const undoToday = (date: string) => {
    if (!attempt('desfazer falta', () => undoAbsence(db, date))) return;
    notifyWorkoutsChanged();
    toast.show({ message: 'Falta desfeita' });
  };

  const markAbsence = () => {
    if (!planned || registering.current || justChanged()) return;
    registering.current = true;
    const date = todayIsoDate();
    if (!attempt('registrar falta', () => registerAbsence(db, date, planned.routineId, date))) {
      registering.current = false;
      return;
    }
    notifyWorkoutsChanged();
    toast.show({
      message: 'Falta registrada',
      action: { label: 'Desfazer', onPress: () => undoToday(date) },
    });
  };

  const startRoutine = (routineId: string) => {
    if (justChanged()) return;
    router.push({ pathname: '/workout/review', params: { routineId } });
  };

  const rows = (list: StartOption[]) =>
    list.map((option) => (
      <StartRow
        key={option.routineId}
        option={option}
        nextDate={nextDates[option.routineId]}
        // Only one workout a day: once today has one, the rows only show what comes next.
        onStart={dayOpen ? () => startRoutine(option.routineId) : undefined}
      />
    ));
  const others = byNextDate(
    planned ? options.filter((item) => item.routineId !== planned.routineId) : options,
    nextDates,
  );

  const openIncomplete = () =>
    router.push(
      incomplete.length === 1 && onlyIncomplete
        ? `/workout/${onlyIncomplete.id}`
        : '/workouts/incomplete',
    );

  return (
    <Screen inTab scroll>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="title" numberOfLines={1}>
            Treinos
          </AppText>
        </View>
      </View>

      <IncompleteBanner items={incomplete} today={now} onPress={openIncomplete} />

      {active ? (
        <>
          <SectionLabel>{formatLongDate(now)}</SectionLabel>
          <WorkoutCard
            testID={`workout-card-${active.id}`}
            title={workoutTitleParts(active)}
            detail={formatMinutes(elapsedNow(active, now.getTime()) / SECOND_MS)}
            setsProgress={`${active.exercises.reduce(
              (sum, ex) => sum + ex.sets.filter((s) => s.completedAt !== null).length,
              0,
            )} / ${active.exercises.reduce((sum, ex) => sum + ex.sets.length, 0)}`}
            place={active.placeName}
            groups={[...new Set(active.exercises.map((item) => item.groupName))]}
          >
            <Button
              label="Continuar treino"
              icon="play"
              variant="primary"
              onPress={() => openWorkoutExercise(router, active)}
            />
          </WorkoutCard>
        </>
      ) : (
        <>
          <SectionLabel>{formatLongDate(now)}</SectionLabel>
          {doneToday.length > 0
            ? doneToday.map((item) => (
                <WorkoutCard
                  key={item.id}
                  testID={`workout-card-${item.id}`}
                  title={item.titleParts}
                  detail={formatMinutes(item.durationMs / SECOND_MS)}
                  detailSecondary={formatTimeRange(item.startedAt, item.endedAt)}
                  place={item.placeName}
                  groups={item.groups}
                  notConcluded={item.status === 'incomplete'}
                  onPress={() => router.push(`/workout/${item.id}`)}
                />
              ))
            : null}

          {planned ? (
            <PlannedCard
              entry={planned}
              headerLabel="Programada para hoje"
              onStart={() => startRoutine(planned.routineId)}
              onAbsence={markAbsence}
            />
          ) : null}
          {!planned && absenceToday ? (
            <AbsenceCard
              entry={absenceToday}
              onUndo={() => {
                if (!justChanged()) undoToday(todayIsoDate());
              }}
            />
          ) : null}
          {dayOpen && !planned && !absenceToday && options.length > 0 ? (
            <RestCard next={closestNext(options, nextDates)} />
          ) : null}

          {others.length > 0 ? (
            <>
              <SectionLabel>{planned ? 'Outras fichas' : 'Fichas'}</SectionLabel>
              {rows(others)}
            </>
          ) : null}
          {options.length === 0 ? (
            <View style={styles.empty}>
              <AppText variant="body" color={colors.textMuted} style={styles.emptyText}>
                Você ainda não tem fichas.
              </AppText>
              <Button
                label="Criar ficha"
                variant="outline"
                onPress={() => router.push('/routines/new')}
              />
            </View>
          ) : null}
        </>
      )}
      <View style={styles.end} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.lg,
  },
  headerText: { flex: 1 },
  section: { marginTop: spacing.xl },
  empty: { paddingVertical: spacing.xxl, gap: spacing.lg },
  emptyText: { textAlign: 'center' },
  end: { height: spacing.xl },
});
