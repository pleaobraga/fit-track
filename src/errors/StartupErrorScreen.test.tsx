import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';

import { APP_VERSION } from '@/appInfo';

import { StartupErrorScreen } from './StartupErrorScreen';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

const setStringAsync = jest.mocked(Clipboard.setStringAsync);

let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  setStringAsync.mockReset();
  setStringAsync.mockResolvedValue(true);
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.useRealTimers();
  consoleError.mockRestore();
});

describe('StartupErrorScreen', () => {
  it('shows the error, logs it to the console and copies an in-memory log', async () => {
    const error = new Error('migration failed');
    await render(<StartupErrorScreen error={error} />);

    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(consoleError).toHaveBeenCalledWith(error);

    await fireEvent.press(screen.getByText('Copiar log'));

    expect(setStringAsync).toHaveBeenCalledTimes(1);
    const copied = setStringAsync.mock.calls[0]?.[0] ?? '';
    expect(copied).toContain('Tela: app');
    expect(copied).toContain('migration failed');
    expect(copied).toContain(`Versão: ${APP_VERSION}`);
    expect(screen.getByText('Copiado')).toBeOnTheScreen();

    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
  });
});
