import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { ViewSwitch } from './ViewSwitch';

it('switches between charts and numbers, with the selected one marked', async () => {
  const onChange = jest.fn();
  await render(<ViewSwitch value="charts" onChange={onChange} />);
  expect(screen.getByRole('radio', { name: 'Gráficos' }).parent).toHaveProp(
    'accessibilityRole',
    'radiogroup',
  );
  expect(screen.getByRole('radio', { name: 'Gráficos' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'Números' })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: 'Gráficos' })).toHaveStyle({
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.surface3,
  });

  await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));
  expect(onChange).toHaveBeenCalledWith('numbers');
});

it('marks numbers when it is the selected view', async () => {
  await render(<ViewSwitch value="numbers" onChange={() => {}} />);
  expect(screen.getByRole('radio', { name: 'Números' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'Gráficos' })).not.toBeChecked();
});

it('reaches 48 dp of touch height on each cell', async () => {
  await render(<ViewSwitch value="charts" onChange={() => {}} />);
  for (const name of ['Gráficos', 'Números']) {
    const slop = screen.getByRole('radio', { name }).props.hitSlop as {
      top: number;
      bottom: number;
    };
    expect(38 + slop.top + slop.bottom).toBe(48);
  }
});
