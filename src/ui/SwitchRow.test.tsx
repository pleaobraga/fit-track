import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { SwitchRow, SwitchTrack } from './SwitchRow';

const LABEL = 'Variação de ficha';
const CAPTION = 'versões diferentes da mesma ficha';

it('is a switch named by its label, with the caption, reporting the opposite value on press', async () => {
  const onChange = jest.fn();
  await render(<SwitchRow label={LABEL} caption={CAPTION} value={false} onChange={onChange} />);

  const row = screen.getByRole('switch', { name: LABEL });
  expect(row).not.toBeChecked();
  expect(screen.getByText(CAPTION)).toBeOnTheScreen();
  expect(screen.getByText(LABEL)).toHaveStyle({ color: colors.text });
  expect(screen.getByText(CAPTION)).toHaveStyle({ color: colors.textMuted });

  await fireEvent.press(row);
  expect(onChange).toHaveBeenCalledWith(true);
});

it('reports false when it is on', async () => {
  const onChange = jest.fn();
  await render(<SwitchRow label={LABEL} value onChange={onChange} />);

  expect(screen.getByRole('switch', { name: LABEL })).toBeChecked();
  expect(screen.queryByText(CAPTION)).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('switch', { name: LABEL }));
  expect(onChange).toHaveBeenCalledWith(false);
});

it('draws the box of the row', async () => {
  await render(<SwitchRow label={LABEL} value={false} onChange={() => {}} />);
  expect(screen.getByRole('switch', { name: LABEL })).toHaveStyle({
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.surface3,
    backgroundColor: colors.surface1,
  });
});

it('draws the track and the knob of each state', async () => {
  const { rerender } = await render(<SwitchRow label={LABEL} value={false} onChange={() => {}} />);
  expect(screen.getByTestId('switch-track')).toHaveStyle({
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surface3,
  });
  expect(screen.getByTestId('switch-knob')).toHaveStyle({
    width: 20,
    height: 20,
    top: 3,
    left: 3,
    backgroundColor: colors.textMuted,
  });

  await rerender(<SwitchRow label={LABEL} value onChange={() => {}} />);
  expect(screen.getByTestId('switch-track')).toHaveStyle({ backgroundColor: colors.accentFill });
  expect(screen.getByTestId('switch-knob')).toHaveStyle({
    left: 21,
    backgroundColor: colors.onAccent,
  });
});

it('draws the track and the knob alone, in each state', async () => {
  const { rerender } = await render(<SwitchTrack value={false} />);
  expect(screen.getByTestId('switch-track')).toHaveStyle({
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surface3,
  });
  expect(screen.getByTestId('switch-knob')).toHaveStyle({
    left: 3,
    backgroundColor: colors.textMuted,
  });

  await rerender(<SwitchTrack value />);
  expect(screen.getByTestId('switch-track')).toHaveStyle({ backgroundColor: colors.accentFill });
  expect(screen.getByTestId('switch-knob')).toHaveStyle({
    left: 21,
    backgroundColor: colors.onAccent,
  });
});
