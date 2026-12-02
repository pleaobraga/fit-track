import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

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

  it('draws a switch row with its state and reports its press, with no row checked', async () => {
    const onSelect = jest.fn();
    const options = [
      { value: 'compare', label: 'Comparar com a última vez', icon: 'history', switchValue: true },
      { value: 'swap', label: 'Trocar exercício', icon: 'swap' },
    ] as const;
    const { rerender } = await render(
      <OptionSheet
        visible
        title="Remada"
        options={[...options]}
        onSelect={onSelect}
        onClose={jest.fn()}
      />,
    );

    const row = screen.getByRole('switch', { name: 'Comparar com a última vez' });
    expect(row).toBeChecked();
    expect(within(row).getByTestId('option-icon-history', hidden)).toBeOnTheScreen();
    expect(within(row).getByTestId('switch-track')).toHaveStyle({ backgroundColor: colors.accent });
    // The other rows stay plain actions, and nothing is a radio.
    expect(screen.getByRole('button', { name: 'Trocar exercício' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();

    await fireEvent.press(row);
    expect(onSelect).toHaveBeenCalledWith('compare');

    await rerender(
      <OptionSheet
        visible
        title="Remada"
        options={options.map((option) =>
          option.value === 'compare' ? { ...option, switchValue: false } : option,
        )}
        onSelect={onSelect}
        onClose={jest.fn()}
      />,
    );
    expect(screen.getByRole('switch', { name: 'Comparar com a última vez' })).not.toBeChecked();
    expect(screen.getByTestId('switch-track')).toHaveStyle({ backgroundColor: colors.surface3 });
  });

  it('writes the button under the list as given, "Cancelar" by default', async () => {
    const onClose = jest.fn();
    const { rerender } = await render(
      <OptionSheet
        visible
        title="Remada"
        options={[{ value: 'swap', label: 'Trocar exercício' }]}
        onSelect={jest.fn()}
        onClose={onClose}
      />,
    );
    expect(screen.getByText('Cancelar')).toBeOnTheScreen();

    await rerender(
      <OptionSheet
        visible
        title="Remada"
        options={[{ value: 'swap', label: 'Trocar exercício' }]}
        closeLabel="Fechar"
        onSelect={jest.fn()}
        onClose={onClose}
      />,
    );
    expect(screen.queryByText('Cancelar')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Fechar'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
