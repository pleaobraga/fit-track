import {
  CalendarX2,
  ChartColumnBig,
  Dumbbell,
  ListChecks,
  PersonStanding,
  Timer,
  Weight,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { workTicks } from '@/domain/analysis/chartScale';
import { formatWork } from '@/domain/analysis/work';
import { setCountText } from '@/domain/analysis/weekVolume';
import { formatSetTime } from '@/domain/measure';

import { useData } from '../../app/DataProvider';
import { usePeriod } from '../../app/usePeriod';
import { summaryView } from '../../data/analysis';
import { previousLabel } from '../../data/period';
import { Card } from '../../ui/Card';
import { BarChart, workTick } from '../../ui/charts';
import { DiffText } from '../../ui/DiffText';
import { CardTitle, Empty, SectionTitle, Stat } from '../../ui/Stat';
import { WorkoutRow } from '../WorkoutRow';
import { AnalysisLayout } from './AnalysisLayout';

const BUCKET_NOTE = { week: 'por dia', month: 'por dia', year: 'por mês', all: 'por mês' } as const;

/** Análises › Resumo: the work of the period, by day or month and by muscle group, and its workouts. */
export function SummaryPage() {
  const { db } = useData();
  const { period, today, withPeriod } = usePeriod();
  const view = useMemo(() => (db ? summaryView(db, period, today) : null), [db, period, today]);
  if (!view) return <AnalysisLayout>{null}</AnalysisLayout>;
  const { volume } = view;
  const against = previousLabel(period);
  const versus = (diff: Parameters<typeof DiffText>[0]['diff']) =>
    diff && diff.direction !== 'same' && against ? (
      <>
        <DiffText diff={diff} /> sobre {against}
      </>
    ) : against ? (
      diff ? (
        `igual a ${against}`
      ) : (
        `nada para comparar em ${against}`
      )
    ) : (
      'desde o primeiro treino'
    );
  const ticks = workTicks(view.buckets.map((bucket) => bucket.work));
  return (
    <AnalysisLayout>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat
          label="Trabalho"
          icon={<Weight size={20} className="text-accent" />}
          foot={versus(volume.diff)}
        >
          {formatWork(volume.work)}
        </Stat>
        <Stat
          label="Treinos"
          icon={<Dumbbell size={20} className="text-accent" />}
          foot={
            view.workouts.length === 0
              ? 'nenhum no período'
              : `${view.workouts.filter((item) => item.status === 'completed').length} concluídos`
          }
        >
          {view.workouts.length}
        </Stat>
        <Stat
          label="Séries de trabalho"
          icon={<ListChecks size={20} className="text-work-set" />}
          foot={`${volume.groups.length + volume.timedGroups.length} grupos musculares`}
        >
          {volume.setCount}
        </Stat>
        <Stat
          label="Tempo treinando"
          icon={<Timer size={20} className="text-accent" />}
          foot={versus(view.minutesDiff)}
        >
          {view.minutes >= 60
            ? `${Math.floor(view.minutes / 60)} h ${view.minutes % 60} min`
            : `${view.minutes} min`}
        </Stat>
      </div>

      <div className="mt-4 grid grid-cols-[1.5fr_1fr] gap-4">
        {period.kind === 'day' ? (
          <Card className="px-5 py-4">
            <CardTitle icon={<Dumbbell size={18} className="text-accent" />}>
              Treinos do dia
            </CardTitle>
            <div className="mt-3 divide-y divide-line-1 overflow-hidden rounded-[12px] border border-line-1">
              {view.workouts.length === 0 ? (
                <Empty icon={<CalendarX2 size={18} />}>Nenhum treino neste dia.</Empty>
              ) : (
                view.workouts.map((item) => <WorkoutRow key={item.id} item={item} />)
              )}
            </div>
          </Card>
        ) : (
          <Card className="px-5 py-4">
            <CardTitle
              icon={<ChartColumnBig size={18} className="text-accent" />}
              note={BUCKET_NOTE[period.kind]}
            >
              Trabalho
            </CardTitle>
            <div className="mt-5">
              {view.buckets.length === 0 ? (
                <Empty icon={<CalendarX2 size={18} />}>Nenhum treino ainda.</Empty>
              ) : (
                <BarChart
                  ticks={ticks}
                  tickLabel={workTick}
                  height={300}
                  bars={view.buckets.map((bucket) => ({
                    key: bucket.key,
                    label: bucket.label,
                    value: bucket.work,
                    title: `${bucket.label}: ${formatWork(bucket.work)}`,
                    strong: bucket.from <= today && bucket.to >= today,
                  }))}
                />
              )}
            </div>
          </Card>
        )}

        <Card className="px-5 py-4">
          <CardTitle icon={<PersonStanding size={18} className="text-accent" />} note="no período">
            Por grupo muscular
          </CardTitle>
          {volume.groups.length === 0 && volume.timedGroups.length === 0 ? (
            <Empty icon={<CalendarX2 size={18} />}>Nenhuma série de trabalho no período.</Empty>
          ) : (
            <ul className="mt-3 space-y-3">
              {volume.groups.slice(0, 6).map((group) => (
                <li key={group.groupId}>
                  <Link
                    to={withPeriod(`/analises/grupos/${group.groupId}`)}
                    className="block rounded-[10px] px-2 py-1 -mx-2 hover:bg-surface-2"
                  >
                    <div className="flex justify-between text-[15px]">
                      <span>{group.name}</span>
                      <span className="font-semibold">{formatWork(group.work)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line-2">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${group.fraction * 100}%` }}
                      />
                    </div>
                    <div className="mt-1 flex justify-between text-[12.5px] text-text-muted">
                      <span>{setCountText(group.sets)}</span>
                      <DiffText diff={group.diff} className="font-medium" />
                    </div>
                  </Link>
                </li>
              ))}
              {volume.groups.length > 6 && (
                <li>
                  <Link
                    to={withPeriod('/analises/grupos')}
                    className="flex items-center gap-1.5 text-[14.5px] font-semibold text-accent"
                  >
                    <PersonStanding size={16} /> Ver os {volume.groups.length} grupos
                  </Link>
                </li>
              )}
              {volume.timedGroups.map((group) => (
                <li key={group.groupId} className="flex justify-between text-[15px]">
                  <span>{group.name}</span>
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Timer size={15} className="text-text-muted" />
                    {formatSetTime(group.seconds)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {period.kind !== 'day' && (
        <>
          <SectionTitle icon={<Dumbbell size={15} />}>Treinos do período</SectionTitle>
          <Card className="divide-y divide-line-1 overflow-hidden">
            {view.workouts.length === 0 ? (
              <Empty icon={<CalendarX2 size={18} />}>Nenhum treino no período.</Empty>
            ) : (
              view.workouts.map((item) => <WorkoutRow key={item.id} item={item} />)
            )}
          </Card>
        </>
      )}
    </AnalysisLayout>
  );
}
