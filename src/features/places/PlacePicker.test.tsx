import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { createPlace, listPlaces, setWorkoutPlace } from '@/db/repositories/places';
import { seededDb } from '@/testing/routineFixtures';
import type { Db } from '@/db/types';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { expectWarning } from '@/testing/toastAssertions';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { PlacePicker } from './PlacePicker';

/** A place with an ended workout on 30/11, and one never trained. */
function twoPlaces(db: Db) {
  const trained = createPlace(db, 'Smart Fit Centro');
  const fresh = createPlace(db, 'Bluefit Savassi');
  const workoutId = finishTestWorkout(db, {
    start: new Date(2026, 10, 30, 18, 20),
    done: [{ exercise: 'Leg press 45°', sets: [{ kind: 'work', loadGrams: 80000, reps: 10 }] }],
  });
  setWorkoutPlace(db, workoutId, trained.id);
  return { trained, fresh };
}

function setup(db: Db, value: string | null) {
  const onChoose = jest.fn();
  const onClose = jest.fn();
  return {
    onChoose,
    onClose,
    render: () =>
      renderWithProviders(
        <PlacePicker visible value={value} screen="Teste" onChoose={onChoose} onClose={onClose} />,
        { db },
      ),
  };
}

describe('PlacePicker', () => {
  it('lists the places with their last workout, then "Sem local" and "Novo local", the current one checked', async () => {
    const db = seededDb();
    const { trained } = twoPlaces(db);
    await setup(db, trained.id).render();

    expect(screen.getByText('Local do treino')).toBeOnTheScreen();
    expect(screen.getByText('Vem marcado o último local em que você treinou.')).toBeOnTheScreen();
    expect(screen.getByText('último treino: 30/11')).toBeOnTheScreen();
    // The place never trained has no such line: only one is written.
    expect(screen.getAllByText(/^último treino:/)).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Smart Fit Centro' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Bluefit Savassi' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Sem local' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Novo local' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
    // The one trained comes first, then "Sem local" after every place.
    const order = screen
      .getAllByText(/^(Smart Fit Centro|Bluefit Savassi|Sem local)$/)
      .map((node) => String(node.props.children));
    expect(order).toEqual(['Smart Fit Centro', 'Bluefit Savassi', 'Sem local']);
  });

  it('checks "Sem local" when the value is null, and gives null when it is chosen', async () => {
    const db = seededDb();
    twoPlaces(db);
    const { onChoose, render } = setup(db, null);
    await render();

    expect(screen.getByRole('radio', { name: 'Sem local' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Sem local' }));
    expect(onChoose).toHaveBeenCalledWith(null);
  });

  it('gives the place chosen', async () => {
    const db = seededDb();
    const { fresh } = twoPlaces(db);
    const { onChoose, render } = setup(db, null);
    await render();

    await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));
    expect(onChoose).toHaveBeenCalledWith({ id: fresh.id, name: 'Bluefit Savassi' });
  });

  it('closes itself before it reports the choice', async () => {
    const db = seededDb();
    twoPlaces(db);
    const order: string[] = [];
    const onChoose = jest.fn(() => order.push('choose'));
    const onClose = jest.fn(() => order.push('close'));
    await renderWithProviders(
      <PlacePicker visible value={null} screen="Teste" onChoose={onChoose} onClose={onClose} />,
      { db },
    );

    await fireEvent.press(screen.getByRole('radio', { name: 'Smart Fit Centro' }));
    expect(order).toEqual(['close', 'choose']);
  });

  it('creates a place with only its name and gives it chosen', async () => {
    const db = seededDb();
    createPlace(db, 'Smart Fit Centro');
    const { onChoose, onClose, render } = setup(db, null);
    await render();

    await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
    expect(
      screen.getByText('Só o nome. As fichas, as cargas e os ajustes começam pelo padrão.'),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Bluefit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    const created = listPlaces(db).find((place) => place.name === 'Bluefit Savassi');
    expect(created).toBeDefined();
    expect(onChoose).toHaveBeenCalledWith({ id: created?.id, name: 'Bluefit Savassi' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('goes back to the list from "Cancelar" of the new place, creating nothing', async () => {
    const db = seededDb();
    createPlace(db, 'Smart Fit Centro');
    const { onChoose, onClose, render } = setup(db, null);
    await render();

    await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
    expect(screen.getByLabelText('Nome do local')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Bluefit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByLabelText('Nome do local')).not.toBeOnTheScreen());
    expect(screen.getByText('Local do treino')).toBeOnTheScreen();
    expect(listPlaces(db)).toHaveLength(1);
    expect(onChoose).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('warns when the name was taken meanwhile, keeping the sheet open and choosing nothing', async () => {
    const db = seededDb();
    const { onChoose, onClose, render } = setup(db, null);
    await render();

    await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
    // Another screen created it after the list was read.
    createPlace(db, 'Bluefit Savassi');
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Bluefit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expectWarning('Já existe um local com esse nome.');
    expect(screen.getByLabelText('Nome do local')).toBeOnTheScreen();
    expect(onChoose).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(listPlaces(db)).toHaveLength(1);
  });

  it('reads the places again each time it opens', async () => {
    const db = seededDb();
    function Harness() {
      const [visible, setVisible] = useState(false);
      return (
        <>
          <Pressable accessibilityRole="button" onPress={() => setVisible(true)}>
            <Text>abrir</Text>
          </Pressable>
          <PlacePicker
            visible={visible}
            value={null}
            screen="Teste"
            onChoose={jest.fn()}
            onClose={jest.fn()}
          />
        </>
      );
    }
    await renderWithProviders(<Harness />, { db });
    createPlace(db, 'Bluefit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: 'abrir' }));

    expect(screen.getByRole('radio', { name: 'Bluefit Savassi' })).toBeOnTheScreen();
  });
});
