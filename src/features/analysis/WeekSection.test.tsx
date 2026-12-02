import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import type { Db } from '@/db/types';
import { TIMED_SETS_NOTE } from '@/domain/analysis/work';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { resetScreenFocus } from '@/testing/screenFocus';

import { notifyWorkoutsChanged } from '../workout/useWorkout';
import { WeekSection } from './WeekSection';

jest.mock('expo-router', () => ({
  useFocusEffect:
    jest.requireActual<typeof import('@/testing/screenFocus')>('@/testing/screenFocus')
      .useFocusEffect,
}));

beforeEach(() => {
  resetScreenFocus();
  jest.useFakeTimers({
    now: new Date(2026, 11, 2, 12, 0).getTime(),
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'cancelIdleCallback',
      'requestIdleCallback',
      'performance',
    ],
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const onWeekChange = jest.fn<void, [string | null]>();

/** Keeps the week the way the tab will: the section only asks for a change. */
function Harness() {
  const [week, setWeek] = useState<string | null>(null);
  return (
    <WeekSection
      week={week}
      onWeekChange={(next) => {
        onWeekChange(next);
        setWeek(next);
      }}
    />
  );
}

const warmup = { kind: 'warmup', loadGrams: 20_000, reps: 10 } as const;
const work = (kilos: number) => ({ kind: 'work', loadGrams: kilos * 1000, reps: 10 }) as const;
const timed = { kind: 'work', measure: 'time', loadGrams: 0, seconds: 45 } as const;

function routineWithThreeExercises(db: Db): string {
  return saveTestRoutine(db, {
    variations: [
      {
        exercises: [
          exerciseDraft(db, 'Leg press 45°'),
          exerciseDraft(db, 'Supino reto com halteres'),
          exerciseDraft(db, 'Abdominal supra'),
        ],
      },
    ],
  });
}

/**
 * Two workouts this week (Wed 2/12, today) and one the week before:
 *   Tue 24/11: Leg press 2.000 kg, Supino 600 kg                                     (2.600 kg)
 *   Mon 30/11: Leg press 2.200 kg, Supino 550 kg, Abdominal supra 2 sets by time (1 min 30 s)
 *   Tue 1/12:  Leg press 1.200 kg
 * This week: Quadríceps 3.400 kg in 3 sets, Peito 550 kg in 2, Abdômen 2 sets by time; 3.950 kg,
 * 2 workouts, 7 work sets.
 */
function twoWeeks() {
  const db = seededDb();
  const routineId = routineWithThreeExercises(db);
  finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 10, 24, 18, 0),
    done: [
      { exercise: 'Leg press 45°', sets: [warmup, work(100), work(100)] },
      { exercise: 'Supino reto com halteres', sets: [warmup, work(30), work(30)] },
    ],
  });
  finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 10, 30, 18, 0),
    done: [
      { exercise: 'Leg press 45°', sets: [warmup, work(110), work(110)] },
      { exercise: 'Supino reto com halteres', sets: [warmup, work(30), work(25)] },
      {
        exercise: 'Abdominal supra',
        sets: [{ kind: 'warmup', loadGrams: 0, reps: 10 }, timed, timed],
      },
    ],
  });
  finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 11, 1, 18, 0),
    done: [{ exercise: 'Leg press 45°', sets: [warmup, work(120)] }],
  });
  return { db, routineId };
}

const QUADRICEPS = 'Quadríceps, 3.400 kg, 3 séries, 1.400 kg a mais em 7 dias';
const PEITO = 'Peito, 550 kg, 2 séries, 50 kg a menos em 7 dias';

beforeEach(() => onWeekChange.mockClear());

describe('WeekSection', () => {
  it('shows this week with its range, "esta semana" and no arrow to the next week', async () => {
    const { db } = twoWeeks();
    await renderWithProviders(<Harness />, { db });

    expect(screen.getByText('30 nov a 6 dez')).toBeOnTheScreen();
    expect(screen.getByText('esta semana')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Semana anterior' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Próxima semana' })).not.toBeOnTheScreen();
    expect(
      screen.getByLabelText('Semana de 30 de novembro a 6 de dezembro, esta semana'),
    ).toBeOnTheScreen();
  });

  it('shows the work of the week against the week before, and the workouts with their work sets', async () => {
    const { db } = twoWeeks();
    await renderWithProviders(<Harness />, { db });

    expect(screen.getByText('Trabalho da semana')).toBeOnTheScreen();
    expect(screen.getByText('3.950 kg')).toBeOnTheScreen();
    expect(screen.getByText('1.350 kg')).toBeOnTheScreen();
    expect(screen.getAllByTestId('diff-up').length).toBeGreaterThan(0);
    expect(screen.getAllByText('em 7 dias')).toHaveLength(1);
    expect(screen.getByText('Treinos')).toBeOnTheScreen();
    expect(screen.getByText('2')).toBeOnTheScreen();
    expect(screen.getByText('7 séries de trabalho')).toBeOnTheScreen();
  });

  it('lists the groups from the biggest work, each one element with its sets and its arrow', async () => {
    const { db } = twoWeeks();
    await renderWithProviders(<Harness />, { db });

    expect(screen.getByText('Por grupo muscular')).toBeOnTheScreen();
    const rows = screen.getAllByLabelText(/^(Quadríceps|Peito|Abdômen),/);
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([QUADRICEPS, PEITO]);
    const widths = screen
      .getAllByTestId('work-bar')
      .map((bar) => StyleSheet.flatten(bar.props.style).width);
    expect(widths).toHaveLength(2);
    expect(widths[0]).toBe('100%');
    expect(String(widths[1])).toMatch(/^16\.17/);
  });

  it('writes a group with only timed sets in a line under the bars, then the line about timed sets', async () => {
    const { db } = twoWeeks();
    await renderWithProviders(<Harness />, { db });

    expect(screen.getByText('Abdômen: 2 séries por tempo, 1 min 30 s.')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Abdômen: 2 séries por tempo, 1 minuto e 30 segundos'),
    ).toBeOnTheScreen();
    expect(screen.getByText(TIMED_SETS_NOTE)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Abdômen,/)).not.toBeOnTheScreen();
  });

  it('shows a group with only body-weight sets as "0 kg", with no bar, and counts its sets', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, 'Abdominal supra')] }],
    });
    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 11, 1, 18, 0),
      done: [
        {
          exercise: 'Abdominal supra',
          sets: [
            { kind: 'warmup', loadGrams: 0, reps: 10 },
            { kind: 'work', loadGrams: 0, reps: 15 },
            { kind: 'work', loadGrams: 0, reps: 15 },
          ],
        },
      ],
    });
    await renderWithProviders(<Harness />, { db });

    expect(screen.getByText('Por grupo muscular')).toBeOnTheScreen();
    expect(screen.getByLabelText('Abdômen, 0 kg, 2 séries')).toBeOnTheScreen();
    expect(screen.queryByText(/por tempo/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('work-bar')).not.toBeOnTheScreen();
  });

  it('goes to the week before, with "semana passada", no arrows in it and the arrow back', async () => {
    const { db } = twoWeeks();
    await renderWithProviders(<Harness />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Semana anterior' }));
    expect(onWeekChange).toHaveBeenLastCalledWith('2026-11-23');
    expect(screen.getByText('23 a 29 nov')).toBeOnTheScreen();
    expect(screen.getByText('semana passada')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Próxima semana' })).toBeOnTheScreen();
    expect(screen.getByText('2.600 kg')).toBeOnTheScreen();
    expect(screen.getByText('nenhum treino na semana anterior')).toBeOnTheScreen();
    expect(screen.queryByTestId('diff-up')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('diff-down')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Quadríceps, 2.000 kg, 2 séries')).toBeOnTheScreen();
    expect(screen.queryByText(/7 dias/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Próxima semana' }));
    expect(onWeekChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByText('esta semana')).toBeOnTheScreen();
    expect(screen.getByText('30 nov a 6 dez')).toBeOnTheScreen();
  });

  it('compares with the week before only up to the weekday of today, and says so', async () => {
    const { db, routineId } = twoWeeks();
    // Thursday of the week before: past Wednesday, so it is left out of the comparison.
    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 26, 18, 0),
      done: [{ exercise: 'Leg press 45°', sets: [warmup, work(500)] }],
    });
    await renderWithProviders(<Harness />, { db });

    expect(screen.getByText('em 7 dias')).toBeOnTheScreen();
    expect(screen.getByLabelText(QUADRICEPS)).toBeOnTheScreen();
    expect(screen.getByLabelText(QUADRICEPS).props.accessibilityLabel).toMatch(/em 7 dias$/);
    expect(screen.getByText('1.350 kg')).toBeOnTheScreen();
  });

  it('says "nenhum treino 7 dias atrás" when that range has no workout', async () => {
    const db = seededDb();
    const routineId = routineWithThreeExercises(db);
    // Only the Thursday of the week before, which Wednesday leaves out.
    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 26, 18, 0),
      done: [{ exercise: 'Leg press 45°', sets: [warmup, work(100)] }],
    });
    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 11, 1, 18, 0),
      done: [{ exercise: 'Leg press 45°', sets: [warmup, work(120)] }],
    });
    await renderWithProviders(<Harness />, { db });

    expect(screen.getByText('nenhum treino 7 dias atrás')).toBeOnTheScreen();
    expect(screen.queryByTestId('diff-up')).not.toBeOnTheScreen();
  });

  it('speaks a group equal to the same weekday of the week before as "igual a 7 dias atrás"', async () => {
    const db = seededDb();
    const routineId = routineWithThreeExercises(db);
    // Tuesday 24/11 and Tuesday 1/12: the same 1.000 kg of Leg press; the Thursday is left out.
    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 24, 18, 0),
      done: [{ exercise: 'Leg press 45°', sets: [warmup, work(100)] }],
    });
    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 26, 18, 0),
      done: [{ exercise: 'Leg press 45°', sets: [warmup, work(300)] }],
    });
    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 11, 1, 18, 0),
      done: [{ exercise: 'Leg press 45°', sets: [warmup, work(100)] }],
    });
    await renderWithProviders(<Harness />, { db });

    expect(
      screen.getByLabelText('Quadríceps, 1.000 kg, 1 série, igual a 7 dias atrás'),
    ).toBeOnTheScreen();
    expect(screen.getByText('igual a 7 dias atrás')).toBeOnTheScreen();
    expect(screen.queryByText(/semana anterior/)).not.toBeOnTheScreen();
  });

  it('says "Nenhum treino nesta semana." with both numbers at zero', async () => {
    const { db } = twoWeeks();
    await renderWithProviders(<Harness />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Semana anterior' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Semana anterior' }));

    expect(screen.getByText('16 a 22 nov')).toBeOnTheScreen();
    expect(screen.getByText('2026')).toBeOnTheScreen();
    expect(screen.getByText('0 kg')).toBeOnTheScreen();
    expect(screen.getByText('0')).toBeOnTheScreen();
    expect(screen.getByText('0 séries de trabalho')).toBeOnTheScreen();
    expect(screen.getByText('Nenhum treino nesta semana.')).toBeOnTheScreen();
    expect(screen.queryByText('Por grupo muscular')).not.toBeOnTheScreen();
  });

  it('reads again when a workout changes', async () => {
    const { db, routineId } = twoWeeks();
    await renderWithProviders(<Harness />, { db });
    expect(screen.getByText('3.950 kg')).toBeOnTheScreen();

    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 11, 2, 9, 0),
      done: [{ exercise: 'Leg press 45°', sets: [warmup, work(100)] }],
    });
    await act(async () => notifyWorkoutsChanged());

    expect(screen.getByText('4.950 kg')).toBeOnTheScreen();
    expect(screen.getByText('8 séries de trabalho')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
  });

  it('reports a failed read and keeps only the arrows and the week', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(analysisQueries, 'listWorkSetsBetween').mockImplementation(() => {
      throw new Error('disk full');
    });
    const { db } = await renderWithProviders(<Harness />);

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({
      message: 'disk full',
      screen: 'Análises',
      action: 'carregar semana',
    });
    expect(screen.getByText('30 nov a 6 dez')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Semana anterior' })).toBeOnTheScreen();
    expect(screen.queryByText('Trabalho da semana')).not.toBeOnTheScreen();
    expect(screen.queryByText('Nenhum treino nesta semana.')).not.toBeOnTheScreen();
  });
});
