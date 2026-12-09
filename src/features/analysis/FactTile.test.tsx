import { render, screen } from '@testing-library/react-native';

import { colors, fontFamilies } from '@/theme/tokens';

import { FactTile } from './FactTile';

it('shows the label, the figure and the note', async () => {
  await render(<FactTile label="Treinos" value="4" note="65 séries de trabalho" />);
  expect(screen.getByText('Treinos')).toBeOnTheScreen();
  expect(screen.getByText('4')).toBeOnTheScreen();
  expect(screen.getByText('65 séries de trabalho')).toBeOnTheScreen();
});

it('draws the difference before the note when it went up or down', async () => {
  await render(
    <FactTile
      label="Trabalho"
      value="12.400 kg"
      note="que na semana anterior"
      diff={{ direction: 'up', text: '1.440 kg', spoken: '1.440 kg a mais' }}
    />,
  );
  expect(screen.getByTestId('diff-up')).toBeOnTheScreen();
  expect(screen.getByText('1.440 kg')).toHaveStyle({ color: colors.up });
  expect(screen.getByText('que na semana anterior')).toBeOnTheScreen();
});

it('draws only the note for no change', async () => {
  await render(
    <FactTile
      label="Trabalho"
      value="12.400 kg"
      note="igual à semana anterior"
      diff={{ direction: 'same', text: '', spoken: 'igual' }}
    />,
  );
  expect(screen.getByText('igual à semana anterior')).toBeOnTheScreen();
  expect(screen.queryByText('=')).toBeNull();
  expect(screen.queryByTestId('diff-up')).toBeNull();
  expect(screen.queryByTestId('diff-down')).toBeNull();
});

it('paints the start of the note in its colour, in semibold (mockup 180)', async () => {
  await render(
    <FactTile
      label="Trabalho total"
      value="1.282 kg"
      note="que na A1 anterior"
      noteLead={{ text: '2.438 kg a menos', color: colors.danger }}
    />,
  );
  expect(screen.getByText('2.438 kg a menos')).toHaveStyle({
    color: colors.danger,
    fontFamily: fontFamilies.semiBold,
  });
  expect(screen.getByText('2.438 kg a menos que na A1 anterior')).toBeOnTheScreen();
});

it('keeps the note under the figure, or puts it beside it, aligned right (mockup 179, option 2)', async () => {
  const { rerender } = await render(
    <FactTile label="Duração" value="66 min" note="09:46 – 10:52" />,
  );
  expect(screen.getByTestId('fact-tile')).not.toHaveStyle({ flexDirection: 'row' });

  await rerender(<FactTile label="Duração" value="66 min" note="09:46 – 10:52" noteBeside />);
  expect(screen.getByTestId('fact-tile')).toHaveStyle({ flexDirection: 'row' });
  expect(screen.getByText('09:46 – 10:52')).toHaveStyle({ textAlign: 'right' });
});

it('keeps the number and its unit on one line, shrinking to fit (mockup 221)', async () => {
  await render(<FactTile label="Trabalho da semana" value="3.995.600 kg" note="semana passada" />);
  const value = screen.getByText('3.995.600 kg');
  expect(value).toHaveProp('numberOfLines', 1);
  expect(value).toHaveProp('adjustsFontSizeToFit', true);
});
