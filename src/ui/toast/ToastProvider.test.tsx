import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { useState, type ReactNode } from 'react';
import { Modal, StyleSheet, Text, type Insets, type ViewStyle } from 'react-native';
import { GestureHandlerRootView, State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { formatErrorLog, type ErrorEntry } from '@/errors/errorLog';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { TAB_BAR_HEIGHT } from '@/ui/layout';

import { ToastLayer, ToastProvider } from './ToastProvider';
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
      <Button
        label="mostrar aviso"
        variant="tonal"
        onPress={() => toast.warn({ message: 'Nada mudou' })}
      />
      <Button label="mostrar erro" variant="tonal" onPress={() => toast.showError(entry)} />
      <Button
        label="mostrar erro com frase"
        variant="tonal"
        onPress={() => toast.showError(entry, 'Não deu para atualizar.')}
      />
    </>
  );
}

async function renderToasts(children: ReactNode = <Triggers />) {
  return render(
    <GestureHandlerRootView>
      <ToastProvider>{children}</ToastProvider>
    </GestureHandlerRootView>,
  );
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

function toastStyle(): ViewStyle {
  return StyleSheet.flatten(screen.getByTestId('toast').props.style as ViewStyle) ?? {};
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

/** Drags the toast the way a finger would and lets go. */
async function swipe(translationX: number, velocityX = 0) {
  await act(async () => {
    fireGestureHandler(getByGestureTestId('toast-swipe'), [
      { state: State.BEGAN },
      { state: State.ACTIVE, translationX: translationX / 3 },
      { state: State.END, translationX, velocityX },
    ]);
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

  it('draws the confirmation icon in the text colour', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    const icon = screen.getByTestId('toast-icon', { includeHiddenElements: true });
    expect(icon.props.stroke).toBe(colors.text);
  });

  it('announces itself politely to screen readers', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    expect(screen.getByTestId('toast').props.accessibilityLiveRegion).toBe('polite');
  });
});

describe('warning toast', () => {
  it('shows the info icon and no button, and is gone after 6 seconds and not before', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar aviso'));
    expect(screen.getByText('Nada mudou')).toBeOnTheScreen();
    const icon = screen.getByTestId('toast-icon', { includeHiddenElements: true });
    expect(icon.props.className).toBe('lucide lucide-info');
    expect(icon.props.stroke).toBe(colors.info);
    const style = toastStyle();
    expect(style.backgroundColor).toBe(colors.infoSurface);
    expect(style.borderWidth).toBe(1);
    expect(style.borderColor).toBe(colors.infoLine);
    expect(within(screen.getByTestId('toast')).queryByRole('button')).not.toBeOnTheScreen();
    await advance(5900);
    expect(screen.getByText('Nada mudou')).toBeOnTheScreen();
    await advance(100);
    expect(screen.queryByText('Nada mudou')).not.toBeOnTheScreen();
  });

  it('announces itself politely to screen readers', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar aviso'));
    expect(screen.getByTestId('toast').props.accessibilityLiveRegion).toBe('polite');
  });

  it('is replaced by a new toast, which cancels its timer', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar aviso'));
    await advance(5000);
    await fireEvent.press(screen.getByText('mostrar'));
    expect(screen.queryByText('Nada mudou')).not.toBeOnTheScreen();
    // The aviso's timer would have fired at 6 s and taken the new toast with it only if it survived.
    await advance(1500);
    expect(screen.getByText('Ficha C arquivada')).toBeOnTheScreen();
    await advance(2500);
    expect(screen.queryByText('Ficha C arquivada')).not.toBeOnTheScreen();
  });

  it('replaces a confirmation and cancels its timer too', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    await advance(3000);
    await fireEvent.press(screen.getByText('mostrar aviso'));
    expect(screen.queryByText('Ficha C arquivada')).not.toBeOnTheScreen();
    await advance(3000);
    expect(screen.getByText('Nada mudou')).toBeOnTheScreen();
  });
});

describe('swiping a toast', () => {
  const cases = [
    ['confirmation', 'mostrar', 'Ficha C arquivada'],
    ['warning', 'mostrar aviso', 'Nada mudou'],
    ['error', 'mostrar erro', 'Aconteceu um erro'],
  ] as const;

  it.each(cases)('dismisses the %s toast swiped to the left', async (_kind, trigger, text) => {
    await renderToasts();
    await fireEvent.press(screen.getByText(trigger));
    await swipe(-140);
    await advance(200);
    expect(screen.queryByText(text)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
  });

  it.each(cases)('dismisses the %s toast swiped to the right', async (_kind, trigger, text) => {
    await renderToasts();
    await fireEvent.press(screen.getByText(trigger));
    await swipe(140);
    await advance(200);
    expect(screen.queryByText(text)).not.toBeOnTheScreen();
  });

  it('dismisses a short but fast flick', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    await swipe(-30, -900);
    await advance(200);
    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
  });

  it('slides the toast out before removing it', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    await swipe(140);
    expect(screen.getByTestId('toast')).toBeOnTheScreen();
    await advance(200);
    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
  });

  it('springs a short drag back and keeps the toast', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    await swipe(-60, -300);
    await advance(2000);
    expect(screen.getByText('Ficha C arquivada')).toBeOnTheScreen();
  });

  it('still goes away by itself after a drag that was let go short of the threshold', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar'));
    await swipe(-60);
    await advance(4000);
    expect(screen.queryByText('Ficha C arquivada')).not.toBeOnTheScreen();
  });

  it('dismisses from the "Fechar" accessibility action', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro'));
    const toast = screen.getByTestId('toast');
    expect(toast.props.accessibilityActions).toEqual([{ name: 'dismiss', label: 'Fechar' }]);
    await fireEvent(toast, 'accessibilityAction', { nativeEvent: { actionName: 'dismiss' } });
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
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
    expect(screen.queryByLabelText('Fechar')).not.toBeOnTheScreen();
    await swipe(-140);
    await advance(200);
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
  });

  it('shows the error toast with a sentence of its own, still with "Copiar log"', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro com frase'));
    expect(screen.getByText('Não deu para atualizar.')).toBeOnTheScreen();
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
  });

  it('is tinted red, like the aviso is tinted blue', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro'));
    const style = toastStyle();
    expect(style.backgroundColor).toBe(colors.dangerSurface);
    expect(style.borderWidth).toBe(1);
    expect(style.borderColor).toBe(colors.dangerLine);
  });

  it('has no "Fechar" button', async () => {
    await renderToasts();
    await fireEvent.press(screen.getByText('mostrar erro'));
    expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Copiar log' })).toBeOnTheScreen();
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

describe('the kind of each toast', () => {
  it.each([
    ['mostrar', 'confirmation'],
    ['mostrar aviso', 'warning'],
    ['mostrar erro', 'error'],
  ])('is named on the toast shown by "%s": %s', async (trigger, kind) => {
    await renderToasts();
    await fireEvent.press(screen.getByText(trigger));
    expect(screen.getByTestId('toast').props['data-kind']).toBe(kind);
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

describe('with a sheet open', () => {
  const INSETS = { top: 30, bottom: 20, left: 0, right: 0 };

  /** A sheet is a Modal with the toast layer last; `testID` tells which one a toast was drawn in. */
  function Sheet({ name, visible }: { name: string; visible: boolean }) {
    return (
      <Modal testID={name} visible={visible} transparent statusBarTranslucent>
        <Text>{`conteúdo de ${name}`}</Text>
        <ToastLayer />
      </Modal>
    );
  }

  function Sheets() {
    const [first, setFirst] = useState(false);
    const [second, setSecond] = useState(false);
    return (
      <>
        <Triggers />
        <Button label="alternar primeira" variant="tonal" onPress={() => setFirst((v) => !v)} />
        <Button label="alternar segunda" variant="tonal" onPress={() => setSecond((v) => !v)} />
        <Sheet name="primeira" visible={first} />
        <Sheet name="segunda" visible={second} />
      </>
    );
  }

  async function renderSheets() {
    return render(
      <GestureHandlerRootView>
        <SafeAreaInsetsContext.Provider value={INSETS}>
          <ToastProvider>
            <Sheets />
          </ToastProvider>
        </SafeAreaInsetsContext.Provider>
      </GestureHandlerRootView>,
    );
  }

  function hostStyle(): ViewStyle {
    return StyleSheet.flatten(screen.getByTestId('toast-host').props.style as ViewStyle) ?? {};
  }

  it('keeps the toast at the bottom, above the tab bar, with no sheet open', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('mostrar'));

    expect(screen.getAllByTestId('toast')).toHaveLength(1);
    expect(hostStyle()).toMatchObject({ bottom: INSETS.bottom + TAB_BAR_HEIGHT + spacing.sm });
    expect(hostStyle().top).toBeUndefined();
  });

  it('draws the toast once, inside the sheet, at the top below the status bar', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('alternar primeira'));
    await fireEvent.press(screen.getByText('mostrar erro'));

    expect(screen.getAllByTestId('toast')).toHaveLength(1);
    expect(within(screen.getByTestId('primeira')).getByTestId('toast')).toBeOnTheScreen();
    expect(hostStyle()).toMatchObject({
      top: INSETS.top + spacing.sm,
      left: spacing.md,
      right: spacing.md,
    });
    expect(hostStyle().bottom).toBeUndefined();
  });

  it('moves a toast already showing into the sheet that opens, still once', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('mostrar aviso'));
    await fireEvent.press(screen.getByText('alternar primeira'));

    expect(screen.getAllByTestId('toast')).toHaveLength(1);
    expect(within(screen.getByTestId('primeira')).getByText('Nada mudou')).toBeOnTheScreen();
  });

  it('shows a toast raised while the sheet is open inside it, whatever its kind', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('alternar primeira'));

    for (const [trigger, text] of [
      ['mostrar', 'Ficha C arquivada'],
      ['mostrar aviso', 'Nada mudou'],
      ['mostrar erro', 'Aconteceu um erro'],
    ] as const) {
      await fireEvent.press(screen.getByText(trigger));
      expect(screen.getAllByTestId('toast')).toHaveLength(1);
      expect(within(screen.getByTestId('primeira')).getByText(text)).toBeOnTheScreen();
    }
  });

  it('draws the toast only in the topmost of two sheets, and in the one below when it closes', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('alternar primeira'));
    await fireEvent.press(screen.getByText('alternar segunda'));
    await fireEvent.press(screen.getByText('mostrar erro'));

    expect(screen.getAllByTestId('toast')).toHaveLength(1);
    expect(within(screen.getByTestId('segunda')).getByTestId('toast')).toBeOnTheScreen();
    expect(within(screen.getByTestId('primeira')).queryByTestId('toast')).toBeNull();

    await fireEvent.press(screen.getByText('alternar segunda'));

    expect(screen.getAllByTestId('toast')).toHaveLength(1);
    expect(within(screen.getByTestId('primeira')).getByTestId('toast')).toBeOnTheScreen();
  });

  it('brings the toast back to the bottom, once, when the sheet closes', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('alternar primeira'));
    await fireEvent.press(screen.getByText('mostrar erro'));
    await fireEvent.press(screen.getByText('alternar primeira'));

    expect(screen.getAllByTestId('toast')).toHaveLength(1);
    expect(screen.queryByTestId('primeira')).toBeNull();
    expect(hostStyle()).toMatchObject({ bottom: INSETS.bottom + TAB_BAR_HEIGHT + spacing.sm });
  });

  it('keeps the remaining time of a toast through the sheet closing', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('mostrar aviso'));
    await advance(2000);
    await fireEvent.press(screen.getByText('alternar primeira'));
    await advance(2000);
    await fireEvent.press(screen.getByText('alternar primeira'));

    // 6 s in all: 2 s before the sheet, 2 s over it, 2 s left; the countdown did not restart.
    await advance(1900);
    expect(screen.getByText('Nada mudou')).toBeOnTheScreen();
    await advance(100);
    expect(screen.queryByText('Nada mudou')).not.toBeOnTheScreen();
  });

  it('draws nothing in a sheet that is closed', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('mostrar erro'));

    expect(screen.queryByTestId('primeira')).toBeNull();
    expect(screen.getAllByTestId('toast')).toHaveLength(1);
  });

  it('copies the log from the error toast inside the sheet', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('alternar primeira'));
    await fireEvent.press(screen.getByText('mostrar erro'));
    await fireEvent.press(within(screen.getByTestId('primeira')).getByText('Copiar log'));

    expect(setStringAsync).toHaveBeenCalledWith(formatErrorLog([entry]));
  });

  it('dismisses the toast inside the sheet by swiping it', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('alternar primeira'));
    await fireEvent.press(screen.getByText('mostrar'));
    await swipe(-140);
    await advance(200);

    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
  });

  it('dismisses the toast inside the sheet from the "Fechar" accessibility action', async () => {
    await renderSheets();
    await fireEvent.press(screen.getByText('alternar primeira'));
    await fireEvent.press(screen.getByText('mostrar aviso'));
    await act(async () => {
      screen.getByTestId('toast').props.onAccessibilityAction({
        nativeEvent: { actionName: 'dismiss' },
      });
    });

    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
  });

  it('draws nothing, and does not fail, outside a ToastProvider', async () => {
    await render(<Sheet name="sozinha" visible />);

    expect(screen.getByText('conteúdo de sozinha')).toBeOnTheScreen();
    expect(screen.queryByTestId('toast')).toBeNull();
  });
});
