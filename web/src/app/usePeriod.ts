import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { todayIsoDate } from '@/domain/dates';

import { periodOf, shiftPeriod, type Period, type PeriodKind } from '../data/period';

const KINDS: PeriodKind[] = ['day', 'week', 'month', 'year', 'all'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The period of the analyses, kept in the address (`?p=month&d=2026-12-12`) so it stays when moving
 * between the analyses and comes back with the browser's back button. A month that ends today by default.
 */
export function usePeriod(): {
  period: Period;
  today: string;
  setKind: (kind: PeriodKind) => void;
  step: (steps: number) => void;
  /** The address of a page with the same period. */
  withPeriod: (path: string) => string;
} {
  const [params, setParams] = useSearchParams();
  const today = todayIsoDate();
  const rawKind = params.get('p');
  const kind: PeriodKind = KINDS.includes(rawKind as PeriodKind)
    ? (rawKind as PeriodKind)
    : 'month';
  const rawDay = params.get('d');
  const anchor = rawDay && DAY.test(rawDay) && rawDay <= today ? rawDay : today;
  const period = useMemo(() => periodOf(kind, anchor), [kind, anchor]);

  const write = useCallback(
    (next: Period, nextKind: PeriodKind) => {
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          copy.set('p', nextKind);
          if (next.from && !(next.from <= today && (next.to ?? today) >= today))
            copy.set('d', next.from);
          else copy.delete('d');
          return copy;
        },
        { replace: true },
      );
    },
    [setParams, today],
  );

  return {
    period,
    today,
    setKind: (next) => write(periodOf(next, anchor), next),
    step: (steps) => write(shiftPeriod(period, steps), kind),
    withPeriod: (path) => {
      const query = params.toString();
      return query ? `${path}?${query}` : path;
    },
  };
}
