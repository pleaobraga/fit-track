import { fireEvent, screen, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { measureLines, textLayout } from '@/testing/cutText';
import { layoutEvent } from '@/testing/scrollViewProbe';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { WorkoutCard } from './WorkoutCard';

const LONG = 'Ficha de hipertrofia de membros superiores com ênfase em peito, ombros e tríceps';
const title = { name: LONG, variation: null };

describe('WorkoutCard (mockup 219 · option 1)', () => {
  it('draws "Em andamento" above the name and gives the name three lines', async () => {
    await renderWithProviders(
      <WorkoutCard title={title} detail="26 min" setsProgress="3/12" groups={[]} />,
    );
    const row = screen.getByTestId('workout-status-row');
    expect(within(row).getByText('Em andamento')).toBeOnTheScreen();
    expect(within(row).queryByText(LONG)).toBeNull();
    expect(screen.getByText(LONG)).toHaveProp('numberOfLines', 3);
  });

  describe('"Feito" and "Não concluído" (A3, 08/12/2026: "ao lado se couber")', () => {
    const HIDDEN = { includeHiddenElements: true };
    /** The card's title row: its width, the lines of the name with the whole row, the tag width. */
    async function measure(name: number[], tag = 60) {
      await fireEvent(screen.getByTestId('workout-title'), 'layout', layoutEvent(0, 300));
      await fireEvent(
        screen.getByTestId('workout-title-measure', HIDDEN),
        'textLayout',
        textLayout(...name),
      );
      await fireEvent(
        screen.getByTestId('workout-title-measure-tag', HIDDEN),
        'layout',
        layoutEvent(0, tag),
      );
    }

    it('draws "Feito" beside a name that fits beside it', async () => {
      await renderWithProviders(
        <WorkoutCard
          title={{ name: 'Peito', variation: null }}
          detail="48 min"
          groups={[]}
          onPress={jest.fn()}
        />,
      );
      await measure([90]);
      expect(
        within(screen.getByTestId('workout-title-tag-beside')).getByText('Feito'),
      ).toBeOnTheScreen();
      expect(screen.queryByTestId('workout-status-row')).toBeNull();
    });

    it('draws "Feito" above a name that does not fit beside it', async () => {
      await renderWithProviders(
        <WorkoutCard title={title} detail="48 min" groups={[]} onPress={jest.fn()} />,
      );
      await measure([290, 290, 100]);
      expect(
        within(screen.getByTestId('workout-title-tag-above')).getByText('Feito'),
      ).toBeOnTheScreen();
      expect(screen.getByText(LONG)).toHaveProp('numberOfLines', 3);
    });

    it('draws "Não concluído" beside a name that fits beside it', async () => {
      await renderWithProviders(
        <WorkoutCard
          title={{ name: 'Peito', variation: null }}
          detail="20 min"
          groups={[]}
          notConcluded
          onPress={jest.fn()}
        />,
      );
      await measure([90], 120);
      expect(
        within(screen.getByTestId('workout-title-tag-beside')).getByTestId(
          'workout-status-not-done',
        ),
      ).toBeOnTheScreen();
    });
  });

  it('has no status row without a status', async () => {
    await renderWithProviders(<WorkoutCard title={title} detail="20 min" groups={[]} />);
    expect(screen.queryByTestId('workout-status-row')).toBeNull();
    expect(screen.getByText(LONG)).toHaveProp('numberOfLines', 3);
  });

  describe('the whole name of a cut name (mockup 223)', () => {
    // The live card measures its name alone; a done card measures it with its status tag.
    const show = (ui: ReactElement, lines: number, measure = 'workout-title-measure') =>
      renderWithProviders(ui).then(() => measureLines(measure, lines));

    it('opens on a long press of a card that opens the workout', async () => {
      const onPress = jest.fn();
      await show(
        <WorkoutCard testID="card" title={title} detail="48 min" groups={[]} onPress={onPress} />,
        4,
      );
      await fireEvent(screen.getByTestId('card'), 'longPress');
      expect(screen.getByText('FICHA')).toBeOnTheScreen();
      expect(onPress).not.toHaveBeenCalled();
    });

    it('still opens the workout on a simple tap', async () => {
      const onPress = jest.fn();
      await show(
        <WorkoutCard testID="card" title={title} detail="48 min" groups={[]} onPress={onPress} />,
        4,
      );
      await fireEvent.press(screen.getByTestId('card'));
      expect(onPress).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
    });

    it('opens on a tap of the name of the live card, which opens nothing else', async () => {
      await show(
        <WorkoutCard title={title} detail="26 min" setsProgress="3/12" groups={[]} />,
        4,
        'workout-name-measure',
      );
      await fireEvent.press(screen.getByText(LONG));
      expect(screen.getByText('FICHA')).toBeOnTheScreen();
    });

    it('does nothing when the name is not cut', async () => {
      await show(
        <WorkoutCard testID="card" title={title} detail="48 min" groups={[]} onPress={jest.fn()} />,
        1,
      );
      await fireEvent(screen.getByTestId('card'), 'longPress');
      expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
    });
  });
});
