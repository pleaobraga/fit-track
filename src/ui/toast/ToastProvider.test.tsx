import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import type { ReactNode } from 'react';
import { StyleSheet, type Insets, type ViewStyle } from 'react-native';

import { formatErrorLog, type ErrorEntry } from '@/errors/errorLog';
import { colors } from '@/theme/tokens';
import { Button } from '@/ui/Button';

import { ToastProvider } from './ToastProvider';
import { useToast } from './useToast';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

const setStringAsync = jest.mocked(Clipboard.setStringAsync);

const entry: ErrorEntry = {
  id: 'e1',
  occurredAt: new Date(2026, 10, 30, 18, 42).getTime(),
  screen: 'Editar ficha',
  action: 'salvar',
  message: 'falhou',
  stack: 'Error: falhou\n    at salvar',
  appVersion: '0.1.0',
};

function Triggers({ onUndo = () => {} }: { onUndo?: () => void }) {
  const toast = useToast();
  return (
    <>
      <Button
        label="mostrar"
        variant="tonal"
        onPress={() => toast.show({ message: 'Ficha C arquivada' })}
      />
      <Button
        label="mostrar outro"
        variant="tonal"
        onPress={() => toast.show({ message: 'Treino encerrado' })}
      />
      <Button
        label="mostrar com ação"
        variant="tonal"
        onPress={() =>
          toast.show({
            message: 'Ficha C arquivada',
            action: { label: 'Desfazer', onPress: onUndo },
          })
        }
      />
      <Button label="mostrar erro" variant="tonal" onPress={() => toast.showError(entry)} />
    </>
  );
}

async function renderToasts(children: ReactNode = <Triggers />) {
  return render(<ToastProvider>{children}</ToastProvider>);
}

/** The height a finger can hit: the button's own height plus its vertical hit slop. */
function touchHeight(button: { props: { style?: unknown; hitSlop?: number | Insets } }): number {
  const style: ViewStyle = StyleSheet.flatten(button.props.style as ViewStyle) ?? {};
  const own = Number(style.height ?? style.minHeight ?? 0);
  const { hitSlop } = button.props;
  const slop =
    typeof hitSlop === 'number' ? 2 * hitSlop : (hitSlop?.top ?? 0) + (hitSlop?.bottom ?? 0);
  return own + slop;
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  setStringAsync.mockReset();
  setStringAsync.mockResolvedValue(true);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('confirmation toast', () => {
  it('gives the action button a touch target at least 44 pt high', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar com ação'));
    expect(touchHeight(screen.getByRole('button', { name: 'Desfazer' }))).toBeGreaterThanOrEqual(
      44,
    );
  });

  it('shows a confirmation toast that goes away by itself', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    expect(screen.getByText('Ficha C arquivada')).toBeOnTheScreen();
    await advance(3900);
    expect(screen.getByText('Ficha C arquivada')).toBeOnTheScreen();
    await advance(100);
    expect(screen.queryByText('Ficha C arquivada')).not.toBeOnTheScreen();
  });

  it('runs the toast action and dismisses the toast', async () => {
    const onUndo = jest.fn();
    await renderToasts(<Triggers onUndo={onUndo} />);
    await fireEvent.press(screen.getByText('mostrar com ação'));
    await fireEvent.press(screen.getByText('Desfazer'));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Ficha C arquivada')).not.toBeOnTheScreen();
    expect(screen.queryByText('Desfazer')).not.toBeOnTheScreen();
  });

  it('replaces the current toast and restarts the countdown', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    await advance(3000);
    await fireEvent.press(screen.getByText('mostrar outro'));
    expect(screen.queryByText('Ficha C arquivada')).not.toBeOnTheScreen();
    expect(screen.getByText('Treino encerrado')).toBeOnTheScreen();
    await advance(3000);
    expect(screen.getByText('Treino encerrado')).toBeOnTheScreen();
    await advance(1000);
    expect(screen.queryByText('Treino encerrado')).not.toBeOnTheScreen();
  });

  it('does not use green on the confirmation icon', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    const icon = screen.getByTestId('toast-icon', { includeHiddenElements: true });
    expect(icon.props.stroke).toBe(colors.text);
    expect(icon.props.stroke).not.toBe(colors.reps);
  });

  it('announces itself politely to screen readers', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    expect(screen.getByTestId('toast').props.accessibilityLiveRegion).toBe('polite');
  });
});

describe('error toast', () => {
  it('gives "Copiar log" a touch target at least 44 pt high', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro'));
    expect(touchHeight(screen.getByRole('button', { name: 'Copiar log' }))).toBeGreaterThanOrEqual(
      44,
    );
  });

  it('shows the error toast until dismissed', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro'));
    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
    await advance(10_000);
    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Fechar'));
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
  });

  it('copies the log to the clipboard', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro'));
    await fireEvent.press(screen.getByText('Copiar log'));
    expect(setStringAsync).toHaveBeenCalledTimes(1);
    expect(setStringAsync).toHaveBeenCalledWith(formatErrorLog([entry]));
  });

  it('keeps the toast and says "Copiado" for 2 seconds after copying', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro'));
    await fireEvent.press(screen.getByText('Copiar log'));
    expect(screen.getByText('Copiado')).toBeOnTheScreen();
    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
    await advance(1900);
    expect(screen.getByText('Copiado')).toBeOnTheScreen();
    await advance(100);
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
    expect(screen.queryByText('Copiado')).not.toBeOnTheScreen();
  });

  it('is replaced by a newer toast', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro'));
    await fireEvent.press(screen.getByText('mostrar'));
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
    expect(screen.getByText('Ficha C arquivada')).toBeOnTheScreen();
  });

  it('announces itself assertively to screen readers', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro'));
    expect(screen.getByTestId('toast').props.accessibilityLiveRegion).toBe('assertive');
  });
});

describe('useToast', () => {
  it('throws a clear error outside a ToastProvider', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(render(<Triggers />)).rejects.toThrow(
      'useToast must be used inside a ToastProvider',
    );
    spy.mockRestore();
  });
});
