import {
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Clock,
  MapPin,
} from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';

import type { DayEntry } from '@/db/repositories/planning';
import { MONTH_NAMES, todayIsoDate } from '@/domain/dates';
import { formatEstimate } from '@/domain/workouts/estimate';

import { useData } from '../app/DataProvider';
import { minutesText } from '../app/format';
import { Shell } from '../app/Shell';
import { calendarMonth } from '../data/catalog';
import { Card } from '../ui/Card';
import { cn } from '../ui/cn';
import { Stat } from '../ui/Stat';

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

function Entry({ entry }: { entry: DayEntry }) {
  const title = (
    <span className="min-w-0 truncate">
      {entry.titleParts.name}
      {entry.titleParts.variation && (
        <span className="text-text-muted"> · {entry.titleParts.variation}</span>
      )}
    </span>
  );
  if (entry.kind === 'workout') {
    const done = entry.status === 'completed';
    return (
      <Link
        to={`/treinos/${entry.workoutId}`}
        title={entry.title}
        className={cn(
          'flex flex-col gap-0.5 rounded-[8px] border-l-[3px] px-2 py-1 text-[12.5px] hover:bg-surface-3',
          done ? 'border-up bg-up-surface' : 'border-caution bg-caution-tile',
        )}
      >
        <span className="flex min-w-0 items-center gap-1 font-semibold">
          {done ? (
            <Check size={13} className="flex-none text-up" />
          ) : (
            <CircleDashed size={13} className="flex-none text-caution" />
          )}
          {title}
        </span>
        <span className="flex min-w-0 items-center gap-1 whitespace-nowrap text-text-muted">
          <Clock size={11} className="flex-none" />
          {entry.timesKnown ? minutesText(entry.durationMs) : 'sem horário'}
          {entry.placeName && (
            <>
              <MapPin size={11} className="ml-1 flex-none" />
              <span className="truncate">{entry.placeName}</span>
            </>
          )}
        </span>
      </Link>
    );
  }
  if (entry.kind === 'planned') {
    return (
      <div
        title={entry.title}
        className="flex flex-col gap-0.5 rounded-[8px] border border-dashed border-accent/60 px-2 py-1 text-[12.5px]"
      >
        <span className="flex min-w-0 items-center gap-1 font-semibold text-accent">
          <CalendarClock size={13} className="flex-none" />
          {title}
        </span>
        <span className="truncate text-text-muted">
          {formatEstimate(entry.estimatedSeconds)} · {entry.exerciseCount} exercícios
        </span>
      </div>
    );
  }
  return (
    <div
      title={entry.title}
      className="flex items-center gap-1 rounded-[8px] bg-danger-surface px-2 py-1 text-[12.5px] text-danger"
    >
      <CalendarX2 size={13} className="flex-none" />
      <span className="min-w-0 truncate">{entry.titleParts.name}</span>
    </div>
  );
}

function Legend({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      {icon}
      {children}
    </span>
  );
}

/** Calendário: the month, with the workouts done, the ones planned and the ones missed. */
export function CalendarPage() {
  const { db } = useData();
  const [params, setParams] = useSearchParams();
  const today = todayIsoDate();
  const asked = params.get('m');
  const month = asked && /^\d{4}-\d{2}$/.test(asked) ? asked : today.slice(0, 7);
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5));
  const view = useMemo(
    () => (db ? calendarMonth(db, year, monthNumber, today) : null),
    [db, year, monthNumber, today],
  );
  const go = (delta: number) => {
    const date = new Date(year, monthNumber - 1 + delta, 1);
    const next = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    setParams(next === today.slice(0, 7) ? {} : { m: next }, { replace: true });
  };
  if (!view) return <Shell title="Calendário">{null}</Shell>;
  const inMonth = [...view.days.values()].filter((day) => day.date.slice(0, 7) === month);
  const entries = inMonth.flatMap((day) => day.entries);
  const workouts = entries.filter((entry) => entry.kind === 'workout');
  const done = workouts.filter((entry) => entry.status === 'completed');
  const planned = entries.filter((entry) => entry.kind === 'planned');
  const missed = entries.filter((entry) => entry.kind === 'absence');
  const minutes = Math.round(
    workouts.reduce((sum, entry) => sum + (entry.timesKnown ? entry.durationMs : 0), 0) / 60_000,
  );

  return (
    <Shell title="Calendário">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label="Mês anterior"
          onClick={() => go(-1)}
          className="inline-flex size-11 items-center justify-center rounded-[12px] border border-line-2 hover:bg-surface-2"
        >
          <ChevronLeft size={20} />
        </button>
        <h2 className="min-w-52 text-center font-condensed text-[26px]">
          {MONTH_NAMES[monthNumber - 1]} de {year}
        </h2>
        <button
          type="button"
          aria-label="Próximo mês"
          onClick={() => go(1)}
          className="inline-flex size-11 items-center justify-center rounded-[12px] border border-line-2 hover:bg-surface-2"
        >
          <ChevronRight size={20} />
        </button>
        {month !== today.slice(0, 7) && (
          <button
            type="button"
            onClick={() => setParams({}, { replace: true })}
            className="ml-2 text-[14.5px] font-semibold text-accent"
          >
            Voltar para hoje
          </button>
        )}
        <span className="ml-auto flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-text-muted">
          <Legend icon={<Check size={14} className="text-up" />}>feito</Legend>
          <Legend icon={<CircleDashed size={14} className="text-caution" />}>não concluído</Legend>
          <Legend icon={<CalendarClock size={14} className="text-accent" />}>programado</Legend>
          <Legend icon={<CalendarX2 size={14} className="text-danger" />}>falta</Legend>
        </span>
      </div>

      <div className="mb-4 grid grid-cols-4 gap-4">
        <Stat
          label="Treinos feitos"
          icon={<CalendarCheck2 size={19} className="text-up" />}
          foot={`${workouts.length - done.length} não concluídos`}
        >
          {done.length}
        </Stat>
        <Stat
          label="Tempo treinando"
          icon={<Clock size={19} className="text-accent" />}
          foot="no mês"
        >
          {minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`}
        </Stat>
        <Stat
          label="Programados"
          icon={<CalendarClock size={19} className="text-accent" />}
          foot="ainda neste mês"
        >
          {planned.length}
        </Stat>
        <Stat
          label="Faltas"
          icon={<CalendarX2 size={19} className="text-danger" />}
          foot="treinos não feitos"
        >
          {missed.length}
        </Stat>
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-7 border-b border-line-1 text-center text-[12.5px] font-semibold tracking-[0.1em] text-text-muted uppercase">
          {WEEKDAYS.map((day) => (
            <span key={day} className="py-2.5">
              {day}
            </span>
          ))}
        </div>
        {view.weeks.map((week) => (
          <div key={week[0]} className="grid grid-cols-7 border-b border-line-1 last:border-b-0">
            {week.map((date) => {
              const day = view.days.get(date);
              const out = date.slice(0, 7) !== month;
              const isToday = date === today;
              return (
                <div
                  key={date}
                  className={cn(
                    'flex min-h-28 min-w-0 flex-col gap-1 border-r border-line-1 p-1.5 last:border-r-0',
                    out && 'opacity-40',
                  )}
                >
                  <span
                    className={cn(
                      'ml-auto inline-flex size-7 items-center justify-center rounded-full text-[13.5px]',
                      isToday
                        ? 'bg-accent-fill font-semibold text-on-accent'
                        : 'text-text-secondary',
                    )}
                  >
                    {Number(date.slice(8))}
                  </span>
                  {day?.entries.map((entry, index) => (
                    <Entry key={index} entry={entry} />
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </Card>
    </Shell>
  );
}
