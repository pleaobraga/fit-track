import { Check, Clock, Flame, Gauge, Heart, HeartPulse, TrendingUp, Weight } from 'lucide-react';
import { useMemo, useState } from 'react';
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
import { workoutHeart, type WorkoutHeart } from '../data/heart';
import { workoutDetail, workoutsView, type WorkoutDetail } from '../data/views';
import { exerciseBandsFor, HeartChart, setBandsFor } from '../ui/HeartChart';
import { CardTitle, Stat } from '../ui/Stat';
import { SIDE_LIST, SidePane } from '../ui/SidePane';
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

const ZONE_VARS = [
  'var(--c-zone1)',
  'var(--c-zone2)',
  'var(--c-zone3)',
  'var(--c-zone4)',
  'var(--c-zone5)',
];
const WHOLE = 'whole';

function Zones({ minutes }: { minutes: number[] }) {
  const total = minutes.reduce((sum, value) => sum + value, 0) || 1;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-surface-0">
        {minutes.map((value, index) =>
          value > 0 ? (
            <span
              key={index}
              style={{ width: `${(value / total) * 100}%`, background: ZONE_VARS[index] }}
            />
          ) : null,
        )}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-text-secondary">
        {minutes.map((value, index) => (
          <li key={index} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: ZONE_VARS[index] }} />Z
            {index + 1} <span className="font-semibold text-text">{value} min</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HeartSection({ heart }: { heart: WorkoutHeart }) {
  const [chosen, setChosen] = useState(WHOLE);
  const exercise = heart.exercises.find((item) => item.exerciseId === chosen) ?? null;
  const first = exercise?.bands[0];
  const last = exercise?.bands.at(-1);
  return (
    <Card className="mt-4 px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <CardTitle icon={<HeartPulse size={18} className="text-danger" />}>
          Batimento no treino
        </CardTitle>
        {heart.average !== null && (
          <span className="flex items-center gap-1.5 text-[14px] text-text-muted">
            <Heart size={15} className="text-danger" />
            <span className="font-condensed text-[20px] text-text">{heart.average}</span> média
          </span>
        )}
        {heart.max !== null && (
          <span className="flex items-center gap-1.5 text-[14px] text-text-muted">
            <TrendingUp size={15} className="text-danger" />
            <span className="font-condensed text-[20px] text-text">{heart.max}</span> máximo
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[
          { key: WHOLE, label: 'Treino inteiro' },
          ...heart.exercises.map((item) => ({ key: item.exerciseId, label: item.name })),
        ].map((choice) => (
          <button
            key={choice.key}
            type="button"
            aria-pressed={chosen === choice.key}
            onClick={() => setChosen(choice.key)}
            className={cn(
              'h-9 max-w-60 truncate rounded-full border px-3.5 text-[13.5px] font-medium',
              chosen === choice.key
                ? 'border-accent bg-accent-surface text-text'
                : 'border-line-2 text-text-secondary hover:bg-surface-2',
            )}
          >
            {choice.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        <HeartChart
          label="Batimento ao longo do treino"
          samples={heart.samples}
          from={heart.from}
          to={heart.to}
          height={exercise ? 150 : 280}
          zones={heart.zones}
          bands={exerciseBandsFor(heart.blocks, exercise?.exerciseId ?? null, () => '').map(
            (band) => ({ ...band, label: undefined }),
          )}
          onBand={(key) => setChosen(key.split(':')[0] ?? WHOLE)}
        />
      </div>
      {exercise && first && last && (
        <div className="mt-5 border-t border-line-1 pt-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="text-[15px] font-semibold">{exercise.name}</span>
            {exercise.average !== null && (
              <span className="flex items-center gap-1.5 text-[13.5px] text-text-muted">
                <Heart size={14} className="text-danger" />{' '}
                <span className="font-semibold text-text">{exercise.average}</span> média nas séries
              </span>
            )}
            {exercise.peak !== null && (
              <span className="flex items-center gap-1.5 text-[13.5px] text-text-muted">
                <TrendingUp size={14} className="text-danger" />{' '}
                <span className="font-semibold text-text">{exercise.peak}</span> pico
              </span>
            )}
          </div>
          <div className="mt-4">
            <HeartChart
              label={`Batimento em ${exercise.name}`}
              samples={heart.samples}
              from={first.start - 15_000}
              to={last.end + 90_000}
              height={220}
              zones={heart.zones}
              bands={setBandsFor(
                exercise.bands,
                (band) =>
                  exercise.peaks[
                    exercise.bands.filter((item) => item.kind === 'work').indexOf(band)
                  ] ?? null,
              )}
            />
          </div>
        </div>
      )}
      {heart.zoneMinutes && (
        <div className="mt-5 border-t border-line-1 pt-4">
          <div className="mb-2.5 flex items-center gap-2 text-[14px] font-semibold">
            <Gauge size={16} className="text-accent" /> Tempo em cada zona
          </div>
          <Zones minutes={heart.zoneMinutes} />
        </div>
      )}
      <table className="mt-5 w-full border-t border-line-1 text-left text-[14px]">
        <thead className="text-[12.5px] text-text-muted">
          <tr>
            <th className="pt-3 pb-2 font-medium">Exercício</th>
            <th className="pt-3 pb-2 text-right font-medium">Em série</th>
            <th className="pt-3 pb-2 text-right font-medium">Média</th>
            <th className="pt-3 pb-2 text-right font-medium">Pico</th>
            <th className="pt-3 pb-2 pl-6 font-medium">Pico de cada série de trabalho</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line-1">
          {heart.exercises.map((item) => (
            <tr
              key={item.exerciseId}
              onClick={() => setChosen(item.exerciseId)}
              className={cn(
                'cursor-pointer hover:bg-surface-2',
                chosen === item.exerciseId && 'bg-surface-2',
              )}
            >
              <td className="py-2 pr-3">{item.name}</td>
              <td className="py-2 text-right whitespace-nowrap text-text-secondary">
                {formatSetTime(item.seconds)}
              </td>
              <td className="py-2 text-right font-condensed text-[17px]">{item.average ?? '—'}</td>
              <td className="py-2 text-right font-condensed text-[17px] text-danger">
                {item.peak ?? '—'}
              </td>
              <td className="py-2 pl-6">
                <span className="flex flex-wrap gap-1">
                  {item.peaks.map((peak, index) => (
                    <span
                      key={index}
                      className="inline-flex h-7 items-center rounded-[7px] bg-work-set-tile px-1.5 font-condensed text-[15px] text-work-set"
                    >
                      T{index + 1} · {peak ?? '—'}
                    </span>
                  ))}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function Detail({ detail }: { detail: WorkoutDetail }) {
  const { db } = useData();
  const { workout, activity } = detail;
  const heart = useMemo(
    () => (db && activity ? workoutHeart(db, workout, activity) : null),
    [db, workout, activity],
  );
  const parts = workoutTitleParts(workout);
  const note = durationNote(workout);
  const comparison = compareWork(detail.work, detail.previousWork, workout, detail.firstWhere);
  const date = formatLongDate(parseIsoDate(workout.date));
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="font-condensed text-[32px] leading-tight xl:text-[36px]">
              {parts.name}
            </h2>
            {parts.variation && <Tag>{parts.variation}</Tag>}
          </div>
          <p className="text-[15px] text-text-muted">
            {date}
            {note.firstLine && ` · ${note.firstLine}`}
          </p>
        </div>
        {workout.status === 'completed' ? (
          <span className="inline-flex h-8 flex-none items-center gap-1.5 rounded-[8px] bg-up-surface px-2.5 text-[14px] font-semibold text-up">
            <Check size={15} /> Feito
          </span>
        ) : (
          <span className="inline-flex h-8 flex-none items-center rounded-[8px] bg-caution-tile px-2.5 text-[14px] font-semibold whitespace-nowrap text-caution">
            Não concluído
          </span>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 2xl:grid-cols-4">
        <Stat
          label="Duração"
          icon={<Clock size={19} className="text-accent" />}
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
          icon={<Weight size={19} className="text-accent" />}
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
        {activity?.calories != null && (
          <Stat
            label="Calorias"
            icon={<Flame size={19} className="text-work-set" />}
            foot="do relógio"
          >
            {activity.calories}
            <span className="font-sans text-[14px] text-text-muted">kcal</span>
          </Stat>
        )}
        {activity?.averageHr != null && (
          <Stat
            label="Batimento médio"
            icon={<Heart size={19} className="text-danger" />}
            foot={activity.maxHr !== null ? `máximo de ${activity.maxHr} bpm` : 'do relógio'}
          >
            {activity.averageHr}
            <span className="font-sans text-[14px] text-text-muted">bpm</span>
          </Stat>
        )}
      </div>
      {heart && <HeartSection key={workout.id} heart={heart} />}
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
        <SidePane className="w-[270px] flex-none xl:w-[320px]">
          <div className="flex gap-2">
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
          <Card className={SIDE_LIST}>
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
        </SidePane>
        {detail ? (
          <Detail detail={detail} />
        ) : (
          <p className="text-text-muted">{id ? 'Este treino não está nos dados.' : ''}</p>
        )}
      </div>
    </Shell>
  );
}
