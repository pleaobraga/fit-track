import {
  afterWorkoutText,
  leftText,
  noRecoveryText,
  readyAtText,
  recoveredSinceText,
  recoveryOf,
} from './recovery';

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();
const HOUR = 60;

describe('recoveryOf', () => {
  // A workout that ended on 09/12 at 16:30, with 23 h of recovery: ready on 10/12 at 15:30.
  const source = { endedAt: at(9, 16, 30), recoveryMinutes: 23 * HOUR };

  it('counts what is left in the middle of the recovery', () => {
    const recovery = recoveryOf(source, at(10, 8, 30));
    expect(recovery).toMatchObject({
      state: 'recovering',
      leftMinutes: 7 * HOUR,
      readyAt: at(10, 15, 30),
    });
    expect(recovery.state === 'recovering' && recovery.fraction).toBeCloseTo(7 / 23);
    expect(leftText(7 * HOUR)).toBe('7 h');
    expect(readyAtText(at(10, 15, 30), at(10, 8, 30))).toEqual({ time: '15:30', day: 'hoje' });
    expect(afterWorkoutText(source.endedAt, source.recoveryMinutes, at(10, 8, 30))).toBe(
      '23 h depois do treino de ontem, segundo o relógio',
    );
  });

  it('is still recovering one minute before the end', () => {
    expect(recoveryOf(source, at(10, 15, 29))).toMatchObject({
      state: 'recovering',
      leftMinutes: 1,
    });
    expect(leftText(1)).toBe('1 min');
  });

  it('says "amanhã" when the recovery ends the next day', () => {
    expect(readyAtText(at(11, 9, 0), at(10, 20, 0))).toEqual({ time: '09:00', day: 'amanhã' });
  });

  it('is recovered since the end, for two days', () => {
    expect(recoveryOf(source, at(10, 15, 30))).toEqual({
      state: 'recovered',
      since: at(10, 15, 30),
    });
    expect(recoveredSinceText(at(9, 21, 40), at(10, 8, 0))).toBe('desde ontem às 21:40');
    expect(recoveryOf(source, at(12, 15, 30))).toMatchObject({ state: 'recovered' });
  });

  it('has nothing to recover after days without a workout with the watch', () => {
    expect(recoveryOf(source, at(13, 8, 0))).toEqual({ state: 'none', daysWithout: 4 });
    expect(noRecoveryText(4)).toBe(
      'Sem treino com o relógio nos últimos 4 dias: nada a recuperar. Os outros números seguem abaixo.',
    );
  });

  it('has nothing to show for a workout without the recovery field, or with none', () => {
    expect(recoveryOf(null, at(10, 8, 0))).toEqual({ state: 'none', daysWithout: null });
    expect(recoveryOf({ endedAt: at(9, 16), recoveryMinutes: 0 }, at(10, 8, 0))).toEqual({
      state: 'none',
      daysWithout: null,
    });
  });
});
