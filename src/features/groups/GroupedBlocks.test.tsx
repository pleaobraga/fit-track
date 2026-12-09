import { screen, within } from '@testing-library/react-native';
import { Text } from 'react-native';

import type { WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { GroupedBlocks } from './GroupedBlocks';

function exercise(id: string, done: number, group: WorkoutExercise['group']): WorkoutExercise {
  const sets = Array.from(
    { length: 4 },
    (_, i) => ({ id: `${id}-${i}`, kind: 'work', completedAt: i < done ? 1 : null }) as WorkoutSet,
  );
  return {
    id,
    exerciseId: id,
    exerciseName: id,
    groupName: 'Quadríceps',
    originalExerciseName: null,
    defaultMeasure: 'reps',
    defaultLoadType: 'total',
    skipped: false,
    sets,
    group,
  };
}

const bi = { key: 1, kind: 'bi_set' as const };
const entries = [
  exercise('Agachamento livre', 1, bi),
  exercise('Cadeira extensora', 1, bi),
  exercise('Leg press 45°', 0, null),
].map((item, position) => ({ exercise: item, position }));

const render = (live: boolean) =>
  renderWithProviders(
    <GroupedBlocks
      live={live}
      entries={entries}
      render={({ exercise: item }, inner) => (
        <Text key={item.id}>{`${item.exerciseName}${inner ? ' (dentro)' : ''}`}</Text>
      )}
    />,
  );

describe('GroupedBlocks (mockup 233 · Tela 5)', () => {
  it('frames the group with its round in Resumo, the others alone', async () => {
    await render(true);
    const frame = screen.getByTestId('group-frame');
    expect(within(frame).getByText('Bi-set')).toBeOnTheScreen();
    expect(within(frame).getByText('volta 2 de 4')).toBeOnTheScreen();
    expect(within(frame).getByText('Agachamento livre (dentro)')).toBeOnTheScreen();
    expect(within(frame).getByText('Cadeira extensora (dentro)')).toBeOnTheScreen();
    expect(within(frame).queryByLabelText('Arrastar o Bi-set')).not.toBeOnTheScreen();
    expect(screen.getByText('Leg press 45°')).toBeOnTheScreen();
  });

  it('says the count in Treino encerrado', async () => {
    await render(false);
    expect(screen.getByText('2 exercícios')).toBeOnTheScreen();
  });
});
