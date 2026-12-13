import {
  Archive,
  CalendarSync,
  ChartColumnStacked,
  ClipboardList,
  Dumbbell,
  Layers,
  Link2,
  Timer,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

import { formatLoad } from '@/domain/load';
import { formatSetTime } from '@/domain/measure';
import { draftVariationLabels } from '@/domain/routines/recurrence';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';

import { useData } from '../app/DataProvider';
import { Shell } from '../app/Shell';
import { routinesCatalog, type RoutineCard } from '../data/catalog';
import { SIDE_LIST, SidePane } from '../ui/SidePane';
import { Card } from '../ui/Card';
import { cn } from '../ui/cn';
import { Segmented } from '../ui/Segmented';
import { Empty } from '../ui/Stat';

function PlannedChip({ set, measure }: { set: SetDraft; measure: 'reps' | 'time' }) {
  const warmup = set.kind === 'warmup';
  const load = set.loadGrams !== null && set.loadGrams > 0 ? formatLoad(set.loadGrams) : null;
  const value =
    measure === 'time'
      ? `${load ? `${load} kg × ` : ''}${set.seconds != null ? formatSetTime(set.seconds) : '—'}`
      : `${load ?? '—'} × ${set.reps ?? '—'}`;
  return (
    <span
      className={cn(
        'inline-flex h-8 items-center gap-1 rounded-[8px] px-2 font-condensed text-[17px] whitespace-nowrap',
        warmup ? 'bg-warmup-set-tile text-warmup-set' : 'bg-work-set-tile text-work-set',
      )}
    >
      {value}
      {set.technique && (
        <span className="font-sans text-[11px] font-semibold opacity-80">técnica</span>
      )}
    </span>
  );
}

function ExerciseRow({ exercise }: { exercise: RoutineExerciseDraft }) {
  const measure = exercise.measure ?? 'reps';
  return (
    <li className="border-t border-line-1 py-3">
      <div className="flex items-start gap-3">
        <span className="flex size-8 flex-none items-center justify-center rounded-[9px] bg-surface-0">
          {measure === 'time' ? (
            <Timer size={16} className="text-accent" />
          ) : (
            <Dumbbell size={16} className="text-accent" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 text-[15px] font-medium">
            <Link to={`/exercicios/${exercise.exerciseId}`} className="hover:text-accent">
              {exercise.exerciseName}
            </Link>
            {exercise.group && (
              <span className="inline-flex items-center gap-1 rounded-[6px] bg-accent-tile px-1.5 text-[12px] font-semibold text-accent">
                <Link2 size={12} /> grupo
              </span>
            )}
          </span>
          <span className="block text-[12.5px] text-text-muted">
            {exercise.groupName}
            {exercise.loadType === 'per_side' && ' · carga de cada lado'}
            {' · '}
            {exercise.sets.filter((set) => set.kind === 'work').length} de trabalho
          </span>
          <span className="mt-2 flex flex-wrap gap-1.5">
            {exercise.sets.map((set, index) => (
              <PlannedChip key={index} set={set} measure={measure} />
            ))}
          </span>
        </span>
      </div>
    </li>
  );
}

function RoutineDetail({ routine }: { routine: RoutineCard }) {
  const [variation, setVariation] = useState(0);
  const draft = routine.draft;
  if (!draft)
    return <Empty icon={<ClipboardList size={18} />}>Esta ficha não pôde ser lida.</Empty>;
  const labels = draftVariationLabels(draft);
  const current = draft.variations[variation] ?? draft.variations[0];
  const exercises = current?.exercises ?? [];
  const sets = exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.kind === 'work').length,
    0,
  );
  return (
    <div className="min-w-0">
      <div className="flex items-start gap-3">
        <h2 className="min-w-0 font-condensed text-[32px] leading-10">{draft.name}</h2>
        {routine.archivedAt !== null && (
          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-surface-2 px-2.5 py-1 text-[13px] text-text-muted">
            <Archive size={14} /> arquivada
          </span>
        )}
        <Link
          to={`/analises/fichas/${routine.id}:${variation}`}
          className="ml-auto inline-flex h-10 flex-none items-center gap-2 rounded-[12px] border border-line-2 px-3.5 text-[14px] font-semibold text-accent hover:bg-surface-2"
        >
          <ChartColumnStacked size={16} /> Ver nas análises
        </Link>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-text-muted">
        <span className="flex items-center gap-1.5">
          <CalendarSync size={15} className="text-accent" /> {routine.recurrenceText}
        </span>
        <span className="flex items-center gap-1.5">
          <Dumbbell size={15} className="text-accent" />{' '}
          {routine.workoutCount === 1 ? '1 treino feito' : `${routine.workoutCount} treinos feitos`}
        </span>
        {draft.restSeconds !== null && (
          <span className="flex items-center gap-1.5">
            <Timer size={15} className="text-accent" /> {formatSetTime(draft.restSeconds)} de
            descanso
          </span>
        )}
      </div>
      {labels.length > 1 && (
        <div className="mt-4">
          <Segmented
            label="Variação"
            value={String(variation)}
            onChange={(value) => setVariation(Number(value))}
            options={labels.map((label, index) => ({
              value: String(index),
              label,
              icon: <Layers size={15} />,
            }))}
          />
        </div>
      )}
      <Card className="mt-4 px-5 py-2">
        <div className="flex items-center gap-2 py-2 text-[14px] text-text-muted">
          <span className="font-semibold text-text">{exercises.length} exercícios</span> · {sets}{' '}
          séries de trabalho · <span className="text-warmup-set">aquecimento</span> ·{' '}
          <span className="text-work-set">trabalho</span>
        </div>
        <ul>
          {exercises.map((exercise, index) => (
            <ExerciseRow key={`${exercise.exerciseId}-${index}`} exercise={exercise} />
          ))}
        </ul>
      </Card>
    </div>
  );
}

/** Fichas: every routine, and the chosen one with each variation's exercises and planned sets. */
export function RoutinesCatalogPage() {
  const { db } = useData();
  const { id } = useParams();
  const routines = useMemo(() => (db ? routinesCatalog(db) : []), [db]);
  const chosen = routines.find((routine) => routine.id === id) ?? routines[0];
  return (
    <Shell title="Fichas">
      <div className="grid grid-cols-[260px_1fr] items-start gap-5 xl:grid-cols-[300px_1fr]">
        <SidePane>
          <Card className={`divide-y divide-line-1 ${SIDE_LIST}`}>
            {routines.length === 0 ? (
              <Empty icon={<ClipboardList size={18} />}>Nenhuma ficha ainda.</Empty>
            ) : (
              routines.map((routine) => {
                const on = routine.id === chosen?.id;
                return (
                  <Link
                    key={routine.id}
                    to={`/fichas/${routine.id}`}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'relative flex items-center gap-3 px-4 py-3 hover:bg-surface-2',
                      on &&
                        'bg-surface-2 before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent',
                      routine.archivedAt !== null && 'opacity-60',
                    )}
                  >
                    <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-surface-0">
                      {routine.archivedAt !== null ? (
                        <Archive size={17} className="text-text-muted" />
                      ) : (
                        <ClipboardList size={17} className="text-accent" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{routine.name}</span>
                      <span className="block truncate text-[12.5px] text-text-muted">
                        {routine.variationLabels.length > 1
                          ? `${routine.variationLabels.length} variações · `
                          : ''}
                        {routine.recurrenceText}
                      </span>
                    </span>
                  </Link>
                );
              })
            )}
          </Card>
        </SidePane>
        {chosen ? <RoutineDetail key={chosen.id} routine={chosen} /> : null}
      </div>
    </Shell>
  );
}
