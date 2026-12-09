import { fireEvent, screen } from '@testing-library/react-native';
import { useEffect } from 'react';

import type { Db } from '@/db/types';
import { applyParts } from '@/domain/techniques/ops';
import type { Technique } from '@/domain/techniques/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, saveTestRoutine, seededDb, warmupSet } from '@/testing/routineFixtures';

import PlannedSetsScreen from './PlannedSetsScreen';
import { RoutineEditorProvider, useRoutineEditorContext } from './RoutineEditorContext';
import type { RoutineEditor } from './useRoutineEditor';

let mockParams: { id?: string; itemId?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

let editor: RoutineEditor;
function CaptureEditor() {
  const current = useRoutineEditorContext();
  useEffect(() => {
    editor = current;
  });
  return null;
}

function restPause(): Technique {
  const technique = applyParts(null, 'rest_pause', {
    plannedLoadGrams: 20_000,
    plannedReps: 10,
    loadGrams: null,
    reps: null,
  });
  return {
    ...technique,
    parts: {
      ...technique.parts!,
      items: technique.parts!.items.map((part, i) => ({ ...part, plannedReps: [10, 4, 3][i]! })),
    },
  };
}

async function open(db: Db, withTechnique: boolean) {
  const id = saveTestRoutine(db, {
    variations: [
      {
        exercises: [
          exerciseDraft(db, 'Flexão de braço', [
            warmupSet,
            {
              kind: 'work',
              loadGrams: 20_000,
              reps: 17,
              ...(withTechnique ? { technique: restPause() } : {}),
            },
            { kind: 'work', loadGrams: 20_000, reps: 10 },
          ]),
        ],
      },
    ],
  });
  mockParams = { id, itemId: '0' };
  await renderWithProviders(
    <RoutineEditorProvider id={id}>
      <CaptureEditor />
      <PlannedSetsScreen />
    </RoutineEditorProvider>,
    { db },
  );
}

const setsOfDraft = () => editor.draft.variations[editor.selectedVariation]!.exercises[0]!.sets;

describe('PlannedSetsScreen with techniques', () => {
  it('draws a routine with no technique as today, plus a ⌄ on each work badge', async () => {
    await open(seededDb(), false);
    expect(screen.getAllByTestId('marker-chevron', { includeHiddenElements: true })).toHaveLength(
      2,
    );
    expect(screen.queryByTestId('planned-parts')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Técnica do Trabalho 1' })).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Técnica do Aquecimento 1' }),
    ).not.toBeOnTheScreen();
  });

  it('shows a rest-pause set closed as "10+4+3", and its parts in place when opened', async () => {
    await open(seededDb(), true);
    expect(screen.getByLabelText('Repetições do Trabalho 1')).toHaveProp('value', '10+4+3');
    expect(screen.getByLabelText('Repetições do Trabalho 1')).toHaveProp('editable', false);
    expect(screen.getByText('rest-pause · 15 s')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /3 partes/ }));
    expect(screen.getByTestId('planned-part-1')).toBeOnTheScreen();
    expect(screen.getByTestId('planned-part-2')).toBeOnTheScreen();
    expect(screen.queryByTestId('planned-part-0')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Remover a 1ª parte/ })).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições do Trabalho 1')).toHaveProp('value', '10');
  });

  it('keeps the technique when the parts are removed one by one down to one', async () => {
    await open(seededDb(), true);
    await fireEvent.press(screen.getByRole('button', { name: /3 partes/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remover a 3ª parte do Trabalho 1' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remover a 2ª parte do Trabalho 1' }));
    const set = setsOfDraft()[1]!;
    expect(set.technique?.parts?.items).toHaveLength(1);
    expect(set.reps).toBe(10);
  });

  it('gives the row back its first part with "Sem partes"', async () => {
    await open(seededDb(), true);
    await fireEvent.press(screen.getByRole('button', { name: 'Técnica do Trabalho 1' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Sem partes' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pronto' }));
    const set = setsOfDraft()[1]!;
    expect(set.technique).toBeUndefined();
    expect(set).toMatchObject({ loadGrams: 20_000, reps: 10 });
    expect(screen.getByLabelText('Repetições do Trabalho 1')).toHaveProp('value', '10');
  });

  it('turns a drop set on from the badge, and the row carries the summary', async () => {
    await open(seededDb(), false);
    await fireEvent.press(screen.getByRole('button', { name: 'Técnica do Trabalho 2' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Drop set' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pronto' }));
    const set = setsOfDraft()[2]!;
    expect(set.technique?.parts?.kind).toBe('drop_set');
    expect(set).toMatchObject({ loadGrams: 20_000, reps: 10 });
    expect(screen.getByText('drop set · 3 partes')).toBeOnTheScreen();
  });
});
