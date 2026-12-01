import { fireEvent, render, screen } from '@testing-library/react-native';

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
