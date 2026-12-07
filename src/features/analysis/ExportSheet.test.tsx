import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import type { Period } from '@/domain/analysis/period';

import { ExportSheet } from './ExportSheet';

type SheetProps = Partial<Parameters<typeof ExportSheet>[0]>;

async function renderSheet(props: SheetProps = {}) {
  const onExport = jest.fn();
  const onClose = jest.fn();
  const period: Period = props.period ?? '3m';
  await render(
    <ExportSheet
      visible
      exerciseName="Supino reto"
      period={period}
      periodHasSets
      onExport={onExport}
      onClose={onClose}
      {...props}
    />,
  );
  return { onExport, onClose };
}

describe('ExportSheet', () => {
  it('keeps its buttons above the Android navigation bar', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 48, left: 0 }}>
        <ExportSheet
          visible
          exerciseName="Supino reto"
          period="3m"
          periodHasSets
          onExport={jest.fn()}
          onClose={jest.fn()}
        />
      </SafeAreaInsetsContext.Provider>,
    );
    const sheet = StyleSheet.flatten(screen.getByTestId('export-sheet').props.style);
    expect(sheet.paddingBottom).toBe(26 + 48);
  });

  it('offers the period of the screen and the whole history, with the period chosen', async () => {
    await renderSheet();

    expect(screen.getByText('Exportar Supino reto')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'O período da tela (3 meses)' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Todo o histórico' })).not.toBeChecked();
    expect(screen.getByText('Um arquivo .csv com uma linha por série.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Exportar' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled();
  });

  it('names the period with the label of the screen', async () => {
    await renderSheet({ period: '1m' });

    expect(screen.getByRole('radio', { name: 'O período da tela (1 mês)' })).toBeChecked();
  });

  it('offers only the whole history when the screen shows everything', async () => {
    const { onExport } = await renderSheet({ period: 'all' });

    expect(screen.getAllByRole('radio')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Todo o histórico' })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Exportar' }));
    expect(onExport).toHaveBeenCalledWith('all');
  });

  it('disables the period when it has no sets and starts on the whole history', async () => {
    const { onExport } = await renderSheet({ periodHasSets: false });

    const period = screen.getByRole('radio', { name: 'O período da tela (3 meses)' });
    expect(period).toBeDisabled();
    expect(period).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Todo o histórico' })).toBeChecked();
    await fireEvent.press(period);
    expect(screen.getByRole('radio', { name: 'Todo o histórico' })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Exportar' }));
    expect(onExport).toHaveBeenCalledWith('all');
  });

  it('reports the chosen scope, and closes on "Cancelar"', async () => {
    const { onExport, onClose } = await renderSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Exportar' }));
    expect(onExport).toHaveBeenLastCalledWith('period');

    await fireEvent.press(screen.getByRole('radio', { name: 'Todo o histórico' }));
    expect(screen.getByRole('radio', { name: 'Todo o histórico' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'O período da tela (3 meses)' })).not.toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Exportar' }));
    expect(onExport).toHaveBeenLastCalledWith('all');

    expect(onClose).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('starts on the period again each time it opens', async () => {
    const props = {
      exerciseName: 'Supino reto',
      period: '3m' as const,
      periodHasSets: true,
      onExport: jest.fn(),
      onClose: jest.fn(),
    };
    const { rerender } = await render(<ExportSheet visible {...props} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Todo o histórico' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    await rerender(<ExportSheet visible={false} {...props} />);

    await rerender(<ExportSheet visible {...props} />);

    expect(screen.getByRole('radio', { name: 'O período da tela (3 meses)' })).toBeChecked();
  });

  it('closes with the dim layer', async () => {
    const { onClose } = await renderSheet();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Fechar', includeHiddenElements: true }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('draws nothing while it is closed', async () => {
    await renderSheet({ visible: false });

    expect(screen.queryByText('Exportar Supino reto')).not.toBeOnTheScreen();
  });
});
