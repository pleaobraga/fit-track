import { Calculator, Dumbbell, History, Plus, Repeat, Weight, X, Zap, Layers } from 'lucide-react';
import { useMemo, useState } from 'react';

import { getLastRepsSession, listAnalysisExercises } from '@/db/repositories/analysisQueries';
import { getExercise } from '@/db/repositories/exercises';
import {
  combinationLetter,
  combinationWork,
  DEFAULT_COMBINATION,
  describeDifference,
  fromLastSession,
  MAX_COMBINATIONS,
  MIN_COMBINATIONS,
  shownBarFraction,
  type Combination,
} from '@/domain/analysis/simulator';
import { formatWork } from '@/domain/analysis/work';
import { formatIsoDayMonth } from '@/domain/dates';
import { formatLoad } from '@/domain/load';
import { THEMES } from '@/theme/themes';

import { useData } from '../../app/DataProvider';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { CardTitle } from '../../ui/Stat';
import { AnalysisLayout } from './AnalysisLayout';

const COLORS = THEMES.ocean.colors.combinations;

function NumberField({
  label,
  icon,
  value,
  unit,
  onChange,
  decimals,
}: {
  label: string;
  icon: React.ReactNode;
  value: number;
  unit?: string;
  onChange: (value: number) => void;
  decimals?: boolean;
}) {
  const [text, setText] = useState(decimals ? formatLoad(value) : String(value));
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="flex items-center gap-1.5 text-[12.5px] text-text-muted">
        {icon}
        {label}
      </span>
      <span className="flex h-12 items-center rounded-[12px] border border-line-1 bg-surface-0 px-3 focus-within:border-accent">
        <input
          inputMode={decimals ? 'decimal' : 'numeric'}
          value={text}
          aria-label={label}
          onChange={(event) => {
            const raw = event.target.value.replace(/[^\d,.]/g, '');
            setText(raw);
            const number = Number(raw.replace(',', '.'));
            if (Number.isFinite(number))
              onChange(decimals ? Math.round(number * 1000) : Math.round(number));
          }}
          className="w-full min-w-0 bg-transparent font-condensed text-[24px] outline-none"
        />
        {unit && <span className="text-[13px] text-text-muted">{unit}</span>}
      </span>
    </label>
  );
}

/** Análises › Simulador: up to six combinations of sets, reps and load, and the work of each (mockup 99). */
export function SimulatorPage() {
  const { db } = useData();
  const exercises = useMemo(
    () => (db ? listAnalysisExercises(db).filter((item) => item.maxLoadGrams > 0) : []),
    [db],
  );
  const [list, setList] = useState<Combination[]>([
    DEFAULT_COMBINATION,
    { ...DEFAULT_COMBINATION, sets: 3, reps: 8, loadGrams: 60000 },
  ]);
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState<string | null>(null);
  const update = (index: number, change: Partial<Combination>) =>
    setList((current) => current.map((item, at) => (at === index ? { ...item, ...change } : item)));
  const verdict = describeDifference(list);

  const loadLast = (exerciseId: string) => {
    if (!db) return;
    const exercise = getExercise(db, exerciseId);
    const last = getLastRepsSession(db, exerciseId);
    if (!exercise || !last) return;
    const combination = fromLastSession(last.sets, exercise.loadType);
    if (!combination) return;
    setList((current) => [combination, ...current.slice(1)]);
    setVersion((value) => value + 1);
    setLoaded(`${exercise.name}, ${formatIsoDayMonth(last.date)}`);
  };

  return (
    <AnalysisLayout period={false}>
      <div className="grid grid-cols-[1fr_280px] items-start gap-5 xl:grid-cols-[1fr_340px]">
        <div className="grid grid-cols-2 gap-4">
          {list.map((combination, index) => {
            const color = COLORS[index % COLORS.length];
            return (
              <Card key={`${index}-${version}`} className="px-5 py-4">
                <div className="flex items-center gap-3">
                  <span
                    className="flex size-9 items-center justify-center rounded-[10px] font-condensed text-[20px]"
                    style={{ background: color?.tile, color: color?.color }}
                  >
                    {combinationLetter(index)}
                  </span>
                  <span className="font-condensed text-[26px]">
                    {formatWork(combinationWork(combination))}
                  </span>
                  {list.length > MIN_COMBINATIONS && (
                    <button
                      type="button"
                      aria-label={`Tirar a combinação ${combinationLetter(index)}`}
                      onClick={() => {
                        setList((current) => current.filter((_, at) => at !== index));
                        setVersion((value) => value + 1);
                      }}
                      className="ml-auto inline-flex size-10 items-center justify-center rounded-[10px] text-text-muted hover:bg-surface-2"
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-0">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${shownBarFraction(list, index) * 100}%`,
                      background: color?.color,
                    }}
                  />
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <NumberField
                    label="Séries"
                    icon={<Layers size={13} />}
                    value={combination.sets}
                    onChange={(sets) => update(index, { sets })}
                  />
                  <NumberField
                    label="Repetições"
                    icon={<Repeat size={13} />}
                    value={combination.reps}
                    onChange={(reps) => update(index, { reps })}
                  />
                  <NumberField
                    label={combination.loadType === 'per_side' ? 'Carga, cada lado' : 'Carga'}
                    icon={<Weight size={13} />}
                    value={combination.loadGrams}
                    unit="kg"
                    decimals
                    onChange={(loadGrams) => update(index, { loadGrams })}
                  />
                </div>
              </Card>
            );
          })}
          {list.length < MAX_COMBINATIONS && (
            <button
              type="button"
              onClick={() => setList((current) => [...current, DEFAULT_COMBINATION])}
              className="flex min-h-40 items-center justify-center gap-2 rounded-card border border-dashed border-line-2 text-[15px] font-semibold text-accent hover:bg-surface-1"
            >
              <Plus size={18} /> Adicionar combinação
            </button>
          )}
        </div>
        <div className="flex flex-col gap-4">
          <Card className="px-5 py-4">
            <CardTitle icon={<Zap size={18} className="text-work-set" />}>Resultado</CardTitle>
            <p className="mt-3 text-[15.5px] leading-6 text-text-secondary">
              {verdict ?? 'Monte duas combinações para comparar.'}
            </p>
          </Card>
          <Card className="px-5 py-4">
            <CardTitle icon={<History size={18} className="text-accent" />}>
              Carregar o último treino
            </CardTitle>
            <p className="mt-2 text-[13.5px] text-text-muted">
              A combinação A vira as séries de trabalho da última vez do exercício.
            </p>
            <label className="mt-3 flex h-11 items-center gap-2 rounded-[12px] border border-line-1 bg-surface-0 px-3">
              <Dumbbell size={17} className="text-text-muted" />
              <select
                aria-label="Exercício"
                defaultValue=""
                onChange={(event) => loadLast(event.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none"
              >
                <option value="" disabled>
                  Escolha o exercício
                </option>
                {exercises.map((item) => (
                  <option key={item.id} value={item.id} className="bg-surface-1">
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {loaded && <p className="mt-2 text-[13px] text-text-muted">Carregado: {loaded}</p>}
          </Card>
          <Card className="px-5 py-4 text-[13.5px] text-text-muted">
            <CardTitle icon={<Calculator size={18} className="text-accent" />}>
              Como conta
            </CardTitle>
            <p className="mt-2">
              Trabalho = séries × repetições × carga. Uma carga de cada lado conta duas vezes.
            </p>
          </Card>
          <Button
            kind="line"
            onClick={() => {
              setList([
                DEFAULT_COMBINATION,
                { ...DEFAULT_COMBINATION, sets: 3, reps: 8, loadGrams: 60000 },
              ]);
              setVersion((value) => value + 1);
              setLoaded(null);
            }}
          >
            Recomeçar
          </Button>
        </div>
      </div>
    </AnalysisLayout>
  );
}
