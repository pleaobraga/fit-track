import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ErrorBoundary } from './ErrorBoundary';
import { registerErrorSink } from './reportError';
import { createTestDb } from '@/db/testing/createTestDb';
import { listErrors } from './errorLog';

let shouldThrow = true;

function Fragile() {
  if (shouldThrow) throw new Error('quebrou ao desenhar');
  return <Text>tela normal</Text>;
}

let consoleError: jest.SpyInstance;

beforeEach(() => {
  shouldThrow = true;
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe('ErrorBoundary', () => {
  it('renders its children when nothing fails', async () => {
    shouldThrow = false;
    await render(
      <ErrorBoundary screen="Editar ficha">
        <Fragile />
      </ErrorBoundary>,
    );
    expect(screen.getByText('tela normal')).toBeOnTheScreen();
  });

  it('reports a render error and shows the fallback', async () => {
    const db = createTestDb();
    const showError = jest.fn();
    const unregister = registerErrorSink({ db, showError });

    await render(
      <ErrorBoundary screen="Editar ficha">
        <Fragile />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(screen.getByText('Tentar de novo')).toBeOnTheScreen();
    expect(listErrors(db)).toHaveLength(1);
    expect(listErrors(db)[0]).toMatchObject({
      screen: 'Editar ficha',
      action: 'render',
      message: 'quebrou ao desenhar',
    });
    expect(showError).toHaveBeenCalledTimes(1);
    unregister();
  });

  it('tries again when the button is pressed', async () => {
    await render(
      <ErrorBoundary screen="Editar ficha">
        <Fragile />
      </ErrorBoundary>,
    );
    shouldThrow = false;
    await fireEvent.press(screen.getByText('Tentar de novo'));
    expect(screen.getByText('tela normal')).toBeOnTheScreen();
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
  });
});
