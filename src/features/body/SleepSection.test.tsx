import { screen } from '@testing-library/react-native';

import { sevenNights, type SleepNight } from '@/domain/garmin/sleep';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { SleepSection } from './SleepSection';

const TODAY = '2026-12-10';

function night(date: string, hours: number, score: number | null): SleepNight {
  return {
    date,
    startedAt: new Date(2026, 11, 9, 23, 40).getTime(),
    endedAt: new Date(2026, 11, 10, 6, 52).getTime(),
    sleepSeconds: hours * 3600,
    deepSeconds: 88 * 60,
    lightSeconds: 200 * 60,
    remSeconds: 104 * 60,
    awakeSeconds: 20 * 60,
    score,
    scoreKey: score === null ? null : 'GOOD',
  };
}

const tonight = night(TODAY, 7.2, 82);
const week = [night('2026-12-08', 6.5, 70), night('2026-12-09', 8, null), tonight];
const bars = sevenNights(week, new Set(['2026-12-08']), TODAY);

describe('SleepSection', () => {
  it('shows this night with its stages, the seven nights and the sentence', async () => {
    await renderWithProviders(
      <SleepSection
        tonight={tonight}
        bars={bars}
        cross={{ title: 'Ficha B', percent: 6, good: 4, weak: 3 }}
      />,
    );
    expect(screen.getByText('SONO DAS ÚLTIMAS NOITES')).toBeOnTheScreen();
    expect(screen.getByText('7 h 12')).toBeOnTheScreen();
    expect(screen.getAllByText('82')).toHaveLength(2);
    expect(screen.getByText('boa')).toBeOnTheScreen();
    expect(screen.getByText('23:40')).toBeOnTheScreen();
    expect(screen.getByText('06:52')).toBeOnTheScreen();
    expect(screen.getByText('Profundo')).toBeOnTheScreen();
    expect(screen.getByText('1 h 28')).toBeOnTheScreen();
    expect(screen.getByText('20 min')).toBeOnTheScreen();
    expect(screen.getByText('6% mais trabalho')).toBeOnTheScreen();
    expect(screen.getByText(/Na Ficha B, depois de noite com nota 80 ou mais/)).toBeOnTheScreen();
    expect(screen.getByTestId('trained-2026-12-08', { includeHiddenElements: true })).toBeTruthy();
  });

  it('draws the four stages in proportion, adding up to the whole', async () => {
    await renderWithProviders(<SleepSection tonight={tonight} bars={bars} cross={null} />);
    const flexes = ['deep', 'light', 'rem', 'awake'].map(
      (stage) => screen.getByTestId(`stage-${stage}`).props.style.flex as number,
    );
    expect(flexes.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(flexes[1]).toBeGreaterThan(flexes[0]!);
  });

  it('draws a night with no score with its bar and no number', async () => {
    await renderWithProviders(<SleepSection tonight={tonight} bars={bars} cross={null} />);
    expect(screen.getByTestId('night-bar-2026-12-09')).toBeOnTheScreen();
    expect(screen.queryByText('null')).toBeNull();
    expect(screen.queryByTestId('night-bar-2026-12-07')).toBeNull();
  });

  it('asks about the watch when there is no sleep tonight, and keeps the nights', async () => {
    await renderWithProviders(
      <SleepSection
        tonight={null}
        bars={sevenNights(week.slice(0, 2), new Set(), TODAY)}
        cross={null}
      />,
    );
    expect(
      screen.getByText('Sem sono registrado esta noite. O relógio estava no pulso?'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Últimas 7 noites')).toBeOnTheScreen();
    expect(screen.getByTestId('night-bar-2026-12-08')).toBeOnTheScreen();
  });

  it('says there are not enough workouts to compare', async () => {
    await renderWithProviders(<SleepSection tonight={tonight} bars={bars} cross={null} />);
    expect(
      screen.getByText(
        'Ainda não dá para comparar sono e treino: são precisos 3 treinos da mesma ficha de cada lado (noite boa e noite fraca).',
      ),
    ).toBeOnTheScreen();
  });

  it('hides with no night in the week', async () => {
    await renderWithProviders(
      <SleepSection tonight={null} bars={sevenNights([], new Set(), TODAY)} cross={null} />,
    );
    expect(screen.queryByText('SONO DAS ÚLTIMAS NOITES')).toBeNull();
  });
});
