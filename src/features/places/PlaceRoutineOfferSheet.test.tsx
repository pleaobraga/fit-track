import { fireEvent, screen, within } from '@testing-library/react-native';

import type { PlaceRoutineOffer } from '@/db/repositories/placeRoutines';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { PlaceRoutineOfferSheet } from './PlaceRoutineOfferSheet';

const swapAndRemoval: PlaceRoutineOffer = {
  placeName: 'Bluefit Savassi',
  changes: {
    swapped: [{ from: 'Leg press 45°', to: 'Agachamento livre' }],
    removed: ['Rosca direta com barra'],
    added: [],
    reordered: false,
    setsChanged: 0,
  },
};

const everything: PlaceRoutineOffer = {
  placeName: 'Academia Centro',
  changes: {
    swapped: [{ from: 'Puxada alta pela frente', to: 'Puxada na máquina' }],
    removed: ['Remada baixa na polia'],
    added: ['Face pull na polia'],
    reordered: true,
    setsChanged: 0,
  },
};

async function show(
  offer: PlaceRoutineOffer,
  handlers = { onSave: jest.fn(), onClose: jest.fn() },
) {
  await renderWithProviders(<PlaceRoutineOfferSheet visible offer={offer} {...handlers} />);
  return handlers;
}

describe('PlaceRoutineOfferSheet', () => {
  it('says what changed, where it goes, and that nothing else changes', async () => {
    await show(swapAndRemoval);

    expect(screen.getByText('Salvar esta ficha para este local?')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Neste treino você trocou 1 exercício e tirou 1. Salvando, esta ficha passa a ser assim em Bluefit Savassi. A ficha padrão e os outros locais não mudam.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/Ficha A/)).not.toBeOnTheScreen();
    expect(screen.queryByText('Trocado')).not.toBeOnTheScreen();
    expect(screen.queryByText('Tirado')).not.toBeOnTheScreen();
  });

  it('lists swaps, removals, additions and the new order, in that order, each with its icon (mockups 207 and 208)', async () => {
    await show(everything);

    const rows = screen.getAllByTestId(/^offer-row-/);
    expect(rows.map((row) => row.props.testID)).toEqual([
      'offer-row-swap',
      'offer-row-removed',
      'offer-row-added',
      'offer-row-order',
    ]);
    const [swap, removed, added, order] = rows.map((row) => within(row));
    expect(swap?.getByTestId('offer-icon-swap', { includeHiddenElements: true })).toBeTruthy();
    expect(swap?.getByText('Puxada alta pela frente')).toHaveStyle({
      textDecorationLine: 'line-through',
    });
    expect(swap?.getByText('Puxada na máquina')).toBeOnTheScreen();
    expect(removed?.getByTestId('offer-icon-close', { includeHiddenElements: true })).toBeTruthy();
    expect(removed?.getByText('Remada baixa na polia')).toHaveStyle({
      textDecorationLine: 'line-through',
    });
    expect(added?.getByTestId('offer-icon-plus', { includeHiddenElements: true })).toBeTruthy();
    expect(added?.getByText('Face pull na polia')).not.toHaveStyle({
      textDecorationLine: 'line-through',
    });
    expect(order?.getByTestId('offer-icon-grip', { includeHiddenElements: true })).toBeTruthy();
    expect(order?.getByText('Outra ordem dos exercícios')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Trocou Puxada alta pela frente por Puxada na máquina'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Tirou Remada baixa na polia')).toBeTruthy();
    expect(screen.getByLabelText('Acrescentou Face pull na polia')).toBeTruthy();
  });

  it('reports "Agora não", the backdrop and "Salvar"', async () => {
    const handlers = await show(swapAndRemoval);

    await fireEvent.press(screen.getByRole('button', { name: 'Agora não' }));
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
    expect(handlers.onClose).toHaveBeenCalledTimes(2);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(handlers.onSave).toHaveBeenCalledTimes(1);
  });

  it('scrolls the changes inside the sheet and keeps the title and the buttons out of it (mockup 218)', async () => {
    const many: PlaceRoutineOffer = {
      placeName: 'Academia Centro',
      changes: {
        swapped: [],
        removed: ['A', 'B', 'C', 'D'],
        added: ['E', 'F', 'G', 'H', 'I'],
        reordered: false,
        setsChanged: 0,
      },
    };
    await show(many);
    const scroll = screen.getByTestId('offer-sheet-scroll');
    expect(scroll).toHaveProp('showsVerticalScrollIndicator', false);
    expect(within(scroll).getAllByTestId(/^offer-row-/)).toHaveLength(9);
    expect(within(scroll).queryByRole('button', { name: 'Salvar' })).toBeNull();
    expect(within(scroll).queryByRole('button', { name: 'Agora não' })).toBeNull();
    expect(within(scroll).queryByText('Salvar esta ficha para este local?')).toBeNull();
  });

  it('keeps the sheet to 80% of the screen (mockup 218)', async () => {
    await show(everything);
    expect(screen.getByTestId('offer-sheet')).toHaveStyle({ maxHeight: '80%' });
  });
});

describe('PlaceRoutineOfferSheet with groups (mockup 238 · Tela 5)', () => {
  it('draws a joined group after the additions and a separated one struck through, before the order', async () => {
    await show({
      placeName: 'Academia Centro',
      changes: {
        swapped: [],
        removed: [],
        added: ['Face pull na polia'],
        reordered: true,
        setsChanged: 0,
        joined: [{ kind: 'bi_set', names: ['Agachamento livre', 'Cadeira extensora'] }],
        separated: [{ kind: 'superset', names: ['Supino reto', 'Remada curvada'] }],
      },
    });
    const rows = screen.getAllByTestId(/^offer-row-/).map((row) => row.props.testID);
    expect(rows).toEqual([
      'offer-row-added',
      'offer-row-joined',
      'offer-row-separated',
      'offer-row-order',
    ]);
    const joined = within(screen.getByTestId('offer-row-joined'));
    expect(joined.getByText('Bi-set')).toBeOnTheScreen();
    expect(joined.getByText('Agachamento livre + Cadeira extensora')).toBeOnTheScreen();
    expect(joined.getByTestId('offer-icon-link', { includeHiddenElements: true })).toBeTruthy();
    expect(
      within(screen.getByTestId('offer-row-separated')).getByText('Supino reto + Remada curvada'),
    ).toHaveStyle({ textDecorationLine: 'line-through' });
    expect(
      screen.getByText(
        /^Neste treino você acrescentou 1 exercício, juntou 2, separou 2 e mudou a ordem\. /,
      ),
    ).toBeOnTheScreen();
  });
});
