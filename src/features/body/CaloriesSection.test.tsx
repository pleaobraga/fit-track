import { screen } from '@testing-library/react-native';

import { weekCalories, type CaloriesDay } from '@/domain/garmin/calories';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { CaloriesSection } from './CaloriesSection';

const TODAY = '2026-12-10';
const day = (date: string, total: number | null, active = 300): CaloriesDay => ({
  date,
  caloriesTotal: total,
  caloriesActive: total === null ? null : active,
  caloriesResting: total === null ? null : total - active,
});
const days = [
  day('2026-12-04', 2650),
  day('2026-12-05', 2780),
  day('2026-12-07', 2900),
  day('2026-12-08', 2490),
  day('2026-12-09', 2710),
  day(TODAY, 1400, 120),
];
const trained = new Set(['2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09']);

describe('CaloriesSection', () => {
  it('shows the average, the days with and without a workout, and a row per day', async () => {
    await renderWithProviders(<CaloriesSection week={weekCalories(days, trained, TODAY)} />);
    expect(screen.getByText('CALORIAS DO DIA E DA SEMANA')).toBeOnTheScreen();
    expect(screen.getByText('Média de 5 dias')).toBeOnTheScreen();
    expect(screen.getByText('2.706')).toBeOnTheScreen();
    expect(screen.getByText('Dias de treino')).toBeOnTheScreen();
    expect(screen.getByText('4 dias')).toBeOnTheScreen();
    expect(screen.getByText('Dias sem treino')).toBeOnTheScreen();
    expect(screen.getByText('1 dia')).toBeOnTheScreen();
    expect(screen.getByText('hoje')).toBeOnTheScreen();
    expect(screen.getByText('1.400')).toBeOnTheScreen();
    expect(screen.getByTestId('trained-2026-12-09', { includeHiddenElements: true })).toBeTruthy();
  });

  it('draws the active and resting parts in proportion to the biggest day', async () => {
    await renderWithProviders(<CaloriesSection week={weekCalories(days, trained, TODAY)} />);
    // 2.900 is the biggest day: its two parts fill the whole track.
    expect(screen.getByTestId('active-2026-12-07').props.style.width).toBe(
      `${(300 / 2900) * 100}%`,
    );
    expect(screen.getByTestId('resting-2026-12-07').props.style.width).toBe(
      `${(2600 / 2900) * 100}%`,
    );
  });

  it('keeps the row of a day with no data, with its sentence', async () => {
    await renderWithProviders(<CaloriesSection week={weekCalories(days, trained, TODAY)} />);
    expect(
      screen.getByText(
        'Sem dados no domingo, 06/12: o relógio não foi usado. As médias contam só os dias com dados.',
      ),
    ).toBeOnTheScreen();
  });

  it('gives way to a sentence when every day had a workout', async () => {
    const all = new Set(days.map((d) => d.date));
    await renderWithProviders(<CaloriesSection week={weekCalories(days, all, TODAY)} />);
    expect(screen.queryByText('Dias sem treino')).toBeNull();
    expect(
      screen.getByText(
        'A comparação entre dias de treino e dias sem treino aparece quando os últimos 7 dias têm pelo menos 1 dia de cada.',
      ),
    ).toBeOnTheScreen();
  });

  it('hides with no calories in the week', async () => {
    await renderWithProviders(<CaloriesSection week={weekCalories([], new Set(), TODAY)} />);
    expect(screen.queryByText('CALORIAS DO DIA E DA SEMANA')).toBeNull();
  });
});
