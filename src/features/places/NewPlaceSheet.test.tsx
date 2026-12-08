import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { NewPlaceSheet } from './NewPlaceSheet';

async function renderSheet(
  overrides: Partial<{
    visible: boolean;
    takenNames: readonly string[];
    onSave: (name: string) => void;
    onClose: () => void;
  }> = {},
) {
  const props = {
    visible: true,
    takenNames: [] as readonly string[],
    onSave: jest.fn(),
    onClose: jest.fn(),
    ...overrides,
  };
  return { props, ...(await render(<NewPlaceSheet {...props} />)) };
}

describe('NewPlaceSheet', () => {
  it('writes the title, the line about the defaults and the field', async () => {
    await renderSheet();

    expect(screen.getByText('Novo local')).toBeOnTheScreen();
    expect(
      screen.getByText('Só o nome. As fichas, as cargas e os ajustes começam pelo padrão.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome do local').props.maxLength).toBe(40);
    expect(screen.getByText('Cancelar')).toBeOnTheScreen();
    expect(screen.getByText('Salvar')).toBeOnTheScreen();
  });

  it('keeps "Salvar" off while the name is blank', async () => {
    const { props } = await renderSheet();

    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    // Nothing is said for an empty field.
    expect(screen.queryByText('Informe o nome do local.')).not.toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), '   ');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(props.onSave).not.toHaveBeenCalled();
  });

  it('turns "Salvar" on with a name and reports it', async () => {
    const { props } = await renderSheet({ takenNames: ['Smart Fit Centro'] });

    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Bluefit Savassi');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(props.onSave).toHaveBeenCalledWith('Bluefit Savassi');
  });

  it('says a repeated name on the sheet and keeps "Salvar" off', async () => {
    const { props } = await renderSheet({ takenNames: ['Smart Fit Centro'] });

    await fireEvent.changeText(screen.getByLabelText('Nome do local'), ' smart fit centro');
    expect(screen.getByText('Já existe um local com esse nome.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(props.onSave).not.toHaveBeenCalled();
  });

  it('closes from "Cancelar" and from the backdrop, saving nothing', async () => {
    const { props } = await renderSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
    expect(props.onSave).not.toHaveBeenCalled();
  });

  it('lifts the sheet above the keyboard', async () => {
    const listeners: Record<string, (event: unknown) => void> = {};
    const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      name: string,
      listener: (event: unknown) => void,
    ) => {
      listeners[name] = listener;
      return { remove: jest.fn() };
    }) as unknown as typeof Keyboard.addListener);
    try {
      await renderSheet();
      const sheet = screen.getByTestId('new-place-sheet');
      const paddingBefore = Number(
        [sheet.props.style].flat(Infinity).reduce((all, item) => ({ ...all, ...item }), {})
          .paddingBottom,
      );

      await act(async () => {
        listeners.keyboardDidShow?.({ endCoordinates: { height: 300 } });
      });

      const style = [screen.getByTestId('new-place-sheet').props.style]
        .flat(Infinity)
        .reduce((all, item) => ({ ...all, ...item }), {});
      expect(style.paddingBottom).toBeGreaterThanOrEqual(300);
      expect(style.paddingBottom).toBeGreaterThan(paddingBefore);
    } finally {
      spy.mockRestore();
    }
  });

  it('starts empty each time it opens', async () => {
    const { props, rerender } = await renderSheet();

    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Bluefit Savassi');
    await rerender(<NewPlaceSheet {...props} visible={false} />);
    await rerender(<NewPlaceSheet {...props} visible />);

    expect(screen.getByLabelText('Nome do local').props.value).toBe('');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  it('opens with the title, the message and the name given', async () => {
    const props = { takenNames: [], onSave: jest.fn(), onClose: jest.fn() };
    const view = await render(
      <NewPlaceSheet
        {...props}
        visible
        title="Local"
        message={null}
        initialName="Smart Fit Centro"
      />,
    );
    expect(screen.getByText('Local')).toBeOnTheScreen();
    expect(screen.queryByText('Novo local')).not.toBeOnTheScreen();
    expect(
      screen.queryByText('Só o nome. As fichas, as cargas e os ajustes começam pelo padrão.'),
    ).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Nome do local').props.value).toBe('Smart Fit Centro');
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Outro');
    await view.rerender(
      <NewPlaceSheet {...props} visible={false} title="Local" initialName="Smart Fit Centro" />,
    );
    await view.rerender(
      <NewPlaceSheet {...props} visible title="Local" initialName="Smart Fit Centro" />,
    );
    expect(screen.getByLabelText('Nome do local').props.value).toBe('Smart Fit Centro');
  });

  it('draws "Apagar local" only with onDelete, and reports its press', async () => {
    const onDelete = jest.fn();
    const { props } = await renderSheet();
    expect(screen.queryByRole('button', { name: 'Apagar local' })).not.toBeOnTheScreen();
    await screen.rerender(<NewPlaceSheet {...props} onDelete={onDelete} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar local' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(props.onClose).not.toHaveBeenCalled();
  });
});
