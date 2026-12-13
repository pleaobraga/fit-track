import { Check, Flame, Heart } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Navigate, useParams } from 'react-router';

import type { HistoryFilter, HistoryItem } from '@/db/repositories/workoutQueries';
import { durationNote } from '@/domain/analysis/durationNote';
import { compareWork, formatWork } from '@/domain/analysis/work';
import { formatIsoDayMonth, formatLongDate, MONTH_NAMES, parseIsoDate } from '@/domain/dates';
import { formatLoad } from '@/domain/load';
import { formatSetTime } from '@/domain/measure';
import { workoutTitleParts } from '@/domain/workouts/titles';
import type { WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

import { useData } from '../app/DataProvider';
import { Shell } from '../app/Shell';
import { minutesText } from '../app/format';
import { workoutDetail, workoutsView, type WorkoutDetail } from '../data/views';
import { Card } from '../ui/Card';
import { cn } from '../ui/cn';
import { DiffText } from '../ui/DiffText';
import { Tag } from '../ui/Tag';
import { WorkoutRow } from './WorkoutRow';

const FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'completed', label: 'Concluídos' },
  { value: 'incomplete', label: 'Não concluídos' },
];

/** The workouts by month, newest first: "DEZEMBRO DE 2026". */
function byMonth(items: HistoryItem[]): [string, HistoryItem[]][] {
  const months = new Map<string, HistoryItem[]>();
  for (const item of items) {
    const key = item.date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), item]);
  }
  return [...months].map(([key, list]) => [
    `${MONTH_NAMES[Number(key.slice(5)) - 1]} de ${key.slice(0, 4)}`,
    list,
  ]);
}

function SetChip({ set }: { set: WorkoutSet }) {
  const warmup = set.kind === 'warmup';
  const value =
    set.measure === 'time' ? (
      formatSetTime(set.seconds ?? 0)
    ) : (
      <>
        {formatLoad(set.loadGrams ?? 0)}
        <span className="mx-0.5 text-[11px] opacity-60">×</span>
        {set.reps ?? 0}
      </>
    );
  return (
    <span
      className={cn(
        'inline-flex h-8 items-center rounded-[8px] px-2 font-condensed text-[17px] whitespace-nowrap',
        warmup ? 'bg-warmup-set-tile text-warmup-set' : 'bg-work-set-tile text-work-set',
      )}
    >
      {value}
    </span>
  );
}

const done = (set: WorkoutSet) => set.completedAt !== null;
const dash = <span className="text-text-faint">—</span>;

function SetsTable({ detail }: { detail: WorkoutDetail }) {
  const exercises = detail.workout.exercises;
  const columns = Math.max(
    1,
    ...exercises.map((exercise) => exercise.sets.filter((set) => set.kind === 'work').length),
  );
  const previousDate = detail.previous ? formatIsoDayMonth(detail.previous.date) : null;
  const workOf = new Map(detail.byExercise.map((item) => [item.id, item.work]));
  const row = (exercise: WorkoutExercise) => {
    const warmups = exercise.sets.filter((set) => set.kind === 'warmup' && done(set));
    const work = exercise.sets.filter((set) => set.kind === 'work');
    return (
      <tr key={exercise.id} className="border-t border-line-1">
        <td className="py-2.5 pr-3 text-[15px]">
          {exercise.exerciseName}
          {exercise.skipped && <span className="ml-2 text-[13px] text-text-muted">pulado</span>}
        </td>
        <td className="px-1.5">
          <span className="flex flex-wrap gap-1">
            {warmups.length ? warmups.map((set) => <SetChip key={set.id} set={set} />) : dash}
          </span>
        </td>
        {Array.from({ length: columns }, (_, index) => {
          const set = work[index];
          return (
            <td key={index} className="px-1.5">
              {set && done(set) ? <SetChip set={set} /> : dash}
            </td>
          );
        })}
        <td className="pl-3 text-right font-condensed text-[18px] whitespace-nowrap">
          {formatWork(workOf.get(exercise.id) ?? 0)}
        </td>
        {previousDate && (
          <td className="pl-3 text-right text-[14px] whitespace-nowrap">
            <DiffText diff={detail.exerciseDiffs.get(exercise.id) ?? null} unit={false} />
          </td>
        )}
      </tr>
    );
  };
  return (
    <Card className="overflow-x-auto px-5 py-4">
      <div className="text-[16px] font-semibold">
        Séries deste treino{' '}
        <span className="ml-1 text-[13px] font-normal text-text-muted">
          carga × repetições · <span className="text-warmup-set">aquecimento</span> ·{' '}
          <span className="text-work-set">trabalho</span>
        </span>
      </div>
      <table className="mt-3 w-full border-collapse">
        <thead>
          <tr className="text-left text-[13px] text-text-muted">
            <th className="pb-2 font-medium">Exercício</th>
            <th className="px-1.5 pb-2 font-medium">Aquec.</th>
            {Array.from({ length: columns }, (_, index) => (
              <th key={index} className="px-1.5 pb-2 font-medium">
                {index + 1}ª
              </th>
            ))}
            <th className="pb-2 pl-3 text-right font-medium">Trabalho</th>
            {previousDate && (
              <th className="pb-2 pl-3 text-right font-medium">vs {previousDate}</th>
            )}
          </tr>
        </thead>
        <tbody>{exercises.map(row)}</tbody>
      </table>
    </Card>
  );
}

function Stat({ label, children, foot }: { label: string; children: ReactNode; foot: ReactNode }) {
  return (
    <Card className="min-w-0 flex-1 px-5 py-4">
      <div className="text-[14px] text-text-muted">{label}</div>
      <div className="mt-1 flex items-baseline gap-2 font-condensed text-[32px] leading-10">
        {children}
      </div>
      <div className="mt-1 text-[14px] text-text-muted">{foot}</div>
    </Card>
  );
}

function Detail({ detail }: { detail: WorkoutDetail }) {
  const { workout, activity } = detail;
  const parts = workoutTitleParts(workout);
  const note = durationNote(workout);
  const comparison = compareWork(detail.work, detail.previousWork, workout, detail.firstWhere);
  const date = formatLongDate(parseIsoDate(workout.date));
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="font-condensed text-[36px] leading-tight">{parts.name}</h2>
            {parts.variation && <Tag>{parts.variation}</Tag>}
          </div>
          <p className="text-[15px] text-text-muted">
            {date}
            {note.firstLine && ` · ${note.firstLine}`}
          </p>
        </div>
        {workout.status === 'completed' ? (
          <span className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-up-surface px-2.5 text-[14px] font-semibold text-up">
            <Check size={15} /> Feito
          </span>
        ) : (
          <span className="inline-flex h-8 items-center rounded-[8px] bg-caution-tile px-2.5 text-[14px] font-semibold text-caution">
            Não concluído
          </span>
        )}
      </div>
      <div className="mt-4 flex gap-4">
        <Stat
          label="Duração"
          foot={
            <>
              {note.lead && (
                <span className={note.lead.direction === 'up' ? 'text-danger' : 'text-up'}>
                  {note.lead.text}{' '}
                </span>
              )}
              {note.rest}
            </>
          }
        >
          {workout.timesKnown ? minutesText(workout.elapsedMs) : '—'}
        </Stat>
        <Stat
          label="Trabalho total"
          foot={
            comparison.lead && detail.previous ? (
              <>
                <span
                  className={cn(
                    'font-semibold',
                    comparison.lead.direction === 'up' ? 'text-up' : 'text-danger',
                  )}
                >
                  {comparison.lead.direction === 'up' ? '▲' : '▼'}{' '}
                  {comparison.lead.text.replace(/ a (mais|menos)$/, '')}
                </span>{' '}
                sobre {formatIsoDayMonth(detail.previous.date)}
              </>
            ) : (
              comparison.rest
            )
          }
        >
          {formatWork(detail.work)}
        </Stat>
        {activity && (activity.calories !== null || activity.averageHr !== null) && (
          <Stat
            label="Do relógio"
            foot={activity.maxHr !== null ? `máximo de ${activity.maxHr} bpm` : ''}
          >
            {activity.calories !== null && (
              <span className="flex items-baseline gap-1">
                <Flame size={18} className="self-center text-work-set" />
                {activity.calories}
                <span className="font-sans text-[14px] text-text-muted">kcal</span>
              </span>
            )}
            {activity.averageHr !== null && (
              <span className="ml-3 flex items-baseline gap-1">
                <Heart size={18} className="self-center text-danger" />
                {activity.averageHr}
                <span className="font-sans text-[14px] text-text-muted">bpm</span>
              </span>
            )}
          </Stat>
        )}
      </div>
      <div className="mt-4">
        <SetsTable detail={detail} />
      </div>
    </div>
  );
}

/** Treinos (mockup 282): every ended workout with the app's filters, and the one chosen beside it. */
export function WorkoutsPage() {
  const { db } = useData();
  const { id } = useParams();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const items = useMemo(() => (db ? workoutsView(db, filter) : []), [db, filter]);
  const detail = useMemo(() => (db && id ? workoutDetail(db, id) : null), [db, id]);
  if (!id && items[0]) return <Navigate to={`/treinos/${items[0].id}`} replace />;
  return (
    <Shell title="Treinos">
      <div className="flex items-start gap-6">
        <div className="w-[320px] flex-none">
          <div className="mb-3 flex gap-2">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                aria-pressed={filter === option.value}
                className={cn(
                  'h-11 rounded-full border px-4 text-[14px] font-medium',
                  filter === option.value
                    ? 'border-accent bg-accent-surface text-text'
                    : 'border-line-2 text-text-secondary hover:bg-surface-2',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <Card className="overflow-hidden">
            {items.length === 0 && (
              <p className="px-4 py-4 text-[14px] text-text-muted">Nenhum treino aqui.</p>
            )}
            {byMonth(items).map(([month, list]) => (
              <div key={month}>
                <div className="px-4 pt-3 pb-1.5 text-[12.5px] font-semibold tracking-[0.12em] text-text-muted uppercase">
                  {month}
                </div>
                <div className="divide-y divide-line-1">
                  {list.map((item) => (
                    <WorkoutRow key={item.id} item={item} selected={item.id === id} compact />
                  ))}
                </div>
              </div>
            ))}
          </Card>
        </div>
        {detail ? (
          <Detail detail={detail} />
        ) : (
          <p className="text-text-muted">{id ? 'Este treino não está nos dados.' : ''}</p>
        )}
      </div>
    </Shell>
  );
}
