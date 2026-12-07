import { fireEvent, render, screen } from '@testing-library/react-native';

import type { WorkoutListItem } from '@/db/repositories/workoutQueries';

import { IncompleteBanner, incompleteBannerText } from './IncompleteBanner';

// Monday, 30/11/2026.
const monday = new Date(2026, 10, 30, 12, 0);

function item(id: string, startedAt: Date): WorkoutListItem {
  const date = `${startedAt.getFullYear()}-${String(startedAt.getMonth() + 1).padStart(2, '0')}-${String(startedAt.getDate()).padStart(2, '0')}`;
  return {
    id,
    title: 'Ficha B, variação B1',
    titleParts: { name: 'Ficha B', variation: 'B1' },
    shortTitle: 'Ficha B1',
    status: 'incomplete',
    date,
    startedAt: startedAt.getTime(),
    endedAt: startedAt.getTime() + 36 * 60_000,
    durationMs: 36 * 60_000,
    estimatedSeconds: 2280,
    timesKnown: true,
    groups: ['Peito'],
    placeName: null,
  };
}

const friday = item('a', new Date(2026, 10, 27, 18, 5));
const sixDaysAgo = item('c', new Date(2026, 10, 24, 18, 5));
const sevenDaysAgo = item('d', new Date(2026, 10, 23, 18, 5));
const tenDaysAgo = item('e', new Date(2026, 10, 20, 18, 5));

describe('incompleteBannerText', () => {
  it('names the weekday of a single recent workout', () => {
    expect(incompleteBannerText([friday], monday)).toBe('1 treino não concluído, de sexta');
  });

  it('says "hoje" for a workout of today and "ontem" for one of yesterday', () => {
    const today = item('f', new Date(2026, 10, 30, 8, 0));
    const yesterday = item('g', new Date(2026, 10, 29, 20, 0));

    expect(incompleteBannerText([today], monday)).toBe('1 treino não concluído, de hoje');
    expect(incompleteBannerText([yesterday], monday)).toBe('1 treino não concluído, de ontem');
    // The day before yesterday is still a weekday.
    expect(incompleteBannerText([item('h', new Date(2026, 10, 28, 9, 0))], monday)).toBe(
      '1 treino não concluído, de sábado',
    );
  });

  it('keeps the weekday up to six days back and switches to the date at seven', () => {
    expect(incompleteBannerText([sixDaysAgo], monday)).toBe('1 treino não concluído, de terça');
    expect(incompleteBannerText([sevenDaysAgo], monday)).toBe('1 treino não concluído, de 23/11');
  });

  it('gives the date of a single workout from long ago', () => {
    expect(incompleteBannerText([tenDaysAgo], monday)).toBe('1 treino não concluído, de 20/11');
  });

  it('only counts when there are several', () => {
    expect(incompleteBannerText([friday, tenDaysAgo], monday)).toBe('2 treinos não concluídos');
  });
});

describe('IncompleteBanner', () => {
  it('shows the text as one button and presses it', async () => {
    const onPress = jest.fn();
    await render(<IncompleteBanner items={[friday]} today={monday} onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: '1 treino não concluído, de sexta' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is 48 dp high, as mockup 122 draws it (validation point F)', async () => {
    await render(<IncompleteBanner items={[friday]} today={monday} onPress={jest.fn()} />);
    expect(screen.getByRole('button')).toHaveStyle({ minHeight: 48 });
  });

  it('shows nothing without unfinished workouts', async () => {
    await render(<IncompleteBanner items={[]} today={monday} onPress={jest.fn()} />);

    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });
});
