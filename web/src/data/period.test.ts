import { describe, expect, it } from 'vitest';

import {
  inPeriodRange,
  isLatest,
  periodLabel,
  periodOf,
  previousLabel,
  previousPeriod,
  shiftPeriod,
} from './period';

describe('periodOf', () => {
  it('holds the anchor day in each size', () => {
    expect(periodOf('day', '2026-12-12')).toEqual({
      kind: 'day',
      from: '2026-12-12',
      to: '2026-12-12',
    });
    expect(periodOf('week', '2026-12-12')).toEqual({
      kind: 'week',
      from: '2026-12-07',
      to: '2026-12-13',
    });
    expect(periodOf('month', '2026-02-14')).toEqual({
      kind: 'month',
      from: '2026-02-01',
      to: '2026-02-28',
    });
    expect(periodOf('year', '2026-12-12')).toEqual({
      kind: 'year',
      from: '2026-01-01',
      to: '2026-12-31',
    });
    expect(periodOf('all', '2026-12-12')).toEqual({ kind: 'all', from: null, to: null });
  });
});

describe('shiftPeriod and previousPeriod', () => {
  it('moves by whole periods, across months and years', () => {
    expect(shiftPeriod(periodOf('day', '2026-12-31'), 1).from).toBe('2027-01-01');
    expect(shiftPeriod(periodOf('week', '2026-12-12'), -1).from).toBe('2026-11-30');
    expect(shiftPeriod(periodOf('month', '2026-01-31'), -1)).toEqual({
      kind: 'month',
      from: '2025-12-01',
      to: '2025-12-31',
    });
    expect(shiftPeriod(periodOf('year', '2026-06-01'), 1).from).toBe('2027-01-01');
  });

  it('has no previous period for everything', () => {
    expect(previousPeriod(periodOf('all', '2026-12-12'))).toBeNull();
    expect(previousPeriod(periodOf('month', '2026-12-12'))?.from).toBe('2026-11-01');
  });
});

describe('isLatest and inPeriodRange', () => {
  it('stops at the period that holds today', () => {
    expect(isLatest(periodOf('month', '2026-12-12'), '2026-12-12')).toBe(true);
    expect(isLatest(periodOf('month', '2026-11-12'), '2026-12-12')).toBe(false);
    expect(isLatest(periodOf('all', '2026-12-12'), '2026-12-12')).toBe(true);
  });

  it('counts both ends inside', () => {
    const week = periodOf('week', '2026-12-12');
    expect(inPeriodRange('2026-12-07', week)).toBe(true);
    expect(inPeriodRange('2026-12-13', week)).toBe(true);
    expect(inPeriodRange('2026-12-14', week)).toBe(false);
    expect(inPeriodRange('1999-01-01', periodOf('all', '2026-12-12'))).toBe(true);
  });
});

describe('labels', () => {
  it('says each period and the one before', () => {
    expect(periodLabel(periodOf('day', '2026-12-12'))).toBe('sábado, 12 de dezembro de 2026');
    expect(periodLabel(periodOf('week', '2026-12-12'))).toBe('7 a 13 dez 2026');
    expect(periodLabel(periodOf('month', '2026-12-12'))).toBe('dezembro de 2026');
    expect(periodLabel(periodOf('year', '2026-12-12'))).toBe('2026');
    expect(periodLabel(periodOf('all', '2026-12-12'))).toBe('Todos os treinos');
    expect(previousLabel(periodOf('day', '2026-12-12'))).toBe('11/12');
    expect(previousLabel(periodOf('week', '2026-12-12'))).toBe('30 nov a 6 dez');
    expect(previousLabel(periodOf('month', '2026-12-12'))).toBe('novembro');
    expect(previousLabel(periodOf('all', '2026-12-12'))).toBeNull();
  });
});
