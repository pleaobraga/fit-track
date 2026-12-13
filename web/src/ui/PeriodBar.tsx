import {
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Infinity as AllTime,
  Calendar,
  CalendarClock,
  GitCompareArrows,
} from 'lucide-react';

import { usePeriod } from '../app/usePeriod';
import {
  isLatest,
  PERIOD_KINDS,
  periodLabel,
  previousLabel,
  type PeriodKind,
} from '../data/period';
import { cn } from './cn';
import { Segmented } from './Segmented';

const KIND_ICONS: Record<PeriodKind, typeof Calendar> = {
  day: CalendarClock,
  week: CalendarRange,
  month: CalendarDays,
  year: Calendar,
  all: AllTime,
};

const arrow =
  'inline-flex size-11 items-center justify-center rounded-[12px] border border-line-2 text-text-secondary hover:bg-surface-2 disabled:opacity-35 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-accent';

/** Dia, Semana, Mês, Ano or Tudo, the arrows to move by one period, and what it is compared with (mockup 288). */
export function PeriodBar({ compare = true }: { compare?: boolean }) {
  const { period, today, setKind, step } = usePeriod();
  const against = compare ? previousLabel(period) : null;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-4">
      <Segmented
        label="Período"
        value={period.kind}
        onChange={setKind}
        options={PERIOD_KINDS.map((option) => {
          const Icon = KIND_ICONS[option.value];
          return { ...option, icon: <Icon size={15} /> };
        })}
      />
      {period.from !== null && (
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className={arrow}
            aria-label="Período anterior"
            onClick={() => step(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          <span className="min-w-[200px] text-center text-[17px] font-semibold">
            {periodLabel(period)}
          </span>
          <button
            type="button"
            className={arrow}
            aria-label="Próximo período"
            disabled={isLatest(period, today)}
            onClick={() => step(1)}
          >
            <ChevronRight size={19} />
          </button>
        </div>
      )}
      {against && (
        <span className={cn('ml-auto flex items-center gap-1.5 text-[14px] text-text-muted')}>
          <GitCompareArrows size={15} className="text-accent" />
          comparado com <b className="font-semibold text-text-secondary">{against}</b>
        </span>
      )}
    </div>
  );
}
