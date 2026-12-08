import { durationNote } from './durationNote';

const at = (hour: number, minute: number) => new Date(2026, 10, 24, hour, minute).getTime();
const MINUTE = 60_000;

const workout = (minutes: number, estimateMinutes: number, timesKnown = true) => ({
  timesKnown,
  startedAt: at(6, 34),
  endedAt: at(6, 34) + minutes * MINUTE,
  elapsedMs: minutes * MINUTE,
  estimatedSeconds: estimateMinutes * 60,
});

describe('durationNote', () => {
  it('says how many minutes it went over the estimate', () => {
    expect(durationNote(workout(48, 42))).toEqual({
      firstLine: '06:34 – 07:22',
      lead: { text: '6 min a mais', direction: 'up' },
      rest: 'que o previsto',
    });
  });

  it('says how many minutes it stayed under the estimate', () => {
    expect(durationNote(workout(37, 42))).toEqual({
      firstLine: '06:34 – 07:11',
      lead: { text: '5 min a menos', direction: 'down' },
      rest: 'que o previsto',
    });
  });

  it('says it was the same as the estimate when the minutes shown are equal', () => {
    expect(durationNote({ ...workout(42, 42), elapsedMs: 42 * MINUTE + 20_000 })).toEqual({
      firstLine: '06:34 – 07:16',
      lead: null,
      rest: 'igual ao previsto',
    });
  });

  it('keeps "horário não informado" for a workout without its times', () => {
    expect(durationNote(workout(42, 30, false))).toEqual({
      firstLine: null,
      lead: null,
      rest: 'horário não informado',
    });
  });
});
