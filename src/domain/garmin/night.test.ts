import {
  batteryGain,
  dayWorkoutText,
  fromToText,
  idealText,
  inIdeal,
  missedText,
  nightTitle,
  noScoreText,
  sharePercent,
} from './night';

describe('night', () => {
  it('titles the night by the two days, across a week and a month', () => {
    expect(nightTitle('2026-12-10')).toBe('Noite de qua para qui');
    expect(nightTitle('2026-12-07')).toBe('Noite de dom para seg');
    expect(nightTitle('2026-12-01')).toBe('Noite de seg para ter');
  });

  it('says inside or outside the ideal range, the edges inside', () => {
    expect(sharePercent(88 * 60, 432 * 60)).toBe(20);
    expect(inIdeal(16, 16, 33)).toBe(true);
    expect(inIdeal(33, 16, 33)).toBe(true);
    expect(inIdeal(15, 16, 33)).toBe(false);
    expect(inIdeal(34, 16, 33)).toBe(false);
    expect(inIdeal(5, null, null)).toBeNull();
    expect(idealText(16, 33)).toBe('ideal 16–33%');
    expect(idealText(null, 33)).toBeNull();
  });

  it('says what was missing only when he slept less than asked', () => {
    expect(missedText(432 * 60, 490)).toBe('faltou 58 min');
    expect(missedText(490 * 60, 490)).toBeNull();
    expect(missedText(500 * 60, 490)).toBeNull();
    expect(missedText(300 * 60, 490)).toBe('faltou 3 h 10');
    expect(missedText(null, 490)).toBeNull();
  });

  it('writes the battery, the ranges and the workout of the day', () => {
    expect(batteryGain(19, 71)).toBe('+52');
    expect(batteryGain(50, 42)).toBe('−8');
    expect(fromToText(11, 18)).toBe('de 11 a 18');
    expect(dayWorkoutText('Ficha A', new Date(2026, 11, 10, 7, 10).getTime(), true)).toBe(
      'Treino do dia: Ficha A, 07:10',
    );
    expect(dayWorkoutText('Ficha A', 0, false)).toBe('Treino do dia: Ficha A');
    expect(noScoreText(340 * 60)).toMatch(/^Noite de 5 h 40, sem nota/);
  });
});
