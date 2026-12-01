import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { OptionSheet } from './OptionSheet';

// The icons are decoration for screen readers, so the query must look at hidden elements.
const hidden = { includeHiddenElements: true };

describe('OptionSheet', () => {
  it('marks the chosen row and reports a pick of a number', async () => {
    const onSelect = jest.fn();
    await render(
      <OptionSheet
        visible
        title="Descanso"
        options={[
          { value: 60, label: '1 min' },
          { value: 90, label: '1 min 30 s' },
        ]}
        value={90}
        onSelect={onSelect}
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByRole('radio', { name: '1 min 30 s' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '1 min' })).not.toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: '1 min' }));
    expect(onSelect).toHaveBeenCalledWith(60);
  });

  it('lists actions with icons and no checked row when there is no value', async () => {
    const onSelect = jest.fn();
    const onClose = jest.fn();
    await render(
      <OptionSheet
        visible
        title="Remada curvada com barra"
        options={[
          { value: 'swap', label: 'Trocar exercício', icon: 'swap' },
          { value: 'skip', label: 'Pular exercício', icon: 'skip' },
        ]}
        onSelect={onSelect}
        onClose={onClose}
      />,
    );

    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
    expect(screen.queryByRole('radiogroup')).not.toBeOnTheScreen();
    const swap = screen.getByRole('button', { name: 'Trocar exercício' });
    expect(within(swap).getByTestId('option-icon-swap', hidden)).toBeOnTheScreen();
    expect(
      within(screen.getByRole('button', { name: 'Pular exercício' })).getByTestId(
        'option-icon-skip',
        hidden,
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(swap);
    expect(onSelect).toHaveBeenCalledWith('swap');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
