import { fireEvent, screen, within } from '@testing-library/react-native';

import type { Recovery } from '@/domain/garmin/recovery';
import type { Vitals } from '@/domain/garmin/vitals';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { RecoverySection } from './RecoverySection';

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();
const NOW = at(10, 8, 30);

const vitals: Vitals = {
  day: '2026-12-10',
  late: false,
  readingAt: at(10, 8, 0),
  bodyBattery: { value: 71, series: [52, 64, 40, 71, 58, 66, 71], diff: 9 },
  hrv: { value: 46, series: [44, 47, 41, 45, 48, 43, 46], diff: 0 },
  restingHr: { value: 54, series: [54], diff: -1 },
};

const recovering: Recovery = {
  state: 'recovering',
  leftMinutes: 7 * 60,
  fraction: 7 / 23,
  readyAt: at(10, 15, 30),
  endedAt: at(9, 16, 30),
  recoveryMinutes: 23 * 60,
};

describe('RecoverySection', () => {
  it('draws the ring and the hour it ends once the recovery is checked', async () => {
    await renderWithProviders(
      <RecoverySection recovery={recovering} vitals={vitals} now={NOW} showRecovery />,
    );
    expect(screen.getByText('RECUPERAÇÃO DE HOJE')).toBeOnTheScreen();
    expect(screen.getByTestId('recovery-ring')).toBeOnTheScreen();
    expect(screen.getByText('7 h')).toBeOnTheScreen();
    expect(screen.getByText('faltam')).toBeOnTheScreen();
    expect(screen.getByText('Recuperado às')).toBeOnTheScreen();
    expect(screen.getByText('15:30')).toBeOnTheScreen();
    expect(screen.getByText('hoje')).toBeOnTheScreen();
    expect(screen.getByText('23 h depois do treino de ontem, segundo o relógio')).toBeOnTheScreen();
  });

  it('opens the history of each tile', async () => {
    const onOpen = jest.fn();
    await renderWithProviders(
      <RecoverySection recovery={recovering} vitals={vitals} now={NOW} onOpen={onOpen} />,
    );
    await fireEvent.press(screen.getByTestId('vital-Body Battery'));
    await fireEvent.press(screen.getByTestId('vital-HRV'));
    await fireEvent.press(screen.getByTestId('vital-Repouso'));
    expect(onOpen.mock.calls).toEqual([['body-battery'], ['hrv'], ['resting']]);
  });

  it('shows no recovery number until it is checked, and keeps the three tiles', async () => {
    await renderWithProviders(<RecoverySection recovery={recovering} vitals={vitals} now={NOW} />);
    expect(screen.queryByTestId('recovery-ring')).toBeNull();
    expect(screen.queryByText('Recuperado às')).toBeNull();
    expect(screen.getByText('Body Battery')).toBeOnTheScreen();
    expect(screen.getByText('HRV')).toBeOnTheScreen();
    expect(screen.getByText('Repouso')).toBeOnTheScreen();
  });

  it('gives each tile its difference from the average: above, at and below', async () => {
    await renderWithProviders(<RecoverySection recovery={recovering} vitals={vitals} now={NOW} />);
    const battery = within(screen.getByTestId('vital-Body Battery'));
    expect(battery.getByText('71')).toBeOnTheScreen();
    expect(battery.getByText('9 da média')).toBeOnTheScreen();
    expect(battery.getByTestId('diff-up')).toBeOnTheScreen();
    const hrv = within(screen.getByTestId('vital-HRV'));
    expect(hrv.getByText('na média')).toBeOnTheScreen();
    expect(hrv.queryByTestId('diff-up')).toBeNull();
    expect(hrv.queryByTestId('diff-down')).toBeNull();
    const resting = within(screen.getByTestId('vital-Repouso'));
    expect(resting.getByText('1 da média')).toBeOnTheScreen();
    expect(resting.getByTestId('diff-down')).toBeOnTheScreen();
  });

  it('draws no line for a tile with fewer than two days', async () => {
    await renderWithProviders(<RecoverySection recovery={recovering} vitals={vitals} now={NOW} />);
    expect(
      within(screen.getByTestId('vital-Body Battery')).getByTestId('sparkline'),
    ).toBeOnTheScreen();
    expect(within(screen.getByTestId('vital-Repouso')).queryByTestId('sparkline')).toBeNull();
  });

  it('says "Recuperado" with the full ring', async () => {
    await renderWithProviders(
      <RecoverySection
        recovery={{ state: 'recovered', since: at(9, 21, 40) }}
        vitals={vitals}
        now={NOW}
        showRecovery
      />,
    );
    expect(screen.getByText('Recuperado')).toBeOnTheScreen();
    expect(screen.getByText('0 h')).toBeOnTheScreen();
    expect(screen.getByText('desde ontem às 21:40')).toBeOnTheScreen();
  });

  it('warns when the numbers are from yesterday', async () => {
    await renderWithProviders(
      <RecoverySection
        recovery={recovering}
        vitals={{ ...vitals, day: '2026-12-09', late: true, readingAt: at(9, 22, 10) }}
        now={NOW}
      />,
    );
    expect(
      screen.getByText(
        'Dados de ontem, 22:10. O relógio ainda não mandou os de hoje ao Garmin Connect.',
      ),
    ).toBeOnTheScreen();
  });

  it('has nothing to recover after days without the watch, and the tiles follow', async () => {
    await renderWithProviders(
      <RecoverySection
        recovery={{ state: 'none', daysWithout: 4 }}
        vitals={vitals}
        now={NOW}
        showRecovery
      />,
    );
    expect(
      screen.getByText(
        'Sem treino com o relógio nos últimos 4 dias: nada a recuperar. Os outros números seguem abaixo.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('Body Battery')).toBeOnTheScreen();
  });

  it('hides with no data at all', async () => {
    await renderWithProviders(
      <RecoverySection
        recovery={{ state: 'none', daysWithout: null }}
        vitals={null}
        now={NOW}
        showRecovery
      />,
    );
    expect(screen.queryByText('RECUPERAÇÃO DE HOJE')).toBeNull();
  });
});
