import {
  Archive,
  CalendarDays,
  ChartLine,
  ClipboardList,
  Dumbbell,
  History,
  MapPin,
  Search,
  SlidersHorizontal,
  Timer,
  Weight,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';

import { setsLine } from '@/domain/analysis/evolution';
import { formatIsoDayMonth, formatIsoDate } from '@/domain/dates';
import { shortWeekday } from '@/domain/planning/calendar';
import { normalizeText } from '@/domain/text';
import type { MachineSetting } from '@/domain/machineSettings';

import { useData } from '../app/DataProvider';
import { Shell } from '../app/Shell';
import { exerciseCard, exercisesCatalog, placeCard, placesCatalog } from '../data/catalog';
import { Card } from '../ui/Card';
import { SIDE_LIST, SidePane } from '../ui/SidePane';
import { cn } from '../ui/cn';
import { CardTitle, Empty, Stat } from '../ui/Stat';
import { Tag } from '../ui/Tag';
import { WorkoutRow } from './WorkoutRow';

function SideItem({
  to,
  on,
  icon,
  title,
  sub,
  dim,
}: {
  to: string;
  on: boolean;
  icon: ReactNode;
  title: string;
  sub: string;
  dim?: boolean;
}) {
  return (
    <Link
      to={to}
      aria-current={on ? 'page' : undefined}
      className={cn(
        'relative flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2',
        on &&
          'bg-surface-2 before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent',
        dim && 'opacity-60',
      )}
    >
      <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-surface-0">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{title}</span>
        <span className="block truncate text-[12.5px] text-text-muted">{sub}</span>
      </span>
    </Link>
  );
}

function Settings({ list }: { list: MachineSetting[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {list.map((setting, index) => (
        <li
          key={index}
          className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-surface-0 px-2.5 text-[13.5px]"
        >
          <span className="text-text-muted">{setting.name}</span>
          <span className="font-semibold">{setting.value}</span>
        </li>
      ))}
    </ul>
  );
}

function SearchBox({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <label className="flex h-11 flex-none items-center gap-2 rounded-[12px] border border-line-1 bg-surface-0 px-3 text-text-muted focus-within:border-accent">
      <Search size={17} />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        aria-label={label}
        className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-text-faint"
      />
    </label>
  );
}

function ExerciseDetail({ id }: { id: string }) {
  const { db } = useData();
  const card = useMemo(() => (db ? exerciseCard(db, id) : null), [db, id]);
  if (!card) return <Empty icon={<Dumbbell size={18} />}>Este exercício não está nos dados.</Empty>;
  const { detail, settings, sessions } = card;
  const time = detail.measure === 'time';
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-condensed text-[32px] leading-10">{detail.name}</h2>
        <Tag>{detail.group.name}</Tag>
        {detail.archivedAt !== null && (
          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-surface-2 px-2.5 py-1 text-[13px] text-text-muted">
            <Archive size={14} /> arquivado
          </span>
        )}
        {detail.workoutCount > 0 && (
          <Link
            to={`/analises/exercicios/${detail.id}?p=all`}
            className="ml-auto inline-flex h-10 items-center gap-2 rounded-[12px] border border-line-2 px-3.5 text-[14px] font-semibold text-accent hover:bg-surface-2"
          >
            <ChartLine size={16} /> Ver a evolução
          </Link>
        )}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat
          label="Medido por"
          icon={
            time ? (
              <Timer size={19} className="text-accent" />
            ) : (
              <Weight size={19} className="text-accent" />
            )
          }
          foot={detail.loadType === 'per_side' ? 'carga de cada lado' : 'carga total'}
        >
          {time ? 'Tempo' : 'Repetições'}
        </Stat>
        <Stat
          label="Treinos com ele"
          icon={<Dumbbell size={19} className="text-accent" />}
          foot={detail.lastDoneOn ? `último em ${formatIsoDate(detail.lastDoneOn)}` : 'nunca feito'}
        >
          {detail.workoutCount}
        </Stat>
        <Stat
          label="Nas fichas"
          icon={<ClipboardList size={19} className="text-accent" />}
          foot={detail.usedIn.map((item) => item.routineName).join(', ') || 'em nenhuma ficha'}
        >
          {detail.usedIn.length}
        </Stat>
      </div>
      <Card className="mt-4 px-5 py-4">
        <CardTitle icon={<SlidersHorizontal size={18} className="text-info" />}>
          Ajustes do aparelho
        </CardTitle>
        {settings.length === 0 ? (
          <p className="mt-2 text-[14px] text-text-muted">Nenhum ajuste salvo.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {settings.map((item) => (
              <div key={item.placeName ?? ''} className="flex flex-col gap-2">
                <span className="flex items-center gap-1.5 text-[14px] font-medium text-text-secondary">
                  <MapPin size={15} className="flex-none text-accent" />{' '}
                  {item.placeName ?? 'Em qualquer local'}
                </span>
                <Settings list={item.settings} />
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card className="mt-4 px-5 py-4">
        <CardTitle icon={<History size={18} className="text-accent" />} note="as últimas vezes">
          Séries feitas
        </CardTitle>
        {sessions.length === 0 ? (
          <p className="mt-2 text-[14px] text-text-muted">Ainda não foi feito.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line-1 text-[14.5px]">
            {sessions.map((session) => {
              const work = session.sets.filter((set) => set.kind === 'work');
              return (
                <li key={session.workoutId}>
                  <Link
                    to={`/treinos/${session.workoutId}`}
                    className="-mx-2 flex items-center gap-4 rounded-[8px] px-2 py-2.5 hover:bg-surface-2"
                  >
                    <span className="w-24 flex-none whitespace-nowrap text-text-secondary">
                      {shortWeekday(session.date)}, {formatIsoDayMonth(session.date)}
                    </span>
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="truncate">{session.titleParts.name}</span>
                      {session.titleParts.variation && <Tag>{session.titleParts.variation}</Tag>}
                    </span>
                    <span className="flex-none font-condensed text-[16.5px] whitespace-nowrap text-work-set">
                      {work.length > 0 ? setsLine(work) : '—'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** Exercícios: every exercise by muscle group, and the chosen one with its settings and last sets. */
export function ExercisesCatalogPage() {
  const { db } = useData();
  const { id } = useParams();
  const [query, setQuery] = useState('');
  const all = useMemo(() => (db ? exercisesCatalog(db) : []), [db]);
  const shown = all.filter((item) =>
    normalizeText(`${item.name} ${item.group.name}`).includes(normalizeText(query)),
  );
  const groups = new Map<string, typeof all>();
  for (const item of shown)
    groups.set(item.group.name, [...(groups.get(item.group.name) ?? []), item]);
  const chosen = id ?? all[0]?.id;
  return (
    <Shell title="Exercícios">
      <div className="grid grid-cols-[260px_1fr] items-start gap-5 xl:grid-cols-[300px_1fr]">
        <SidePane>
          <SearchBox value={query} onChange={setQuery} label="Buscar exercício" />
          <Card className={SIDE_LIST}>
            {shown.length === 0 && (
              <Empty icon={<Search size={18} />}>Nenhum exercício com esse nome.</Empty>
            )}
            {[...groups]
              .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
              .map(([group, items]) => (
                <div key={group}>
                  <div className="px-4 pt-3 pb-1 text-[12px] font-semibold tracking-[0.12em] text-text-muted uppercase">
                    {group}
                  </div>
                  <div className="divide-y divide-line-1">
                    {items.map((item) => (
                      <SideItem
                        key={item.id}
                        to={`/exercicios/${item.id}`}
                        on={item.id === chosen}
                        dim={item.archivedAt !== null}
                        icon={
                          item.measure === 'time' ? (
                            <Timer size={17} className="text-accent" />
                          ) : (
                            <Dumbbell size={17} className="text-accent" />
                          )
                        }
                        title={item.name}
                        sub={
                          item.lastDoneOn
                            ? `último em ${formatIsoDate(item.lastDoneOn)}`
                            : 'nunca feito'
                        }
                      />
                    ))}
                  </div>
                </div>
              ))}
          </Card>
        </SidePane>
        {chosen ? <ExerciseDetail key={chosen} id={chosen} /> : null}
      </div>
    </Shell>
  );
}

function PlaceDetail({ id }: { id: string }) {
  const { db } = useData();
  const card = useMemo(() => (db ? placeCard(db, id) : null), [db, id]);
  if (!card) return <Empty icon={<MapPin size={18} />}>Este local não está nos dados.</Empty>;
  return (
    <div className="min-w-0">
      <h2 className="font-condensed text-[32px] leading-10">{card.place.name}</h2>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat
          label="Treinos aqui"
          icon={<Dumbbell size={19} className="text-accent" />}
          foot="concluídos ou não"
        >
          {card.place.workoutCount}
        </Stat>
        <Stat
          label="Último treino"
          icon={<CalendarDays size={19} className="text-accent" />}
          foot={card.place.lastWorkoutDate ? shortWeekday(card.place.lastWorkoutDate) : '—'}
        >
          {card.place.lastWorkoutDate ? formatIsoDayMonth(card.place.lastWorkoutDate) : '—'}
        </Stat>
        <Stat
          label="Aparelhos ajustados"
          icon={<SlidersHorizontal size={19} className="text-info" />}
          foot="com ajustes salvos aqui"
        >
          {card.machines.length}
        </Stat>
      </div>
      <Card className="mt-4 px-5 py-4">
        <CardTitle icon={<SlidersHorizontal size={18} className="text-info" />}>
          Ajustes dos aparelhos
        </CardTitle>
        {card.machines.length === 0 ? (
          <p className="mt-2 text-[14px] text-text-muted">Nenhum ajuste salvo neste local.</p>
        ) : (
          <div className="mt-2 divide-y divide-line-1">
            {card.machines.map((machine) => (
              <div key={machine.exerciseId} className="flex flex-col gap-2 py-3">
                <Link
                  to={`/exercicios/${machine.exerciseId}`}
                  className="flex items-center gap-2 text-[15px] font-medium hover:text-accent"
                >
                  <Dumbbell size={16} className="flex-none text-accent" /> {machine.name}
                </Link>
                <Settings list={machine.settings} />
              </div>
            ))}
          </div>
        )}
      </Card>
      <div className="mt-6 mb-3 flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] text-text-muted uppercase">
        <History size={15} /> Treinos neste local
      </div>
      <Card className="divide-y divide-line-1 overflow-hidden">
        {card.workouts.length === 0 ? (
          <Empty icon={<Dumbbell size={18} />}>Nenhum treino neste local.</Empty>
        ) : (
          card.workouts.slice(0, 20).map((item) => <WorkoutRow key={item.id} item={item} />)
        )}
      </Card>
    </div>
  );
}

/** Locais: the gyms, the machine settings saved in each and the workouts done there. */
export function PlacesPage() {
  const { db } = useData();
  const { id } = useParams();
  const places = useMemo(() => (db ? placesCatalog(db) : []), [db]);
  const chosen = id ?? places[0]?.id;
  return (
    <Shell title="Locais">
      <div className="grid grid-cols-[260px_1fr] items-start gap-5 xl:grid-cols-[300px_1fr]">
        <SidePane>
          <Card className={`divide-y divide-line-1 ${SIDE_LIST}`}>
            {places.length === 0 ? (
              <Empty icon={<MapPin size={18} />}>Nenhum local ainda.</Empty>
            ) : (
              places.map((place) => (
                <SideItem
                  key={place.id}
                  to={`/locais/${place.id}`}
                  on={place.id === chosen}
                  icon={<MapPin size={17} className="text-accent" />}
                  title={place.name}
                  sub={place.workoutCount === 1 ? '1 treino' : `${place.workoutCount} treinos`}
                />
              ))
            )}
          </Card>
        </SidePane>
        {chosen ? <PlaceDetail key={chosen} id={chosen} /> : null}
      </div>
    </Shell>
  );
}
