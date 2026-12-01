import {
  elapsedNow,
  finishTiming,
  lastActivityAt,
  markSetDone,
  pauseTiming,
  reopenTiming,
  resumeTiming,
  startTiming,
} from './timing';

const m = (n: number) => n * 60_000;
const DAY = 24 * 60 * 60_000;

describe('timing', () => {
  it('counts only running time: start 0, pause 10, resume 25, set done 30 → elapsed at last set 15 min', () => {
    let t = startTiming(0);
    t = pauseTiming(t, m(10));
    expect(t.pausedAt).toBe(m(10));
    expect(t.elapsedMs).toBe(m(10));
    t = resumeTiming(t, m(25));
    expect(t.pausedAt).toBeNull();
    expect(t.segmentStartedAt).toBe(m(25));
    t = markSetDone(t, m(30));
    expect(t.lastSetAt).toBe(m(30));
    expect(t.elapsedAtLastSetMs).toBe(m(15));
  });

  it('ends at the last set, not at the tap: set done 30, pause 50, finish → endedAt 30, elapsedMs 15 min', () => {
    let t = startTiming(0);
    t = pauseTiming(t, m(10));
    t = resumeTiming(t, m(25));
    t = markSetDone(t, m(30));
    t = pauseTiming(t, m(50));
    t = finishTiming(t);
    expect(t.endedAt).toBe(m(30));
    expect(t.elapsedMs).toBe(m(15));
  });

  it('ignores a pause and resume made after the last set', () => {
    let t = startTiming(0);
    t = pauseTiming(t, m(10));
    t = resumeTiming(t, m(25));
    t = markSetDone(t, m(30));
    t = pauseTiming(t, m(40));
    t = resumeTiming(t, m(45));
    t = pauseTiming(t, m(50));
    t = finishTiming(t);
    expect(t.endedAt).toBe(m(30));
    expect(t.elapsedMs).toBe(m(15));
  });

  it('ends at the start with zero duration when no set was done', () => {
    const t = finishTiming(startTiming(m(5)));
    expect(t.endedAt).toBe(m(5));
    expect(t.elapsedMs).toBe(0);
  });

  it('reopens an ended workout keeping its counted time', () => {
    let t = startTiming(0);
    t = markSetDone(t, m(15));
    t = finishTiming(t);
    t = reopenTiming(t, DAY);
    expect(t.endedAt).toBeNull();
    expect(t.pausedAt).toBeNull();
    expect(t.segmentStartedAt).toBe(DAY);
    expect(t.elapsedMs).toBe(m(15));
    t = markSetDone(t, DAY + m(5));
    expect(t.elapsedAtLastSetMs).toBe(m(20));
    expect(elapsedNow(t, DAY + m(5))).toBe(m(20));
  });

  it('reports the latest of segment start, last set and pause as the last activity', () => {
    let t = startTiming(m(1));
    expect(lastActivityAt(t)).toBe(m(1));
    t = markSetDone(t, m(8));
    expect(lastActivityAt(t)).toBe(m(8));
    t = pauseTiming(t, m(12));
    expect(lastActivityAt(t)).toBe(m(12));
    t = resumeTiming(t, m(20));
    expect(lastActivityAt(t)).toBe(m(20));
  });

  it('freezes elapsed time while paused or ended and runs it otherwise', () => {
    const running = startTiming(0);
    expect(elapsedNow(running, m(7))).toBe(m(7));
    const paused = pauseTiming(running, m(7));
    expect(elapsedNow(paused, m(30))).toBe(m(7));
    const ended = finishTiming(markSetDone(running, m(5)));
    expect(elapsedNow(ended, m(30))).toBe(m(5));
  });

  it('returns new objects without changing the input', () => {
    const t = startTiming(0);
    const snapshot = { ...t };
    pauseTiming(t, m(1));
    markSetDone(t, m(1));
    finishTiming(t);
    expect(t).toEqual(snapshot);
  });
});
