import {
  BatteryCharging,
  CalendarX2,
  Flame,
  Footprints,
  Heart,
  HeartPulse,
  Moon,
  Activity,
  Watch,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { activitiesBetween, watchDataStart } from '@/db/repositories/garminQueries';
import { formatIsoDayMonth } from '@/domain/dates';
import { shortWeekday } from '@/domain/planning/calendar';

import { useData } from '../app/DataProvider';
import { Shell } from '../app/Shell';
import { usePeriod } from '../app/usePeriod';
import { healthRange } from '../data/catalog';
import { Card } from '../ui/Card';
import { BarChart, LineChart, StackedBars } from '../ui/charts';
import { PeriodBar } from '../ui/PeriodBar';
import { CardTitle, Empty, Stat } from '../ui/Stat';

function average(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null && value > 0);
  return known.length === 0
    ? null
    : Math.round(known.reduce((sum, value) => sum + value, 0) / known.length);
}

/** Three ticks around the values, on steps of `step`. */
function ticksOf(values: number[], step: number): number[] {
  if (values.length === 0) return [0, step, 2 * step];
  const low = Math.floor(Math.min(...values) / step) * step;
  let high = Math.ceil(Math.max(...values) / step) * step;
  if (high - low < 2 * step) high = low + 2 * step;
  return [low, (low + high) / 2, high];
}

function hours(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

const SLEEP_PARTS = [
  { key: 'deep', label: 'Profundo' },
  { key: 'light', label: 'Leve' },
  { key: 'rem', label: 'REM' },
  { key: 'awake', label: 'Acordado' },
];
const SLEEP_COLORS = [
  'var(--c-sleep-deep)',
  'var(--c-sleep-light)',
  'var(--c-sleep-rem)',
  'var(--c-sleep-awake)',
];

const dayLabel = (date: string) => `${shortWeekday(date)}, ${formatIsoDayMonth(date)}`;

/** Saúde: the watch's days, nights and workouts in the period, each number with its chart. */
export function HealthPage() {
  const { db } = useData();
  const { period, today } = usePeriod();
  const view = useMemo(() => {
    if (!db) return null;
    const from = period.from ?? watchDataStart(db);
    const to = period.to ?? today;
    return { ...healthRange(db, from, to), activities: activitiesBetween(db, from, to) };
  }, [db, period, today]);
  if (!view) return <Shell title="Saúde">{null}</Shell>;
  const { days, nights, activities } = view;
  const resting = days.filter((day) => day.restingHr !== null);
  const hrv = days.filter((day) => day.hrvLastNight !== null);
  const slept = nights.filter((night) => night.sleepSeconds !== null && night.sleepSeconds > 0);
  const label = (date: string, index: number, all: { date: string }[]) =>
    all.length <= 14 || index % Math.ceil(all.length / 10) === 0 ? formatIsoDayMonth(date) : null;
  const sleepAverage = average(slept.map((night) => night.sleepSeconds));
  const longest = Math.max(
    0,
    ...slept.map((night) => (night.sleepSeconds ?? 0) + (night.awakeSeconds ?? 0)),
  );
  const sleepTop = Math.max(8, Math.ceil(longest / 3600 / 2) * 2) * 3600;
  const sleepTicks = [0, sleepTop / 2, sleepTop];

  return (
    <Shell title="Saúde">
      <PeriodBar compare={false} />
      {days.length === 0 && nights.length === 0 ? (
        <Card>
          <Empty icon={<CalendarX2 size={18} />}>Nenhum dado do relógio no período.</Empty>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Stat
              label="Repouso"
              icon={<Heart size={19} className="text-danger" />}
              foot="batimento médio"
            >
              {average(days.map((day) => day.restingHr)) ?? '—'}
              <span className="font-sans text-[14px] text-text-muted">bpm</span>
            </Stat>
            <Stat
              label="Sono"
              icon={<Moon size={19} className="text-info" />}
              foot={`nota ${average(nights.map((night) => night.score)) ?? '—'}`}
            >
              {sleepAverage !== null ? hours(sleepAverage) : '—'}
            </Stat>
            <Stat
              label="VFC"
              icon={<Activity size={19} className="text-accent" />}
              foot="média das noites"
            >
              {average(days.map((day) => day.hrvLastNight)) ?? '—'}
              <span className="font-sans text-[14px] text-text-muted">ms</span>
            </Stat>
            <Stat
              label="Body Battery"
              icon={<BatteryCharging size={19} className="text-up" />}
              foot="maior do dia, média"
            >
              {average(days.map((day) => day.bodyBatteryHigh)) ?? '—'}
            </Stat>
            <Stat
              label="Passos"
              icon={<Footprints size={19} className="text-accent" />}
              foot="por dia"
            >
              {(average(days.map((day) => day.steps)) ?? 0).toLocaleString('pt-BR')}
            </Stat>
            <Stat
              label="Calorias"
              icon={<Flame size={19} className="text-work-set" />}
              foot="por dia"
            >
              {(average(days.map((day) => day.caloriesTotal)) ?? 0).toLocaleString('pt-BR')}
            </Stat>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Card className="px-5 py-4">
              <CardTitle
                icon={<Heart size={18} className="text-danger" />}
                note="batimento em repouso, por dia"
              >
                Repouso
              </CardTitle>
              <div className="mt-6">
                {resting.length === 0 ? (
                  <Empty icon={<CalendarX2 size={18} />}>Sem leituras no período.</Empty>
                ) : (
                  <LineChart
                    height={200}
                    color="var(--c-danger)"
                    points={resting.map((day, index, all) => ({
                      key: day.date,
                      label: label(day.date, index, all),
                      value: day.restingHr ?? 0,
                      title: `${dayLabel(day.date)}: ${day.restingHr} bpm`,
                    }))}
                    ticks={ticksOf(
                      resting.map((day) => day.restingHr ?? 0),
                      5,
                    )}
                    tickLabel={(value) => `${value}`}
                    valueOf={(point) => point.title.split(': ')[1]}
                  />
                )}
              </div>
            </Card>
            <Card className="px-5 py-4">
              <CardTitle
                icon={<Activity size={18} className="text-accent" />}
                note="variação da frequência cardíaca, por noite"
              >
                VFC
              </CardTitle>
              <div className="mt-6">
                {hrv.length === 0 ? (
                  <Empty icon={<CalendarX2 size={18} />}>Sem leituras no período.</Empty>
                ) : (
                  <LineChart
                    height={200}
                    points={hrv.map((day, index, all) => ({
                      key: day.date,
                      label: label(day.date, index, all),
                      value: day.hrvLastNight ?? 0,
                      title: `${dayLabel(day.date)}: ${day.hrvLastNight} ms`,
                    }))}
                    ticks={ticksOf(
                      hrv.map((day) => day.hrvLastNight ?? 0),
                      10,
                    )}
                    tickLabel={(value) => `${value}`}
                    valueOf={(point) => point.title.split(': ')[1]}
                  />
                )}
              </div>
            </Card>
            <Card className="px-5 py-4">
              <CardTitle
                icon={<Moon size={18} className="text-info" />}
                note="horas de cada noite, por fase"
              >
                Sono
              </CardTitle>
              <div className="mt-6">
                {slept.length === 0 ? (
                  <Empty icon={<CalendarX2 size={18} />}>Sem noites no período.</Empty>
                ) : (
                  <StackedBars
                    height={200}
                    bars={slept.map((night, index, all) => ({
                      key: night.date,
                      label: label(night.date, index, all) ?? '',
                      parts: new Map([
                        ['deep', night.deepSeconds ?? 0],
                        ['light', night.lightSeconds ?? 0],
                        ['rem', night.remSeconds ?? 0],
                        ['awake', night.awakeSeconds ?? 0],
                      ]),
                      total: night.sleepSeconds ?? 0,
                      title: `${dayLabel(night.date)}: ${hours(night.sleepSeconds ?? 0)}${night.score !== null ? `, nota ${night.score}` : ''}`,
                    }))}
                    order={SLEEP_PARTS}
                    colors={SLEEP_COLORS}
                    ticks={sleepTicks}
                    tickLabel={(value) => `${value / 3600} h`}
                  />
                )}
              </div>
            </Card>
            <Card className="px-5 py-4">
              <CardTitle
                icon={<BatteryCharging size={18} className="text-up" />}
                note="o maior de cada dia"
              >
                Body Battery
              </CardTitle>
              <div className="mt-6">
                <BarChart
                  height={200}
                  bars={days.map((day, index, all) => ({
                    key: day.date,
                    label: label(day.date, index, all) ?? '',
                    value: day.bodyBatteryHigh ?? 0,
                    title: `${dayLabel(day.date)}: ${day.bodyBatteryHigh ?? '—'}${day.bodyBatteryLow !== null ? `, menor ${day.bodyBatteryLow}` : ''}`,
                  }))}
                  ticks={[0, 50, 100]}
                  tickLabel={(value) => `${value}`}
                />
              </div>
            </Card>
          </div>

          <div className="mt-6 mb-3 flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] text-text-muted uppercase">
            <Watch size={15} /> Treinos com o relógio
          </div>
          <Card className="divide-y divide-line-1 overflow-hidden">
            {activities.length === 0 ? (
              <Empty icon={<CalendarX2 size={18} />}>Nenhum treino com o relógio no período.</Empty>
            ) : (
              activities.map((activity) => {
                const row = (
                  <>
                    <span className="w-32 text-[14px] text-text-secondary">
                      {activity.workout
                        ? dayLabel(activity.workout.date)
                        : new Date(activity.startedAt).toLocaleDateString('pt-BR')}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px]">
                      {activity.workout
                        ? `${activity.workout.routineName}${activity.workout.variationCount > 1 ? ` · ${activity.workout.variationLabel}` : ''}`
                        : 'Sem treino no app'}
                    </span>
                    {activity.calories !== null && (
                      <span className="flex w-24 items-center justify-end gap-1.5 font-condensed text-[18px]">
                        <Flame size={15} className="text-work-set" /> {activity.calories}
                        <span className="font-sans text-[12px] text-text-muted">kcal</span>
                      </span>
                    )}
                    {activity.averageHr !== null && (
                      <span className="flex w-24 items-center justify-end gap-1.5 font-condensed text-[18px]">
                        <HeartPulse size={15} className="text-danger" /> {activity.averageHr}
                        <span className="font-sans text-[12px] text-text-muted">bpm</span>
                      </span>
                    )}
                  </>
                );
                return activity.workout ? (
                  <Link
                    key={activity.id}
                    to={`/treinos/${activity.workout.id}`}
                    className="flex items-center gap-4 px-5 py-3 hover:bg-surface-2"
                  >
                    {row}
                  </Link>
                ) : (
                  <div key={activity.id} className="flex items-center gap-4 px-5 py-3">
                    {row}
                  </div>
                );
              })
            )}
          </Card>
        </>
      )}
    </Shell>
  );
}
