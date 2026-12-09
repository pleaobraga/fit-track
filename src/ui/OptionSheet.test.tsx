import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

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
    expect(row).toHaveProp('accessibilityState', { checked: true });
    expect(within(row).getByTestId('option-icon-history', hidden)).toBeOnTheScreen();
    expect(within(row).getByTestId('switch-track')).toHaveStyle({
      backgroundColor: colors.accentFill,
    });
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

  it('writes a subtitle under the title and a line under each option that has one', async () => {
    const onSelect = jest.fn();
    await render(
      <OptionSheet
        visible
        title="Tipo de carga"
        subtitle="Como você anota o peso deste exercício."
        options={[
          { value: 'total', label: 'Peso total', description: 'o número é a soma: conta uma vez' },
          { value: 'per_side', label: 'Cada lado', description: 'um lado: conta em dobro' },
          { value: 'plain', label: 'Sem linha' },
        ]}
        value="per_side"
        onSelect={onSelect}
        onClose={jest.fn()}
      />,
    );

    const subtitle = screen.getByText('Como você anota o peso deste exercício.');
    expect(subtitle).toHaveStyle({ color: colors.textMuted });
    expect(screen.getByText('o número é a soma: conta uma vez')).toHaveStyle({
      color: colors.textMuted,
    });
    expect(screen.getByText('um lado: conta em dobro')).toBeOnTheScreen();
    // The name of a row stays its label; the line goes in the hint.
    const total = screen.getByRole('radio', { name: 'Peso total' });
    expect(total.props.accessibilityHint).toBe('o número é a soma: conta uma vez');
    expect(screen.getByRole('radio', { name: 'Cada lado' })).toBeChecked();
    expect(
      screen.getByRole('radio', { name: 'Sem linha' }).props.accessibilityHint,
    ).toBeUndefined();
    await fireEvent.press(total);
    expect(onSelect).toHaveBeenCalledWith('total');
  });

  it('draws an action row under the options, not a choice, and reports its press without closing', async () => {
    const onSelect = jest.fn();
    const onClose = jest.fn();
    const onPress = jest.fn();
    await render(
      <OptionSheet
        visible
        title="Local do treino"
        options={[
          { value: 'a', label: 'Smart Fit Centro' },
          { value: 'none', label: 'Sem local' },
        ]}
        value="a"
        action={{ label: 'Novo local', icon: 'plus', onPress }}
        onSelect={onSelect}
        onClose={onClose}
      />,
    );

    // Not a radio: the group keeps its two choices, one of them checked.
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    const action = screen.getByRole('button', { name: 'Novo local' });
    expect(within(action).getByText('Novo local')).toHaveStyle({ color: colors.accent });
    expect(within(action).getByTestId('option-icon-plus', hidden)).toBeOnTheScreen();
    await fireEvent.press(action);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('draws an action that can be checked with a chevron, else the check of a chosen value (G2)', async () => {
    const action = { label: 'Outro valor', icon: 'edit', onPress: jest.fn() } as const;
    const sheet = (checked: boolean) => (
      <OptionSheet
        visible
        title="Incremento da carga"
        options={[{ value: 1000, label: '1 kg' }]}
        value={checked ? 1500 : 1000}
        action={{ ...action, checked }}
        onSelect={jest.fn()}
        onClose={jest.fn()}
      />
    );
    const { rerender } = await render(sheet(false));
    let row = screen.getByRole('button', { name: 'Outro valor' });
    expect(row).toHaveProp('accessibilityState', { checked: false });
    expect(within(row).getByTestId('option-action-chevron', hidden)).toBeOnTheScreen();
    expect(within(row).queryByTestId('option-action-check', hidden)).toBeNull();

    await rerender(sheet(true));
    row = screen.getByRole('button', { name: 'Outro valor' });
    expect(row).toHaveProp('accessibilityState', { checked: true });
    expect(within(row).getByTestId('option-action-check', hidden)).toBeOnTheScreen();
    expect(within(row).queryByTestId('option-action-chevron', hidden)).toBeNull();
  });

  it('draws the action row between the last option and the close button', async () => {
    await render(
      <OptionSheet
        visible
        title="Local do treino"
        options={[{ value: 'none', label: 'Sem local' }]}
        value="none"
        action={{ label: 'Novo local', icon: 'plus', onPress: jest.fn() }}
        onSelect={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    const order = screen
      .getAllByText(/^(Sem local|Novo local|Cancelar)$/)
      .map((node) => String(node.props.children));
    expect(order).toEqual(['Sem local', 'Novo local', 'Cancelar']);
  });

  it('keeps the title and the close button out of the scrolling options', async () => {
    const options = Array.from({ length: 10 }, (_, index) => ({
      value: `place-${index}`,
      label: `Local ${index}`,
    }));
    await render(
      <OptionSheet
        visible
        title="Local do treino"
        subtitle="Vem marcado o último local em que você treinou."
        options={options}
        value="place-0"
        action={{ label: 'Novo local', icon: 'plus', onPress: jest.fn() }}
        onSelect={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    const list = screen.getByTestId('option-list');
    // The options and the action scroll; the title, the subtitle and the close button do not.
    expect(within(list).getAllByRole('radio')).toHaveLength(10);
    expect(within(list).getByRole('button', { name: 'Novo local' })).toBeOnTheScreen();
    expect(within(list).queryByText('Local do treino')).not.toBeOnTheScreen();
    expect(
      within(list).queryByText('Vem marcado o último local em que você treinou.'),
    ).not.toBeOnTheScreen();
    expect(within(list).queryByRole('button', { name: 'Cancelar' })).not.toBeOnTheScreen();
    expect(screen.getByText('Local do treino')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
    // At most 60% of the window, and without the scroll bar.
    expect(list).toHaveStyle({ maxHeight: Dimensions.get('window').height * 0.6 });
    expect(list.props.showsVerticalScrollIndicator).toBe(false);
  });

  it('draws an accent option in yellow, the label, the icon and the dark yellow tile', async () => {
    await render(
      <OptionSheet
        visible
        title="Mesa flexora"
        options={[
          { value: 'skip', label: 'Pular exercício', icon: 'skip' },
          { value: 'next', label: 'Próximo exercício', icon: 'chevron-right', accent: true },
        ]}
        onSelect={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByText('Próximo exercício')).toHaveStyle({ color: colors.accent });
    expect(screen.getByText('Pular exercício')).toHaveStyle({ color: colors.text });
    const tile = screen.getByTestId('option-icon-chevron-right', hidden).parent;
    expect(tile).toHaveStyle({ backgroundColor: colors.accentTile });
    expect(screen.getByTestId('option-icon-chevron-right', hidden).props.stroke).toBe(
      colors.accent,
    );
    expect(screen.getByTestId('option-icon-skip', hidden).props.stroke).toBe(colors.textSecondary);
  });

  it('draws a danger option in danger colour, with the danger surface tile', async () => {
    await render(
      <OptionSheet
        visible
        title="Opções"
        options={[
          { value: 'times', label: 'Ajustar horário', icon: 'clock' },
          { value: 'delete', label: 'Excluir treino', icon: 'trash', danger: true },
        ]}
        onSelect={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByText('Excluir treino')).toHaveStyle({ color: colors.danger });
    const tile = screen.getByTestId('option-icon-trash', hidden).parent;
    expect(tile).toHaveStyle({ backgroundColor: colors.dangerSurface });
    expect(screen.getByTestId('option-icon-trash', hidden).props.stroke).toBe(colors.danger);
  });

  it('draws an icon tone on the icon and its tile only, the label as the others', async () => {
    await render(
      <OptionSheet
        visible
        title="Agachamento livre"
        options={[
          { value: 1, label: 'Ajustes do aparelho', icon: 'adjust', iconTone: 'secondary' },
          { value: 2, label: 'Técnica da série', icon: 'flame', iconTone: 'work' },
        ]}
        onSelect={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    const flame = screen.getByTestId('option-icon-flame', hidden);
    expect(flame.props.stroke).toBe(colors.workSet);
    expect(screen.getByTestId('option-icon-adjust', hidden).props.stroke).toBe(colors.warmup);
    expect(screen.getByText('Técnica da série')).toHaveStyle({ color: colors.text });
  });
});
