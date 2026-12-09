import { fireEvent, screen } from '@testing-library/react-native';

import type { SetsOffer } from '@/domain/routines/saveSets';
import type { SetDraft } from '@/domain/routines/types';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { SetsTable } from './SetsTable';

const part = (reps: number) => ({
  plannedLoadGrams: 40_000,
  plannedReps: reps,
  loadGrams: null,
  reps: null,
  completedAt: null,
  note: null,
});

const drop: SetDraft = {
  kind: 'work',
  loadGrams: 40_000,
  reps: 40,
  seconds: null,
  technique: {
    parts: {
      kind: 'drop_set',
      pauseSeconds: null,
      items: Array.from({ length: 8 }, () => part(5)),
    },
    extras: [
      { kind: 'partials', plannedAmount: 2, amount: null },
      { kind: 'forced', plannedAmount: 2, amount: null },
    ],
    ways: [],
  },
};

const offer: SetsOffer = {
  kind: 'sets',
  detail: null,
  loadType: 'total',
  planned: [],
  next: [{ kind: 'work', loadGrams: 40_000, reps: 10, seconds: null }, drop],
};

describe('SetsTable: the set name follows the scroll (mockup 246 · Tela 2)', () => {
  it('centres the name of a wide set in the stretch in view', async () => {
    await renderWithProviders(<SetsTable offer={offer} />);
    await fireEvent(screen.getByTestId('sets-table-scroll'), 'layout', {
      nativeEvent: { layout: { width: 244, height: 80, x: 0, y: 0 } },
    });
    await fireEvent(screen.getByTestId('sets-table-head-1-text'), 'layout', {
      nativeEvent: { layout: { width: 60, height: 16, x: 0, y: 0 } },
    });
    await fireEvent.scroll(screen.getByTestId('sets-table-scroll'), {
      nativeEvent: { contentOffset: { x: 100, y: 0 } },
    });
    // The set spans 42..462 (10 columns of 42 dp); in view 100..344, centre 222: 222 - 42 - 30.
    expect(screen.getByTestId('sets-table-head-1')).toHaveStyle({ left: 150 });
  });
});
