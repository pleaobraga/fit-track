import {
  CalendarClock,
  ChartColumnBig,
  Coffee,
  Dumbbell,
  History,
  PersonStanding,
  Weight,
} from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';

import { workTicks } from '@/domain/analysis/chartScale';
import { formatWork } from '@/domain/analysis/work';
import { previousWeekNote, setCountText } from '@/domain/analysis/weekVolume';
import { formatIsoDayMonth, formatLongDate, parseIsoDate, todayIsoDate } from '@/domain/dates';
import { formatEstimate } from '@/domain/workouts/estimate';
import { shortWeekday } from '@/domain/planning/calendar';
import { weekEnd } from '@/domain/analysis/week';

import { useData } from '../app/DataProvider';
import { Shell } from '../app/Shell';
import { minutesText } from '../app/format';
import { homeView, type HomeView } from '../data/views';
import { Card } from '../ui/Card';
import { workTick } from '../ui/charts';
import { CardTitle } from '../ui/Stat';
import { cn } from '../ui/cn';
import { DiffText } from '../ui/DiffText';
import { Tag } from '../ui/Tag';
import { WorkoutRow } from './WorkoutRow';

function Fact({
  label,
  icon,
  children,
  foot,
  tone,
}: {
  label: ReactNode;
  icon: ReactNode;
  children: ReactNode;
  foot: ReactNode;
  tone?: 'accent';
}) {
  return (
    <Card className="flex min-w-0 flex-col px-5 py-4">
      <span
        className={
          tone === 'accent'
            ? 'flex items-center gap-1.5 text-[12.5px] font-semibold tracking-wider text-accent uppercase'
            : 'text-[14px] text-text-muted'
        }
      >
        {label}
      </span>
      <span className="mt-1.5 flex min-w-0 items-center gap-2.5 font-condensed text-[30px] leading-10">
        <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-surface-0">
          {icon}
        </span>
        <span className="flex min-w-0 items-center gap-2">{children}</span>
      </span>
      <span className="mt-1 truncate text-[13px] text-text-muted">{foot}</span>
    </Card>
  );
}

/** Day and month range of a week: "7 a 13 dez". */
function weekRange(monday: string): string {
  const end = weekEnd(monday);
  const month = formatLongDate(parseIsoDate(end)).split(' de ')[1]?.slice(0, 3) ?? '';
  return `${Number(monday.slice(8))} a ${Number(end.slice(8))} ${month}`;
}

function WeekChart({ weeks }: { weeks: HomeView['weeks'] }) {
  const ticks = workTicks(weeks.map((week) => week.work));
  const top = ticks.at(-1) || 1;
  const at = (value: number) => `${(value / top) * 100}%`;
  return (
    <Card className="flex flex-col px-5 py-4">
      <CardTitle
        icon={<ChartColumnBig size={18} className="text-accent" />}
        note={`últimas ${weeks.length} semanas`}
      >
        Trabalho por semana
      </CardTitle>
      <div className="mt-6 flex min-h-[200px] flex-1 gap-3">
        <div className="relative w-14 flex-none text-right text-[11px] text-text-faint">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2"
              style={{ bottom: at(tick) }}
            >
              {workTick(tick)}
            </span>
          ))}
        </div>
        <div className="flex flex-1 flex-col">
          <div className="relative flex flex-1 items-end gap-[3%] border-b border-line-2">
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute inset-x-0 border-t border-line-1"
                style={{ bottom: at(tick) }}
              />
            ))}
            {weeks.map((week, index) => {
              const last = index === weeks.length - 1;
              return (
                <div key={week.monday} className="relative h-full flex-1">
                  <div
                    className={cn(
                      'absolute inset-x-0 bottom-0 rounded-t-[3px]',
                      last ? 'bg-accent' : 'bg-accent-dim',
                    )}
                    style={{ height: at(week.work) }}
                    title={`${formatIsoDayMonth(week.monday)}: ${formatWork(week.work)}`}
                  />
                  {last && week.work > 0 && (
                    <span
                      className="absolute left-1/2 mb-1 -translate-x-1/2 text-[12px] font-semibold whitespace-nowrap"
                      style={{ bottom: at(week.work) }}
                    >
                      {(week.work / 1_000_000).toFixed(1).replace('.', ',')} t
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-[3%] text-center text-[11px] text-text-faint">
            {weeks.map((week) => (
              <span key={week.monday} className="flex-1">
                {Number(week.monday.slice(8))}/{Number(week.monday.slice(5, 7))}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

function Groups({ view }: { view: HomeView }) {
  const groups = view.week.volume.groups;
  return (
    <Card className="px-5 py-4">
      <CardTitle icon={<PersonStanding size={18} className="text-accent" />} note="esta semana">
        Por grupo muscular
      </CardTitle>
      {groups.length === 0 ? (
        <p className="mt-4 text-[14px] text-text-muted">Nenhuma série de trabalho nesta semana.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {groups.slice(0, 6).map((group) => (
            <li key={group.groupId}>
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
            </li>
          ))}
          {groups.length > 6 && (
            <li>
              <Link
                to="/analises/grupos?p=week"
                className="flex items-center gap-1.5 text-[14.5px] font-semibold text-accent"
              >
                <PersonStanding size={16} /> Ver os {groups.length} grupos
              </Link>
            </li>
          )}
        </ul>
      )}
    </Card>
  );
}

/** Início (mockup 281). "Hoje" is this computer's date. */
export function HomePage() {
  const { db } = useData();
  const today = todayIsoDate();
  const view = useMemo(() => (db ? homeView(db, today) : null), [db, today]);
  if (!view) return <Shell title="Início">{null}</Shell>;
  const { volume, sameWeekday } = view.week;
  const last = view.last;
  return (
    <Shell title="Início">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Fact
          label="Trabalho da semana"
          icon={<Weight size={19} className="text-accent" />}
          foot={
            volume.diff && volume.diff.direction !== 'same' ? (
              <>
                <DiffText diff={volume.diff} /> {previousWeekNote(volume.diff, sameWeekday)}
              </>
            ) : (
              previousWeekNote(volume.diff, sameWeekday)
            )
          }
        >
          {formatWork(volume.work)}
        </Fact>
        <Fact
          label="Treinos na semana"
          icon={<Dumbbell size={19} className="text-accent" />}
          foot={`${volume.setCount === 1 ? '1 série' : `${volume.setCount} séries`} de trabalho · ${weekRange(view.week.monday)}`}
        >
          {volume.workoutCount}
        </Fact>
        <Fact
          label="Último treino"
          icon={<History size={19} className="text-accent" />}
          foot={
            last
              ? `${shortWeekday(last.date)}, ${formatIsoDayMonth(last.date)} · ${last.timesKnown ? `${minutesText(last.durationMs)} · ` : ''}${formatWork(last.work)}`
              : 'nenhum ainda'
          }
        >
          {last ? (
            <>
              <span className="truncate">{last.titleParts.name}</span>
              {last.titleParts.variation && <Tag>{last.titleParts.variation}</Tag>}
            </>
          ) : (
            '—'
          )}
        </Fact>
        <Fact
          tone="accent"
          icon={
            view.planned ? (
              <CalendarClock size={19} className="text-accent" />
            ) : (
              <Coffee size={19} className="text-accent" />
            )
          }
          label="Programada para hoje"
          foot={
            view.planned
              ? `${view.planned.exerciseCount === 1 ? '1 exercício' : `${view.planned.exerciseCount} exercícios`} · ${formatEstimate(view.planned.estimatedSeconds)}`
              : 'nada programado'
          }
        >
          {view.planned ? (
            <>
              <span className="truncate">{view.planned.titleParts.name}</span>
              {view.planned.titleParts.variation && <Tag>{view.planned.titleParts.variation}</Tag>}
            </>
          ) : (
            'Descanso'
          )}
        </Fact>
      </div>
      <div className="mt-4 grid grid-cols-[1.6fr_1fr] gap-4">
        <WeekChart weeks={view.weeks} />
        <Groups view={view} />
      </div>
      <div className="mt-7 mb-3 flex items-end justify-between">
        <h2 className="text-[13px] font-semibold tracking-[0.12em] text-text-muted uppercase">
          Últimos treinos
        </h2>
        <Link to="/treinos" className="text-[15px] font-semibold text-accent">
          Ver todos
        </Link>
      </div>
      <Card className="divide-y divide-line-1 overflow-hidden">
        {view.recent.length === 0 ? (
          <p className="px-5 py-4 text-[14px] text-text-muted">Nenhum treino ainda.</p>
        ) : (
          view.recent.map((item) => <WorkoutRow key={item.id} item={item} />)
        )}
      </Card>
    </Shell>
  );
}
