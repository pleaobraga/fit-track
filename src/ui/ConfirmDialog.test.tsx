import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { ConfirmDialog } from './ConfirmDialog';

function setup(visible = true) {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  const element = (
    <ConfirmDialog
      visible={visible}
      title="Sair sem salvar?"
      message="As mudanças serão perdidas."
      confirmLabel="Sair"
      cancelLabel="Continuar editando"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
  return { element, onConfirm, onCancel };
}

it('calls onConfirm and onCancel from the matching buttons', async () => {
  const { element, onConfirm, onCancel } = setup();
  await render(element);
  expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Sair'));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByText('Continuar editando'));
  expect(onCancel).toHaveBeenCalledTimes(1);
});

it('renders nothing when not visible', async () => {
  const { element } = setup(false);
  await render(element);
  expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
});

it('draws the dialog without a message when none is given', async () => {
  await render(
    <ConfirmDialog
      visible
      title="Pular Remada curvada com barra?"
      confirmLabel="Pular"
      cancelLabel="Cancelar"
      onConfirm={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  expect(screen.getByText('Pular Remada curvada com barra?')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Pular' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
  // No empty paragraph is left between the title and the buttons.
  expect(screen.queryByText('')).not.toBeOnTheScreen();
});

it('keeps its buttons above the Android navigation bar', async () => {
  const { element } = setup();
  await render(
    <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 48, left: 0 }}>
      {element}
    </SafeAreaInsetsContext.Provider>,
  );
  const sheet = StyleSheet.flatten(screen.getByTestId('confirm-dialog-sheet').props.style);
  expect(sheet.paddingBottom).toBe(26 + 48);
});

it('keeps its own bottom space when the system reports no bar', async () => {
  const { element } = setup();
  await render(element);
  const sheet = StyleSheet.flatten(screen.getByTestId('confirm-dialog-sheet').props.style);
  expect(sheet.paddingBottom).toBe(26);
});
