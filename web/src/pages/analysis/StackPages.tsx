import {
  CalendarX2,
  ChartColumnStacked,
  ClipboardList,
  History,
  MapPin,
  PersonStanding,
  Weight,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';

import { workTicks } from '@/domain/analysis/chartScale';
import { shortDate } from '@/domain/analysis/stackedEvolution';
import { formatWork } from '@/domain/analysis/work';
import { setCountText } from '@/domain/analysis/weekVolume';
import { formatIsoDayMonth } from '@/domain/dates';
import { shortWeekday } from '@/domain/planning/calendar';
import { THEMES } from '@/theme/themes';

import { useData } from '../../app/DataProvider';
import { usePeriod } from '../../app/usePeriod';
import {
  groupView,
  routinesView,
  routineView,
  summaryView,
  type StackView,
} from '../../data/analysis';
import { SIDE_LIST, SidePane } from '../../ui/SidePane';
import { Card } from '../../ui/Card';
import { StackedBars, workTick } from '../../ui/charts';
import { cn } from '../../ui/cn';
import { DiffText } from '../../ui/DiffText';
import { CardTitle, Empty, Stat } from '../../ui/Stat';
import { Tag } from '../../ui/Tag';
import { AnalysisLayout } from './AnalysisLayout';

const COLORS = THEMES.ocean.colors.combinations.map((item) => item.color);

function ChoiceList({ children }: { children: ReactNode }) {
  return (
    <SidePane>
      <Card className={`divide-y divide-line-1 ${SIDE_LIST}`}>{children}</Card>
    </SidePane>
  );
}

function Choice({
  to,
  on,
  icon,
  title,
  sub,
  right,
}: {
  to: string;
  on: boolean;
  icon: ReactNode;
  title: string;
  sub: string;
  right?: ReactNode;
}) {
  return (
    <Link
      to={to}
      aria-current={on ? 'page' : undefined}
      className={cn(
        'relative flex items-center gap-3 px-4 py-3 hover:bg-surface-2',
        on &&
          'bg-surface-2 before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent',
      )}
    >
      <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-surface-0">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{title}</span>
        <span className="block truncate text-[12.5px] text-text-muted">{sub}</span>
      </span>
      {right}
    </Link>
  );
}

/** The work of each workout, split into parts, and the workouts under it. */
function StackDetail({ view, by }: { view: StackView; by: 'group' | 'exercise' }) {
  const [selected, setSelected] = useState<string | null>(null);
  const total = view.points.reduce((sum, point) => sum + point.total, 0);
  const best = view.points.reduce((top, point) => Math.max(top, point.total), 0);
  const first = view.points[0];
  const last = view.points.at(-1);
  const ticks = workTicks(view.points.map((point) => point.total));
  const byId = new Map(view.workouts.map((workout) => [workout.workoutId, workout]));
  return (
    <div className="min-w-0">
      <h2 className="mb-4 font-condensed text-[30px] leading-9">{view.name}</h2>
      <div className="grid grid-cols-3 gap-3">
        <Stat
          label="Trabalho no período"
          icon={<Weight size={19} className="text-accent" />}
          foot={view.points.length === 1 ? '1 treino' : `${view.points.length} treinos`}
        >
          {formatWork(total)}
        </Stat>
        <Stat
          label="Maior treino"
          icon={<ChartColumnStacked size={19} className="text-work-set" />}
          foot="o trabalho de um treino só"
        >
          {formatWork(best)}
        </Stat>
        <Stat
          label="Último contra o primeiro"
          icon={<History size={19} className="text-accent" />}
          foot={
            first && last && first !== last
              ? `${formatIsoDayMonth(first.date)} → ${formatIsoDayMonth(last.date)}`
              : 'um treino só'
          }
        >
          {first && last && first !== last ? (
            <DiffText diff={{ ...diffOf(last.total - first.total) }} />
          ) : (
            '—'
          )}
        </Stat>
      </div>
      {view.points.length === 0 ? (
        <Card className="mt-4">
          <Empty icon={<CalendarX2 size={18} />}>Nenhum treino no período.</Empty>
        </Card>
      ) : (
        <>
          <Card className="mt-4 px-5 py-4">
            <CardTitle
              icon={<ChartColumnStacked size={18} className="text-accent" />}
              note={
                by === 'exercise'
                  ? 'de cada treino, por exercício'
                  : 'de cada treino, por grupo muscular'
              }
            >
              Trabalho
            </CardTitle>
            <div className="mt-6">
              <StackedBars
                bars={view.points.map((point) => ({
                  key: point.workoutId,
                  label: shortDate(point.date),
                  parts: point.parts,
                  total: point.total,
                  title: `${shortWeekday(point.date)}, ${formatIsoDayMonth(point.date)}: ${formatWork(point.total)}`,
                }))}
                order={view.keys}
                colors={COLORS}
                ticks={ticks}
                tickLabel={workTick}
                selected={selected}
                onSelect={(key) => setSelected((current) => (current === key ? null : key))}
              />
            </div>
          </Card>
          <div className="mt-6 mb-3 flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] text-text-muted uppercase">
            <History size={15} /> Treinos no período
          </div>
          <Card className="divide-y divide-line-1 overflow-hidden">
            {[...view.points].reverse().map((point) => {
              const workout = byId.get(point.workoutId);
              return (
                <Link
                  key={point.workoutId}
                  to={`/treinos/${point.workoutId}`}
                  onMouseEnter={() => setSelected(point.workoutId)}
                  className={cn(
                    'flex items-center gap-4 px-5 py-3 hover:bg-surface-2',
                    selected === point.workoutId && 'bg-surface-2',
                  )}
                >
                  <span className="w-28 text-[14px] text-text-secondary">
                    {shortWeekday(point.date)}, {formatIsoDayMonth(point.date)}
                  </span>
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    {workout?.titleParts.name}
                    {workout?.titleParts.variation && <Tag>{workout.titleParts.variation}</Tag>}
                    {workout?.placeName && (
                      <span className="flex items-center gap-1 text-[12.5px] text-text-muted">
                        <MapPin size={13} /> {workout.placeName}
                      </span>
                    )}
                  </span>
                  <span className="flex gap-1">
                    {view.keys.map((part, index) =>
                      (point.parts.get(part.key) ?? 0) > 0 ? (
                        <span
                          key={part.key}
                          title={part.label}
                          className="size-2.5 rounded-full"
                          style={{ background: COLORS[index % COLORS.length] }}
                        />
                      ) : null,
                    )}
                  </span>
                  <DiffText diff={point.diff} className="w-24 text-right text-[13px]" />
                  <span className="w-24 text-right font-condensed text-[18px]">
                    {formatWork(point.total)}
                  </span>
                </Link>
              );
            })}
          </Card>
        </>
      )}
    </div>
  );
}

function diffOf(deltaWork: number) {
  const kilos = Math.round(Math.abs(deltaWork) / 1000);
  if (kilos === 0) return { direction: 'same' as const, text: '', spoken: 'igual' };
  const text = `${kilos.toLocaleString('pt-BR')} kg`;
  return { direction: deltaWork > 0 ? ('up' as const) : ('down' as const), text, spoken: text };
}

/** Análises › Grupos musculares: the groups of the period and the work of the chosen one, by exercise. */
export function GroupsPage() {
  const { db } = useData();
  const { id } = useParams();
  const { period, today, withPeriod } = usePeriod();
  const groups = useMemo(
    () => (db ? summaryView(db, period, today).volume.groups : []),
    [db, period, today],
  );
  const chosen = groups.find((group) => group.groupId === id) ?? groups[0];
  const view = useMemo(
    () => (db && chosen ? groupView(db, chosen.groupId, chosen.name, period) : null),
    [db, chosen, period],
  );
  return (
    <AnalysisLayout>
      <div className="grid grid-cols-[260px_1fr] items-start gap-5 xl:grid-cols-[300px_1fr]">
        <ChoiceList>
          {groups.length === 0 ? (
            <Empty icon={<CalendarX2 size={18} />}>Nenhum grupo treinado no período.</Empty>
          ) : (
            groups.map((group) => (
              <Choice
                key={group.groupId}
                to={withPeriod(`/analises/grupos/${group.groupId}`)}
                on={group.groupId === chosen?.groupId}
                icon={<PersonStanding size={17} className="text-accent" />}
                title={group.name}
                sub={`${setCountText(group.sets)} · ${formatWork(group.work)}`}
                right={<DiffText diff={group.diff} className="text-[12.5px]" />}
              />
            ))
          )}
        </ChoiceList>
        {view ? (
          <StackDetail view={view} by="exercise" />
        ) : (
          <Card>
            <Empty icon={<CalendarX2 size={18} />}>Escolha um grupo muscular.</Empty>
          </Card>
        )}
      </div>
    </AnalysisLayout>
  );
}

/** Análises › Fichas: each variation of each routine and the work of its workouts, by muscle group. */
export function RoutinesPage() {
  const { db } = useData();
  const { id } = useParams();
  const { period, withPeriod } = usePeriod();
  const routines = useMemo(() => (db ? routinesView(db) : []), [db]);
  const choices = routines.flatMap((routine) =>
    (routine.variations.length > 0 ? routine.variations : ['']).map((label, index) => ({
      key: `${routine.id}:${index}`,
      routine,
      index,
      // A routine with one variation shows only its name.
      label: routine.variations.length > 1 ? label : '',
    })),
  );
  const chosen = choices.find((choice) => choice.key === id) ?? choices[0];
  // The compiler memoizes this; `chosen` is a new object on every render.
  const view = db && chosen ? routineView(db, chosen.routine, chosen.index, period) : null;
  return (
    <AnalysisLayout>
      <div className="grid grid-cols-[260px_1fr] items-start gap-5 xl:grid-cols-[300px_1fr]">
        <ChoiceList>
          {choices.length === 0 ? (
            <Empty icon={<CalendarX2 size={18} />}>Nenhuma ficha com treino ainda.</Empty>
          ) : (
            choices.map((choice) => (
              <Choice
                key={choice.key}
                to={withPeriod(`/analises/fichas/${choice.key}`)}
                on={choice.key === chosen?.key}
                icon={<ClipboardList size={17} className="text-accent" />}
                title={choice.routine.name}
                sub={
                  choice.label
                    ? `variação ${choice.label}`
                    : choice.routine.workoutCount === 1
                      ? '1 treino'
                      : `${choice.routine.workoutCount} treinos`
                }
              />
            ))
          )}
        </ChoiceList>
        {view ? (
          <StackDetail view={view} by="group" />
        ) : (
          <Card>
            <Empty icon={<CalendarX2 size={18} />}>Escolha uma ficha.</Empty>
          </Card>
        )}
      </div>
    </AnalysisLayout>
  );
}
