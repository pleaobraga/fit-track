import { fireEvent, screen } from '@testing-library/react-native';

import type { ExerciseSetsOffer } from '@/db/repositories/routineSets';
import type { SetDraft } from '@/domain/routines/types';
import { addPart, applyParts } from '@/domain/techniques/ops';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { colors } from '@/theme/tokens';

import { SaveSetsButton } from './SaveSetsButton';
import { SaveSetsSheet } from './SaveSetsSheet';

const set = (kind: SetDraft['kind'], loadGrams: number | null, reps: number | null): SetDraft => ({
  kind,
  loadGrams,
  reps,
  seconds: null,
});

const setsItem: ExerciseSetsOffer = {
  workoutExerciseId: 'we1',
  exerciseName: 'Agachamento livre',
  canChoosePlace: false,
  offer: {
    kind: 'sets',
    detail: null,
    loadType: 'total',
    planned: [set('warmup', 40_000, 12), set('work', 60_000, 8), set('work', 60_000, 8)],
    next: [
      set('warmup', 110_000, 12),
      set('warmup', 107_400, 12),
      set('work', 47_600, 8),
      set('work', 67_600, 9),
      set('work', 67_600, 8),
      set('work', 67_600, 7),
    ],
  },
};

const loadsItem: ExerciseSetsOffer = {
  workoutExerciseId: 'we2',
  exerciseName: 'Agachamento livre',
  canChoosePlace: false,
  offer: {
    kind: 'loads',
    detail: null,
    loadType: 'total',
    planned: [set('warmup', 40_000, 12), set('work', 60_000, 8), set('work', 60_000, 8)],
    next: [set('warmup', 40_000, 12), set('work', 67_600, 8), set('work', 67_600, 8)],
  },
};

const routine = { name: 'Ficha A', variation: 'Inferiores' };

async function show(
  item: ExerciseSetsOffer,
  placeName: string | null = null,
  handlers = { onSave: jest.fn(), onClose: jest.fn() },
) {
  await renderWithProviders(
    <SaveSetsSheet visible item={item} routine={routine} placeName={placeName} {...handlers} />,
  );
  return handlers;
}

describe('SaveSetsSheet', () => {
  it("asks to update the sets with the routine and today side by side and today's table (mockups 212 and 214)", async () => {
    await show(setsItem);

    expect(screen.getByText('Atualizar as séries da ficha?')).toBeOnTheScreen();
    expect(screen.getByText('Na ficha')).toBeOnTheScreen();
    expect(screen.getByText('Hoje')).toBeOnTheScreen();
    expect(screen.getByLabelText('Na ficha: 1 aquec. + 2 trab.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hoje: 2 aquec. + 4 trab.')).toBeOnTheScreen();
    expect(screen.getByText('Trab. 4')).toBeOnTheScreen();
    expect(screen.getByText('107,4')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Os próximos treinos começam com estas séries, cargas e repetições. Uma série ainda não feita entra com o previsto.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('ONDE SALVAR')).not.toBeOnTheScreen();
  });

  it('asks to update the loads, says the sets are the same and strikes the old loads (mockup 216 · Tela 4)', async () => {
    await show(loadsItem);

    expect(screen.getByText('Atualizar as cargas da ficha?')).toBeOnTheScreen();
    expect(screen.getByLabelText('Séries: 1 aquec. + 2 trab., iguais à ficha')).toBeOnTheScreen();
    expect(screen.getByText('na ficha')).toBeOnTheScreen();
    expect(screen.getByText('hoje')).toBeOnTheScreen();
    expect(screen.getAllByTestId('old-load')).toHaveLength(2);
    expect(
      screen.getByText(
        'Os próximos treinos começam com estas cargas. As repetições previstas continuam as da ficha.',
      ),
    ).toBeOnTheScreen();
  });

  it('saves to the routine with "Salvar" and closes with "Agora não"', async () => {
    const handlers = await show(setsItem);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(handlers.onSave).toHaveBeenCalledWith('routine');
    await fireEvent.press(screen.getByRole('button', { name: 'Agora não' }));
    expect(handlers.onClose).toHaveBeenCalled();
  });

  it('asks where to save at a place, the routine first, and saves at the place when chosen', async () => {
    const handlers = await show({ ...setsItem, canChoosePlace: true }, 'Academia Centro');

    expect(screen.getByText('ONDE SALVAR')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: /Ficha padrão/ })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: /Só em Academia Centro/ }));
    expect(screen.getByRole('radio', { name: /Só em Academia Centro/ })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(handlers.onSave).toHaveBeenCalledWith('place');
  });

  it("saves at the place, with no choice, an exercise only in the place's list", async () => {
    const handlers = await show(setsItem, 'Academia Centro');
    expect(screen.queryByText('ONDE SALVAR')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(handlers.onSave).toHaveBeenCalledWith('place');
  });

  it('shrinks a set name to fit its column instead of cutting it (mockup 221)', async () => {
    await show(setsItem);
    const name = screen.getByText('Aquec. 2');
    expect(name).toHaveProp('numberOfLines', 1);
    expect(name).toHaveProp('adjustsFontSizeToFit', true);
  });
});

describe('SaveSetsSheet and its button with a technique (mockup 238)', () => {
  const part = (kg: number, reps: number) => ({
    plannedLoadGrams: kg * 1000,
    plannedReps: reps,
    loadGrams: null,
    reps: null,
    completedAt: null,
    note: null,
  });
  const restPause = {
    ...set('work', 60_000, 15),
    technique: {
      parts: {
        kind: 'rest_pause' as const,
        pauseSeconds: null,
        items: [part(60, 8), part(60, 4), part(60, 3)],
      },
      extras: [],
      ways: [],
    },
  };
  const item: ExerciseSetsOffer = {
    ...setsItem,
    offer: {
      kind: 'sets',
      detail: 'Trab. 2 com rest-pause',
      loadType: 'total',
      planned: [set('work', 60_000, 8), set('work', 60_000, 8)],
      next: [set('work', 60_000, 8), restPause],
    },
  };

  it('says the change on the button, in the work colour', async () => {
    await renderWithProviders(<SaveSetsButton item={item} saved={null} onPress={jest.fn()} />);
    expect(screen.getByText('Trab. 2 com rest-pause')).toHaveStyle({ color: colors.workSet });
  });

  it('ends "Hoje" with the technique and gives the set one column per part', async () => {
    await show(item);
    expect(screen.getByLabelText('Hoje: 2 trab., rest-pause')).toBeOnTheScreen();
    expect(screen.getByLabelText('Na ficha: 2 trab.')).toBeOnTheScreen();
    expect(screen.getByText('Trab. 2 · rest-pause')).toBeOnTheScreen();
    for (const reps of ['8', '4', '3']) expect(screen.getAllByText(reps).length).toBeGreaterThan(0);
    expect(screen.getAllByText('60')).toHaveLength(4);
  });
});

describe('SaveSetsSheet: the set whose parts changed (mockup 250 · Tela 2)', () => {
  const numbers = { plannedLoadGrams: 20_000, plannedReps: 10, loadGrams: null, reps: null };
  const drop = (count: number) => {
    let technique = applyParts(null, 'drop_set', numbers);
    while ((technique.parts?.items.length ?? 0) < count) technique = addPart(technique);
    return technique;
  };
  const withDrop = (count: number): SetDraft => ({
    ...set('work', 20_000, 10),
    technique: drop(count),
  });
  const dropItem: ExerciseSetsOffer = {
    ...setsItem,
    offer: {
      kind: 'sets',
      detail: 'Trab. 1 · drop set em 3 partes',
      loadType: 'total',
      planned: [set('warmup', 10_000, 15), withDrop(8)],
      next: [set('warmup', 10_000, 15), withDrop(3)],
    },
  };

  it('says the set and its parts on each line when the counts and names read the same', async () => {
    await show(dropItem);
    expect(screen.getByText('Trab. 1 · drop set em 8 partes')).toBeOnTheScreen();
    expect(screen.getByText('Trab. 1 · drop set em 3 partes')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Na ficha: 1 aquec. + 1 trab., Trab. 1 · drop set em 8 partes'),
    ).toBeOnTheScreen();
  });

  it('drops the "·" after the exercise name', async () => {
    await show(dropItem);
    expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
    expect(screen.queryByText('Agachamento livre · ')).not.toBeOnTheScreen();
  });

  it('keeps the names when the lines already differ', async () => {
    await show(setsItem);
    expect(screen.queryByText(/drop set em/)).not.toBeOnTheScreen();
  });
});
