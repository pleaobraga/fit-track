import {
  CalendarX2,
  ChartLine,
  ChartColumnBig,
  Dumbbell,
  History,
  MapPin,
  Medal,
  Search,
  Timer,
  Trophy,
  Weight,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

import {
  loadTicks,
  monthLabels,
  secondsTicks,
  totalSecondsTicks,
  workTicks,
} from '@/domain/analysis/chartScale';
import { formatMax, formatTotal, setsLine, type EvolutionPoint } from '@/domain/analysis/evolution';
import { formatIsoDayMonth } from '@/domain/dates';
import { formatLoad } from '@/domain/load';
import type { Measure } from '@/domain/measure';
import { normalizeText } from '@/domain/text';
import { shortWeekday } from '@/domain/planning/calendar';

import { useData } from '../../app/DataProvider';
import { usePeriod } from '../../app/usePeriod';
import { exercisesView, exerciseView, loadDiff, type ExerciseInPeriod } from '../../data/analysis';
import { SIDE_LIST, SidePane } from '../../ui/SidePane';
import { Card } from '../../ui/Card';
import { BarChart, LineChart, workTick } from '../../ui/charts';
import { cn } from '../../ui/cn';
import { DiffText } from '../../ui/DiffText';
import { Segmented } from '../../ui/Segmented';
import { CardTitle, Empty, Stat } from '../../ui/Stat';
import { Tag } from '../../ui/Tag';
import { AnalysisLayout } from './AnalysisLayout';

function ExerciseList({
  items,
  selected,
}: {
  items: ExerciseInPeriod[];
  selected: string | undefined;
}) {
  const { withPeriod } = usePeriod();
  const [query, setQuery] = useState('');
  const shown = items.filter((item) => normalizeText(item.name).includes(normalizeText(query)));
  return (
    <SidePane>
      <label className="flex h-11 flex-none items-center gap-2 rounded-[12px] border border-line-1 bg-surface-0 px-3 text-text-muted focus-within:border-accent">
        <Search size={17} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar exercício"
          aria-label="Buscar exercício"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-text-faint"
        />
      </label>
      <Card className={`divide-y divide-line-1 ${SIDE_LIST}`}>
        {shown.length === 0 ? (
          <Empty icon={<CalendarX2 size={18} />}>
            {items.length === 0
              ? 'Nenhum exercício feito no período.'
              : 'Nenhum exercício com esse nome.'}
          </Empty>
        ) : (
          shown.map((item) => {
            const on = item.id === selected;
            return (
              <Link
                key={item.id}
                to={withPeriod(`/analises/exercicios/${item.id}`)}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-3 px-4 py-3 hover:bg-surface-2',
                  on &&
                    'bg-surface-2 before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent',
                )}
              >
                <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-surface-0">
                  {item.measure === 'time' ? (
                    <Timer size={17} className="text-accent" />
                  ) : (
                    <Dumbbell size={17} className="text-accent" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{item.name}</span>
                  <span className="block truncate text-[12.5px] text-text-muted">
                    {item.groupName} ·{' '}
                    {item.sessions === 1 ? '1 treino' : `${item.sessions} treinos`}
                  </span>
                </span>
                <span className="flex flex-col items-end">
                  {item.measure === 'reps' && item.best > 0 && (
                    <span className="font-condensed text-[18px] whitespace-nowrap">
                      {formatLoad(item.best)} kg
                    </span>
                  )}
                  <DiffText diff={item.change} className="text-[12.5px]" />
                </span>
              </Link>
            );
          })
        )}
      </Card>
    </SidePane>
  );
}

function pointDate(point: EvolutionPoint): string {
  return `${shortWeekday(point.date)}, ${formatIsoDayMonth(point.date)}`;
}

function Evolution({ id }: { id: string }) {
  const { db } = useData();
  const { period } = usePeriod();
  const [asked, setAsked] = useState<Measure | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const view = useMemo(
    () => (db ? exerciseView(db, id, period, asked) : null),
    [db, id, period, asked],
  );
  if (!view)
    return <Empty icon={<CalendarX2 size={18} />}>Este exercício não está nos dados.</Empty>;
  const { points, measure, exercise } = view;
  const reps = measure === 'reps';
  const best = points.reduce<EvolutionPoint | null>(
    (top, point) => (!top || point.maxValue > top.maxValue ? point : top),
    null,
  );
  const record = view.allPoints.reduce<EvolutionPoint | null>(
    (top, point) => (!top || point.maxValue > top.maxValue ? point : top),
    null,
  );
  const total = points.reduce((sum, point) => sum + point.total, 0);
  const first = points[0];
  const last = points.at(-1);
  const change =
    reps && first && last && first !== last ? loadDiff(last.maxValue - first.maxValue) : null;
  const labels = monthLabels(points.map((point) => point.date));
  const maxTicks = reps
    ? loadTicks(points.map((point) => point.maxValue))
    : secondsTicks(points.map((point) => point.maxValue));
  const totalTicks = reps
    ? workTicks(points.map((point) => point.total))
    : totalSecondsTicks(points.map((point) => point.total));
  const shortLabel = (point: EvolutionPoint, index: number) =>
    points.length <= 12 ? formatIsoDayMonth(point.date) : (labels[index] ?? null);
  return (
    <div className="@container min-w-0">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="font-condensed text-[30px] leading-9">{exercise.name}</h2>
        <Tag>{exercise.groupName}</Tag>
        {view.measures.length > 1 && (
          <span className="ml-auto">
            <Segmented
              label="Medida"
              value={measure}
              onChange={setAsked}
              options={[
                { value: 'reps', label: 'Carga', icon: <Weight size={15} /> },
                { value: 'time', label: 'Tempo', icon: <Timer size={15} /> },
              ]}
            />
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        <Stat
          label={reps ? 'Maior carga no período' : 'Série mais longa'}
          icon={<Trophy size={19} className="text-work-set" />}
          foot={best ? pointDate(best) : 'sem treino no período'}
        >
          {best ? formatMax(best.maxValue, measure) : '—'}
        </Stat>
        <Stat
          label="Recorde de sempre"
          icon={<Medal size={19} className="text-work-set" />}
          foot={record ? pointDate(record) : '—'}
        >
          {record ? formatMax(record.maxValue, measure) : '—'}
        </Stat>
        <Stat
          label={reps ? 'Evolução no período' : 'Treinos no período'}
          icon={<ChartLine size={19} className="text-accent" />}
          foot={
            first && last && first !== last
              ? `de ${formatIsoDayMonth(first.date)} a ${formatIsoDayMonth(last.date)}`
              : 'um treino só'
          }
        >
          {reps ? (
            change ? (
              <DiffText diff={change} />
            ) : first && last && first !== last ? (
              'igual'
            ) : (
              '—'
            )
          ) : (
            points.length
          )}
        </Stat>
        <Stat
          label={reps ? 'Trabalho no período' : 'Tempo no período'}
          icon={<Weight size={19} className="text-accent" />}
          foot={points.length === 1 ? '1 treino' : `${points.length} treinos`}
        >
          {formatTotal(total, measure)}
        </Stat>
      </div>

      {points.length === 0 ? (
        <Card className="mt-4">
          <Empty icon={<CalendarX2 size={18} />}>Nenhum treino deste exercício no período.</Empty>
        </Card>
      ) : (
        <>
          <div className="mt-4 grid gap-4 @3xl:grid-cols-2">
            <Card className="px-5 py-4">
              <CardTitle
                icon={<ChartLine size={18} className="text-accent" />}
                note="em cada treino"
              >
                {reps ? 'Maior carga' : 'Série mais longa'}
              </CardTitle>
              <div className="mt-6">
                <LineChart
                  points={points.map((point, index) => ({
                    key: point.workoutId,
                    label: shortLabel(point, index),
                    value: point.maxValue,
                    title: `${pointDate(point)}: ${formatMax(point.maxValue, measure)}${reps ? ` × ${point.companion}` : ''}`,
                  }))}
                  ticks={maxTicks}
                  tickLabel={(value) => formatMax(value, measure)}
                  selected={selected}
                  onSelect={setSelected}
                  valueOf={(point) => point.title.split(': ')[1]}
                />
              </div>
            </Card>
            <Card className="px-5 py-4">
              <CardTitle
                icon={<ChartColumnBig size={18} className="text-accent" />}
                note="em cada treino"
              >
                {reps ? 'Trabalho' : 'Tempo total'}
              </CardTitle>
              <div className="mt-6">
                <BarChart
                  height={240}
                  bars={points.map((point, index) => ({
                    key: point.workoutId,
                    label: shortLabel(point, index) ?? '',
                    value: point.total,
                    title: `${pointDate(point)}: ${formatTotal(point.total, measure)}`,
                  }))}
                  ticks={totalTicks}
                  tickLabel={(value) => (reps ? workTick(value) : formatTotal(value, measure))}
                  selected={selected}
                  onSelect={setSelected}
                />
              </div>
            </Card>
          </div>

          <div className="mt-6 mb-3 flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] text-text-muted uppercase">
            <History size={15} /> Treinos no período
          </div>
          <Card className="overflow-hidden">
            <table className="w-full text-left text-[14.5px]">
              <thead className="text-[12.5px] text-text-muted">
                <tr className="border-b border-line-1">
                  <th className="px-5 py-2.5 font-medium">Dia</th>
                  <th className="py-2.5 font-medium">Treino</th>
                  <th className="py-2.5 font-medium">Séries de trabalho</th>
                  <th className="py-2.5 text-right font-medium">
                    {reps ? 'Maior carga' : 'Mais longa'}
                  </th>
                  <th className="px-5 py-2.5 text-right font-medium">
                    {reps ? 'Trabalho' : 'Tempo'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-1">
                {[...points].reverse().map((point) => (
                  <tr
                    key={point.workoutId}
                    className={cn(
                      'hover:bg-surface-2',
                      selected === point.workoutId && 'bg-surface-2',
                    )}
                    onMouseEnter={() => setSelected(point.workoutId)}
                  >
                    <td className="px-5 py-2.5 whitespace-nowrap text-text-secondary">
                      {pointDate(point)}
                    </td>
                    <td className="py-2.5">
                      <Link
                        to={`/treinos/${point.workoutId}`}
                        className="flex items-center gap-2 hover:text-accent"
                      >
                        {point.titleParts.name}
                        {point.titleParts.variation && <Tag>{point.titleParts.variation}</Tag>}
                        {point.placeName && (
                          <span className="flex items-center gap-1 text-[12.5px] text-text-muted">
                            <MapPin size={13} />
                            {point.placeName}
                          </span>
                        )}
                      </Link>
                    </td>
                    <td className="py-2.5 font-condensed text-[16px] text-work-set">
                      {setsLine(point.workSets)}
                    </td>
                    <td className="py-2.5 text-right font-condensed text-[17px]">
                      {formatMax(point.maxValue, measure)}
                    </td>
                    <td className="px-5 py-2.5 text-right font-condensed text-[17px]">
                      {formatTotal(point.total, measure)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}

/** Análises › Exercícios: the exercises of the period and, beside them, the evolution of the one chosen. */
export function ExercisesPage() {
  const { db } = useData();
  const { id } = useParams();
  const { period } = usePeriod();
  const items = useMemo(() => (db ? exercisesView(db, period) : []), [db, period]);
  const shown = id ?? items[0]?.id;
  return (
    <AnalysisLayout>
      <div className="grid grid-cols-[280px_1fr] items-start gap-5 xl:grid-cols-[320px_1fr]">
        <ExerciseList items={items} selected={shown} />
        {shown ? (
          <Evolution key={shown} id={shown} />
        ) : (
          <Card>
            <Empty icon={<CalendarX2 size={18} />}>Nenhum exercício feito no período.</Empty>
          </Card>
        )}
      </div>
    </AnalysisLayout>
  );
}
