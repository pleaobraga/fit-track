# fit-track, entrega 4: análises — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar a evolução: o histórico de treinos, a análise de cada treino com o trabalho (carga × repetições), os gráficos de cada exercício e o simulador de trabalho.

**Architecture:** Nenhuma tabela nova: tudo é calculado na hora a partir dos treinos gravados. Os cálculos ficam em `src/domain/analysis/` (trabalho, evolução, escalas de gráfico, simulador), as consultas em `src/db/repositories/analysisQueries.ts`, e as telas em `src/features/analysis/` e `src/features/exercises/`. Os gráficos são componentes SVG próprios, sem biblioteca de gráficos.

**Tech Stack:** O das entregas anteriores, sem dependência nova (react-native-svg já está no projeto).

**Spec:** [docs/superpowers/specs/2026-11-30-fit-track-design.md](../specs/2026-11-30-fit-track-design.md), seções 5.6 (trabalho) e 5.7 (acompanhamento). Telas: `07-exercicios` (quadro 2), `09-analises-e-configuracoes` (quadros 1, 2 e 3), `04-calendario` (o ícone de gráfico da visão de dia) e `15-analises-estados-complementares`.

Este é o quarto e último plano. Ele supõe as entregas 2 e 3 concluídas: os nomes citados em "Consumes" são os que os planos delas definem. Antes de despachar a tarefa 1, o orquestrador confere esses nomes contra o código que existir e corrige o plano onde for preciso.

## Global Constraints

Valem todas as restrições dos planos das entregas 2 e 3, e mais estas:

- Trabalho = carga × repetições, somando só as séries de trabalho feitas. Aquecimento nunca entra. Série com carga 0 vale 0.
- O trabalho é mostrado em quilos inteiros, com ponto de milhar: `"5.634 kg"`. A conta é feita em gramas × repetições e só arredondada na hora de mostrar.
- O trabalho não aparece nas telas de registro do treino nem no resumo do treino em andamento.
- A maior carga e o trabalho nunca dividem o mesmo gráfico: são dois gráficos, um embaixo do outro, com o mesmo eixo de datas.
- Barras e áreas preenchidas usam `colors.accent`. Carga em `colors.text`, repetições em `colors.reps`.
- Nenhuma migração nesta entrega. Nada do simulador é gravado.
- O histórico de um exercício pertence ao exercício: junta o que foi feito dele em qualquer ficha, e uma troca no dia conta para o exercício que foi feito de verdade.

## Review Focus

1. **Sem dados ou com um só.** Nenhum treino, exercício nunca feito, exercício feito uma vez: as telas mostram o estado vazio ou um ponto só, sem dividir por zero e sem gráfico quebrado. Testes nas tarefas 2, 5, 7 e 9.
2. **Tudo zero.** Treino só com peso do corpo (carga 0): trabalho `"0 kg"`, barras sem largura, e nenhuma porcentagem calculada sobre zero. Testes nas tarefas 1, 3 e 8.
3. **Treino sem horário ou não concluído.** Aparece no histórico e na análise com o que tem: sem duração inventada, com a marca de não concluído. Testes nas tarefas 4 e 8.
4. **Números grandes e quebrados.** `62,5 kg × 7` soma certo; um trabalho de dezenas de milhares sai com ponto de milhar. Teste na tarefa 1.
5. **Exercício trocado, renomeado ou arquivado.** A evolução segue o exercício pelo identificador, mostra o nome atual e continua aparecendo depois de arquivado. Teste na tarefa 4.

---

## File Structure

```text
src/domain/analysis/
  work.ts          trabalho por série, exercício, treino e grupo; formato; comparação
  evolution.ts     pontos da evolução, período, frase de mudança
  chartScale.ts    marcas dos eixos e posições dos pontos
  simulator.ts     combinações, trabalho, diferença
src/db/repositories/analysisQueries.ts
src/features/analysis/
  AnalysisScreen.tsx                   seletor Histórico / Simulador
  HistoryList.tsx, useHistory.ts
  WorkoutAnalysisScreen.tsx
  SimulatorView.tsx, useSimulator.ts, CombinationCard.tsx
  charts/LineChart.tsx, charts/BarChart.tsx, charts/WorkBarRow.tsx
  EmptyState.tsx
src/features/exercises/ExerciseEvolutionScreen.tsx
app/workout/[id]/analysis.tsx
app/exercises/evolution/[id].tsx
```

Saem nesta entrega: `src/features/workout/IncompleteWorkoutsScreen.tsx` e `app/workouts/incomplete.tsx`, substituídos pelo filtro do histórico.

---

### Task 1: Regras puras: trabalho

**Files:**

- Create: `src/domain/analysis/work.ts`
- Test: `src/domain/analysis/work.test.ts`

**Interfaces:**

- Consumes: `WorkoutExercise`, `WorkoutSet` de `src/domain/workouts/types.ts`.
- Produces:

```ts
/** Work is kept in gram-reps (load in grams × reps) and only rounded when shown. */
export function setWork(loadGrams: number, reps: number): number;
export function exerciseWork(exercise: WorkoutExercise): number;
export function workoutWork(exercises: WorkoutExercise[]): number;
export function workByExercise(exercises: WorkoutExercise[]): { name: string; work: number }[];
export function workByGroup(exercises: WorkoutExercise[]): { group: string; work: number }[];
export function formatWork(work: number): string; // "5.634 kg"
export function compareWork(current: number, previous: number | null, variationLabel: string): string;
```

Regras:

- Só séries de trabalho feitas contam. Séries feitas de um exercício pulado contam.
- `workByExercise`: um item por exercício, na ordem do treino, inclusive os de trabalho zero. `workByGroup`: um item por grupo, na ordem em que aparece, somando os exercícios do grupo.
- `formatWork`: quilos arredondados ao inteiro mais próximo, com ponto de milhar.
- `compareWork`, com a diferença em quilos já arredondados: `"214 kg a mais que na A1 anterior"`, `"214 kg a menos que na A1 anterior"`, `"igual à A1 anterior"`, e `"primeira vez da A1"` quando `previous` é `null`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// the spec's example: 80 × 8, 80 × 8, 80 × 7 → 1.840 kg
expect(formatWork(setWork(80000, 8) + setWork(80000, 8) + setWork(80000, 7))).toBe('1.840 kg');
expect(setWork(62500, 7)).toBe(437500); // Review Focus 4
expect(formatWork(437500)).toBe('438 kg'); // 437,5 rounds up
expect(formatWork(0)).toBe('0 kg');
expect(formatWork(434000)).toBe('434 kg');
expect(formatWork(12345000)).toBe('12.345 kg');
expect(formatWork(1234567000)).toBe('1.234.567 kg');
it('leaves warm-up sets and pending sets out of the work');
it('counts the done sets of a skipped exercise');
it('gives zero for a bodyweight exercise'); // Review Focus 2
it('lists every exercise in order, including the ones with zero');
it('adds the exercises of the same group, in order of first appearance');
expect(compareWork(5634000, 5420000, 'A1')).toBe('214 kg a mais que na A1 anterior');
expect(compareWork(5420000, 5634000, 'A1')).toBe('214 kg a menos que na A1 anterior');
expect(compareWork(5634000, 5634400, 'A1')).toBe('igual à A1 anterior'); // same after rounding
expect(compareWork(1960000, null, 'B2')).toBe('primeira vez da B2');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar `work.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis
git commit -m "feat: add work calculation and its wording"
```

### Task 2: Regras puras: evolução e escalas de gráfico

**Files:**

- Create: `src/domain/analysis/evolution.ts`, `src/domain/analysis/chartScale.ts`
- Test: `src/domain/analysis/evolution.test.ts`, `src/domain/analysis/chartScale.test.ts`

**Interfaces:**

- Consumes: `formatLoad`; `parseIsoDate`.
- Produces:

```ts
// evolution.ts
export type EvolutionPoint = {
  workoutId: string;
  date: string; // yyyy-mm-dd
  shortTitle: string; // "Ficha A1"
  maxLoadGrams: number; // heaviest done work set
  work: number; // gram-reps of the exercise in that workout
  sets: { loadGrams: number; reps: number }[]; // done work sets, in order
};
export type Period = '1m' | '3m' | '6m' | 'all';
export const PERIOD_OPTIONS: { value: Period; label: string }[]; // "1 mês", "3 meses", "6 meses", "Tudo"
export function filterByPeriod(points: EvolutionPoint[], period: Period, today: string): EvolutionPoint[];
export function describeLoadChange(points: EvolutionPoint[], period: Period): string;

// chartScale.ts
export function loadTicks(valuesGrams: number[]): number[]; // three ticks, in grams
export function workTicks(values: number[]): number[]; // [0, half, top], in gram-reps
export function xPositions(count: number, width: number, padding: number): number[];
export function yPosition(value: number, ticks: number[], height: number): number; // 0 = top
export function monthLabels(dates: string[]): (string | null)[]; // "set", "out", "nov" on the first point of each month
```

Regras:

- `filterByPeriod`: pontos (do mais antigo para o mais novo) cuja data é igual ou posterior ao mesmo dia 1, 3 ou 6 meses antes de `today`; `'all'` devolve todos.
- `describeLoadChange`, comparando a maior carga do último ponto com a do primeiro: `"10 kg a mais em 3 meses"`, `"2,5 kg a menos em 1 mês"`, `"mesma carga em 6 meses"`; com `'all'`, `"… desde o início"`; com um ponto só, `"primeiro registro"`; sem ponto, texto vazio.
- `loadTicks`: o menor passo entre 2,5, 5, 10, 20, 50, 100 e 200 kg em que `base + 2 × passo` alcança o maior valor, com `base` = o menor valor arredondado para baixo num múltiplo do passo; devolve `[base, base + passo, base + 2 × passo]`. Sem valores, `[]`.
- `workTicks`: o topo é o maior valor arredondado para cima num múltiplo de `2 × 10^(dígitos do valor em kg − 2)` quilos; devolve `[0, topo / 2, topo]`. Com todos os valores zero, `[0]`.
- `xPositions`: pontos espaçados por igual entre `padding` e `width − padding`; um ponto só fica no centro.
- `yPosition`: proporcional entre a primeira e a última marca; com uma marca só, a base (`height`).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// evolution.test.ts — today = '2026-11-30'
it('keeps the points of the last month, three months, six months or all');
// points on 2026-08-30, 2026-08-31, 2026-10-30, 2026-10-31 → '1m' keeps 10-30 and 10-31;
// '3m' keeps 08-30 on; 'all' keeps the four
expect(describeLoadChange([p(55000), p(65000)], '3m')).toBe('10 kg a mais em 3 meses');
expect(describeLoadChange([p(65000), p(62500)], '1m')).toBe('2,5 kg a menos em 1 mês');
expect(describeLoadChange([p(60000), p(60000)], '6m')).toBe('mesma carga em 6 meses');
expect(describeLoadChange([p(55000), p(65000)], 'all')).toBe('10 kg a mais desde o início');
expect(describeLoadChange([p(55000)], '3m')).toBe('primeiro registro'); // Review Focus 1
expect(describeLoadChange([], '3m')).toBe('');

// chartScale.test.ts
expect(loadTicks([55000, 57500, 60000, 65000])).toEqual([55000, 60000, 65000]);
expect(loadTicks([60000])).toEqual([60000, 62500, 65000]);
expect(loadTicks([20000, 100000])).toEqual([0, 50000, 100000]);
expect(loadTicks([])).toEqual([]);
expect(workTicks([1163000, 1250000])).toEqual([0, 700000, 1400000]);
expect(workTicks([885000])).toEqual([0, 450000, 900000]);
expect(workTicks([0, 0])).toEqual([0]); // Review Focus 2
expect(xPositions(3, 300, 20)).toEqual([20, 150, 280]);
expect(xPositions(1, 300, 20)).toEqual([150]);
expect(yPosition(60000, [55000, 60000, 65000], 100)).toBe(50);
expect(yPosition(0, [0], 100)).toBe(100);
expect(monthLabels(['2026-09-20', '2026-09-27', '2026-10-04', '2026-11-02'])).toEqual(['set', null, 'out', 'nov']);
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar os dois módulos**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis
git commit -m "feat: add exercise evolution rules and chart scales"
```

### Task 3: Regras puras: simulador

**Files:**

- Create: `src/domain/analysis/simulator.ts`
- Test: `src/domain/analysis/simulator.test.ts`

**Interfaces:**

- Consumes: `setWork`, `formatWork` (tarefa 1).
- Produces:

```ts
export type Combination = { sets: number; reps: number; loadGrams: number };
export const MIN_COMBINATIONS = 2;
export const MAX_COMBINATIONS = 6;
export const DEFAULT_COMBINATION: Combination; // 1 set, 10 reps, 50 kg
export function combinationLetter(index: number): string; // "A", "B", ...
export function combinationWork(c: Combination): number;
export function barFraction(list: Combination[], index: number): number; // 0 to 1
export function describeDifference(list: Combination[]): string | null;
export function fromLastSession(sets: { loadGrams: number; reps: number }[]): Combination | null;
```

Regras:

- `combinationWork`: séries × repetições × carga.
- `barFraction`: o trabalho da combinação dividido pelo maior trabalho da lista; 0 quando o maior é zero.
- `describeDifference` compara a de maior trabalho com a de menor (em empate, a de letra mais baixa): `"A combinação A gera 325 kg a mais de trabalho que a B, 58% a mais."`. A porcentagem é sobre a menor, arredondada ao inteiro. Se a menor é zero, a frase termina em `"que a B."`, sem porcentagem. Todas iguais: `"As combinações geram o mesmo trabalho."`. Menos de duas: `null`.
- `fromLastSession`: séries = quantas séries de trabalho foram feitas; carga e repetições = as da série mais pesada (em empate, a primeira). Sem séries, `null`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
const a = { sets: 1, reps: 15, loadGrams: 59000 }; // 885 kg
const b = { sets: 1, reps: 8, loadGrams: 70000 }; // 560 kg
const c = { sets: 2, reps: 6, loadGrams: 72500 }; // 870 kg
expect(formatWork(combinationWork(a))).toBe('885 kg');
expect(describeDifference([a, b])).toBe('A combinação A gera 325 kg a mais de trabalho que a B, 58% a mais.');
expect(describeDifference([b, a])).toBe('A combinação B gera 325 kg a mais de trabalho que a A, 58% a mais.');
expect(describeDifference([a, b, c])).toBe('A combinação A gera 325 kg a mais de trabalho que a B, 58% a mais.');
expect(describeDifference([a, a])).toBe('As combinações geram o mesmo trabalho.');
expect(describeDifference([a, { sets: 1, reps: 10, loadGrams: 0 }])).toBe('A combinação A gera 885 kg a mais de trabalho que a B.'); // Review Focus 2
expect(describeDifference([a])).toBeNull();
expect(barFraction([a, b], 0)).toBe(1);
expect(barFraction([a, b], 1)).toBeCloseTo(560 / 885);
expect(barFraction([{ sets: 1, reps: 10, loadGrams: 0 }, { sets: 1, reps: 5, loadGrams: 0 }], 0)).toBe(0);
expect(fromLastSession([{ loadGrams: 60000, reps: 10 }, { loadGrams: 65000, reps: 10 }, { loadGrams: 65000, reps: 8 }])).toEqual({ sets: 3, reps: 10, loadGrams: 65000 });
expect(fromLastSession([])).toBeNull();
expect(combinationLetter(2)).toBe('C');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/simulator.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar `simulator.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis
git commit -m "feat: add work simulator rules"
```

### Task 4: Repositório: consultas das análises

**Files:**

- Create: `src/db/repositories/analysisQueries.ts`
- Test: `src/db/repositories/analysisQueries.test.ts`

**Interfaces:**

- Consumes: `getWorkout`; `workoutWork`, `workByExercise`, `workByGroup`, `exerciseWork`; `EvolutionPoint`; `workoutTitle`, `workoutShortTitle`; `formatMonthTitle`.
- Produces:

```ts
export type HistoryFilter = 'all' | 'completed' | 'incomplete';
export type HistoryItem = {
  id: string;
  title: string;
  status: WorkoutStatus;
  date: string;
  timesKnown: boolean;
  durationMs: number;
  work: number;
};
export type HistoryMonth = { title: string; items: HistoryItem[] }; // "novembro de 2026"
export function listHistory(db: Db, filter: HistoryFilter): HistoryMonth[];

export type WorkoutAnalysis = {
  workout: Workout;
  work: number;
  previousWork: number | null;
  byExercise: { name: string; work: number }[];
  byGroup: { group: string; work: number }[];
};
export function getWorkoutAnalysis(db: Db, id: string): WorkoutAnalysis | null;
export function getExerciseEvolution(db: Db, exerciseId: string): EvolutionPoint[];
export function getLastSessionSets(
  db: Db,
  exerciseId: string,
): { date: string; sets: { loadGrams: number; reps: number }[] } | null;
```

Regras:

- `listHistory`: treinos encerrados (`completed` e `incomplete`), do mais novo para o mais antigo por `date` e depois `startedAt`, agrupados por mês. O treino em andamento não aparece.
- `getWorkoutAnalysis`: `previousWork` é o trabalho do treino encerrado mais recente da mesma ficha e mesmo `variationIndex` que começou antes deste; `null` se não há. Devolve `null` para treino inexistente.
- `getExerciseEvolution`: um ponto por treino encerrado em que o exercício (pelo `exerciseId` do treino, isto é, o que foi feito de verdade) tem pelo menos uma série de trabalho feita, do mais antigo para o mais novo.
- `getLastSessionSets`: as séries de trabalho feitas do exercício no treino encerrado mais recente em que ele tem alguma.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('lists ended workouts newest first, grouped by month, with their work');
it('filters completed and incomplete workouts, and leaves the one in progress out');
it('lists a workout without times, with zero duration and timesKnown false'); // Review Focus 3
it('analyses a workout: total, per exercise in order, per group');
it('compares with the previous workout of the same routine and variation only');
it('has no previous work the first time a variation is done');
it('builds one evolution point per workout where the exercise has a done work set');
it('counts a replaced exercise for the exercise that was really done'); // Review Focus 5
it('keeps the evolution of an archived exercise, under its current name');
it('returns the done work sets of the last session, or null when never done');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/analysisQueries.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db
git commit -m "feat: add analysis queries"
```

### Task 5: Gráficos e estado vazio

Telas de referência: `07-exercicios`, quadro 2 (linha e barras); `09-analises-e-configuracoes`, quadro 2 (barras horizontais); `15-analises-estados-complementares`, quadros 3 e 4 (estado vazio).

**Files:**

- Create: `src/features/analysis/charts/LineChart.tsx`, `charts/BarChart.tsx`, `charts/WorkBarRow.tsx`, `src/features/analysis/EmptyState.tsx`
- Test: `charts/LineChart.test.tsx`, `charts/BarChart.test.tsx`, `charts/WorkBarRow.test.tsx`, `EmptyState.test.tsx`

**Interfaces:**

- Consumes: `loadTicks`, `workTicks`, `xPositions`, `yPosition`, `monthLabels`; `formatLoad`, `formatWork`; `formatDayMonth` por data ISO.
- Produces:

```ts
export type ChartPoint = { date: string; value: number };
export function LineChart(props: {
  points: ChartPoint[]; // value = load in grams
  selected: number | null;
  onSelect: (index: number | null) => void;
}): JSX.Element;
export function BarChart(props: {
  points: ChartPoint[]; // value = work in gram-reps
  selected: number | null;
  onSelect: (index: number | null) => void;
}): JSX.Element;
export function WorkBarRow(props: { label: string; work: number; fraction: number }): JSX.Element;
export function EmptyState(props: { icon: IconName; title: string; message?: string }): JSX.Element;
```

Regras:

- Os dois gráficos têm a mesma largura e as mesmas posições horizontais, para os pontos de um ficarem acima das barras do outro. Três marcas no eixo vertical, com o valor escrito (`"60"`, `"1.400"`), e os meses embaixo.
- Tocar num ponto ou numa barra o seleciona e mostra a etiqueta `"26/11: 65 kg"` (ou `"26/11: 1.250 kg"`); tocar de novo tira a seleção. Cada ponto e cada barra tem alvo de toque de pelo menos 44 de altura e rótulo de acessibilidade com a mesma frase.
- Linha em `colors.text` com pontos; barras em `colors.accent`; a seleção destacada.
- Um ponto só: o ponto (ou a barra) no centro, sem linha. Nenhum ponto: o componente não desenha nada.
- `WorkBarRow`: o rótulo à esquerda, `formatWork` à direita e, embaixo, a barra com largura proporcional a `fraction`. Com trabalho zero, o valor em `colors.textFaint` e nenhuma barra.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('draws one point per workout, the three axis values and the month labels'); // LineChart
it('shows "26/11: 65 kg" for the selected point and clears it on a second press');
it('draws a single point without a line, and nothing without points'); // Review Focus 1
it('draws one bar per workout and shows "26/11: 1.250 kg" for the selected one'); // BarChart
it('draws no bar height for a workout with zero work');
it('shows the label, the work and a proportional bar'); // WorkBarRow
it('shows "0 kg" and no bar for zero work'); // Review Focus 2
it('shows the title and the message'); // EmptyState
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/analysis
git commit -m "feat: add line, bar and work-row charts"
```

### Task 6: Simulador de trabalho

Telas de referência: `09-analises-e-configuracoes`, quadro 3; `15-analises-estados-complementares`, quadros 1 e 2.

**Files:**

- Create: `src/features/analysis/useSimulator.ts`, `CombinationCard.tsx`, `SimulatorView.tsx`
- Test: `SimulatorView.test.tsx`, `useSimulator.test.ts`

**Interfaces:**

- Consumes: tarefa 3 inteira; `getLastSessionSets`, `getExercise`; `NumberPad`, `pressKey`, `parsePadValue` (entrega 2); `usePickerResult`; `formatLoad`, `formatWork`, `formatDayMonth`.
- Produces:

```ts
// useSimulator.ts — the list lives in the module, so it survives leaving and returning to the tab
export type SimulatorItem = Combination & { source: string | null }; // "Remada curvada, 26/11"
export function useSimulator(): {
  items: SimulatorItem[];
  update(index: number, patch: Partial<Combination>): void;
  add(): void;
  remove(index: number): void;
  fill(index: number, combination: Combination, source: string): void;
};
export function resetSimulatorForTests(): void;
export function SimulatorView(): JSX.Element;
```

Regras:

- Começa com duas combinações iguais a `DEFAULT_COMBINATION`. Nada é gravado no banco; a lista dura enquanto o app está aberto.
- Texto do topo: `"Compare combinações de séries, repetições e carga pelo trabalho."`. Abaixo, o botão "Usar a última sessão de um exercício".
- Cada cartão: `"Combinação A"`, o trabalho (`"885 kg"` e `"de trabalho"`), a barra proporcional (`barFraction`), e três campos: "Séries", "Repetições" (em `colors.reps`) e "Carga" (com `"kg"`). Se a combinação veio de um exercício, a legenda `source` sob o título. Com mais de duas combinações, cada cartão tem o botão de remover (rótulo `"Remover combinação C"`).
- Tocar num campo abre o teclado numérico para ele; "OK" grava e fecha. Limites: séries de 1 a 99, repetições de 1 a 999, carga de 0 a 999,9. Mudar um campo à mão apaga a legenda `source`.
- Embaixo dos cartões, o quadro com a frase de `describeDifference`.
- "Adicionar combinação" acrescenta uma `DEFAULT_COMBINATION`; some ao chegar em `MAX_COMBINATIONS`.
- "Usar a última sessão de um exercício" abre o seletor em modo `single`. Com o exercício escolhido: `getLastSessionSets` e `fromLastSession` preenchem a combinação A, com `source` = nome do exercício e a data. Se o exercício nunca foi feito, toast `"Este exercício ainda não foi feito."` e nada muda.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('starts with two combinations and the sentence saying they are equal');
it('recalculates the work, the bars and the sentence when a field changes');
// set A to 1 × 15 × 59 and B to 1 × 8 × 70 → 885 kg, 560 kg, the spec's sentence
it('types a load with a comma on the number pad');
it('refuses zero sets and zero reps, and accepts zero load');
it('adds combinations up to six and then hides the button');
it('removes a combination only when there are more than two');
it('fills combination A from the last session of the chosen exercise, with its caption');
it('says so and changes nothing when the exercise was never done');
it('keeps the combinations after the view is mounted again');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/analysis
git commit -m "feat: add the work simulator"
```

### Task 7: Área Análises: histórico de treinos

Telas de referência: `09-analises-e-configuracoes`, quadro 1; `15-analises-estados-complementares`, quadro 3.

**Files:**

- Create: `src/features/analysis/useHistory.ts`, `HistoryList.tsx`
- Modify: `src/features/analysis/AnalysisScreen.tsx` (deixa de ser a tela provisória), `src/features/today/TodayScreen.tsx` (destino do aviso)
- Delete: `src/features/workout/IncompleteWorkoutsScreen.tsx`, seu teste, e `app/workouts/incomplete.tsx`
- Test: `AnalysisScreen.test.tsx`, `HistoryList.test.tsx`, ajuste em `TodayScreen.test.tsx`

**Interfaces:**

- Consumes: `listHistory`, `HistoryFilter`; `SimulatorView`; `EmptyState`; `formatWork`, `formatMinutes`, `shortWeekday`; `Segmented`, `Chip`.
- Produces: a aba Análises aceita o parâmetro de rota `filter` (`'incomplete'`), que abre o histórico já filtrado.

Regras:

- Topo: "Análises" e o seletor "Histórico" / "Simulador". Abre em "Histórico".
- Histórico: os filtros "Todos", "Concluídos" e "Não concluídos"; os treinos agrupados por mês, com o título do mês. Cada linha: o dia do mês e o dia da semana abreviado, o título do treino, o relógio com a duração (nada quando `timesKnown` é falso), o aviso `"não concluído"` quando for o caso, e à direita o trabalho com a palavra `"trabalho"` embaixo.
- Tocar numa linha abre `/workout/<id>/analysis`.
- Sem treinos: `EmptyState` com `"Nenhum treino por aqui ainda"` e `"Os treinos aparecem aqui depois de encerrados."`. Filtro sem resultado: `"Nenhum treino concluído"` ou `"Nenhum treino não concluído"`, sem a segunda linha.
- O histórico relê no foco e a cada `notifyWorkoutsChanged`.
- Na tela Hoje, o aviso de não concluídos com mais de um treino passa a abrir a aba Análises com `filter=incomplete`. A lista separada de não concluídos é removida.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('opens on the history, with workouts grouped by month, newest first');
it('shows day, title, duration, work and the incomplete mark in each row');
it('shows no duration for a workout without times'); // Review Focus 3
it('filters completed and incomplete workouts');
it('opens the analysis of the workout that was pressed');
it('shows the empty state with no workouts, and its own text for an empty filter'); // Review Focus 1
it('switches to the simulator and back');
it('opens already filtered when the route asks for incomplete workouts');
it('opens the filtered history from the Today banner with more than one'); // TodayScreen
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis src/features/today`. Expected: FAIL.

- [ ] **Step 3: Implementar e remover a lista antiga**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A app src
git commit -m "feat: add the workout history to the analysis area"
```

### Task 8: Análise de um treino

Telas de referência: `09-analises-e-configuracoes`, quadro 2; `15-analises-estados-complementares`, quadro 5; `04-calendario`, quadro "Dia" (o ícone de gráfico).

**Files:**

- Create: `src/features/analysis/WorkoutAnalysisScreen.tsx`, `app/workout/[id]/analysis.tsx`
- Modify: `src/features/calendar/DayView.tsx` (ícone de análise)
- Test: `WorkoutAnalysisScreen.test.tsx`, acréscimo em `DayView.test.tsx`

**Interfaces:**

- Consumes: `getWorkoutAnalysis`; `formatWork`, `compareWork`; `WorkBarRow`; `workoutTitle`, `formatDayTitle`, `formatTime`, `formatMinutes`; `TopBar`.

Regras:

- Barra com voltar e "Análise do treino". Título por `workoutTitle`; a marca `"concluído"` (cheia, amarela) ou `"não concluído"` (contorno amarelo, com aviso); a data por extenso (`"quinta, 26 de novembro"`).
- Cartão "Duração": `"42 min"` e, embaixo, `"18:20 a 19:02, previsto 44 min"`. Sem horário: `"–"` e `"horário não informado, previsto 44 min"`.
- Cartão "Trabalho total": `formatWork` e, embaixo, `compareWork` com o rótulo da variação.
- "Trabalho por exercício" e "Trabalho por grupo muscular": uma `WorkBarRow` por item, com `fraction` = trabalho dividido pelo maior da lista (0 quando o maior é zero).
- No fim, "Ver as séries deste treino", que abre a aba Calendário na visão de dia, na data do treino.
- Treino inexistente ou em andamento: volta para a tela anterior.
- Na visão de dia do calendário, cada treino encerrado ganha, ao lado do título, o botão com o ícone de gráfico e rótulo de acessibilidade "Ver análise deste treino", que abre esta tela.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('shows the duration against the estimate and the total work against the previous time');
it('says "primeira vez da B2" when there is no earlier workout of the variation');
it('lists the work per exercise and per group with proportional bars');
it('shows an exercise with nothing done as "0 kg" and no bar');
it('handles a workout where every load is zero'); // Review Focus 2: no NaN, no bar
it('shows the incomplete mark and no invented duration for a workout without times'); // Review Focus 3
it('opens the day of the workout in the calendar from "Ver as séries deste treino"');
it('opens the analysis from the chart button of the day view'); // DayView
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis src/features/calendar`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app src
git commit -m "feat: add the workout analysis screen"
```

### Task 9: Evolução de um exercício

Telas de referência: `07-exercicios`, quadro 2; `15-analises-estados-complementares`, quadro 4.

**Files:**

- Create: `src/features/exercises/ExerciseEvolutionScreen.tsx`, `app/exercises/evolution/[id].tsx`
- Modify: `src/features/exercises/ExerciseListScreen.tsx` (o toque abre a evolução)
- Test: `ExerciseEvolutionScreen.test.tsx`, ajuste em `ExerciseListScreen.test.tsx`

**Interfaces:**

- Consumes: `getExercise`, `getExerciseEvolution`; `filterByPeriod`, `describeLoadChange`, `PERIOD_OPTIONS`; `LineChart`, `BarChart`, `EmptyState`; `formatLoad`, `formatWork`, `formatDayMonth`; `Segmented`, `Tag`, `IconButton`.

Regras:

- Na lista de exercícios, tocar num exercício passa a abrir `/exercises/evolution/<id>`. O cadastro continua em `/exercises/<id>`, aberto pelo lápis da tela de evolução. A lista de arquivados continua abrindo o cadastro.
- Barra com voltar, "Exercício" e o botão de lápis (rótulo "Editar exercício"). Abaixo, o nome e a tag do grupo.
- Seletor de período com `PERIOD_OPTIONS`, abrindo em "3 meses".
- "Maior carga por treino": à direita a maior carga do último treino do período (`"65 kg"`) e, embaixo, `describeLoadChange`; depois o `LineChart`.
- "Trabalho por treino": à direita o trabalho do último treino do período; depois o `BarChart`. Selecionar um ponto num gráfico seleciona o mesmo treino no outro.
- "Treinos com este exercício": do mais novo para o mais antigo, dentro do período: a data (`"26/11"`), o título curto do treino, as séries de trabalho feitas (`"60 × 10, 65 × 10"`, com as repetições em `colors.reps`) e `"trabalho 1.250 kg"`. Tocar abre a análise daquele treino.
- Exercício nunca feito: o seletor de período apagado e `EmptyState` com `"Este exercício ainda não foi feito"` e `"Os gráficos aparecem depois do primeiro treino com ele."`. Período sem treinos, mas com treinos fora dele: `EmptyState` com `"Nenhum treino neste período"`.
- Exercício inexistente: volta para a tela anterior.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('opens the evolution from the exercise list and the form from the pencil');
it('shows the heaviest load of the last workout and how it changed in the period');
it('shows the work of the last workout and one bar per workout');
it('selects the same workout in both charts');
it('changes the period and recalculates everything');
it('lists the workouts newest first, with their work sets and work, and opens one');
it('shows the empty state for an exercise never done'); // Review Focus 1
it('shows "primeiro registro" and single-point charts for one workout');
it('says there is no workout in the period when there are older ones');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/exercises`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app src
git commit -m "feat: add the exercise evolution screen"
```

### Task 10: Versão 1.0.0 no celular (feita pelo orquestrador)

**Files:**

- Modify: `app.json` (`version` `1.0.0`, `android.versionCode` `4`), `package.json`, `README.md`

- [ ] **Step 1: Subir a versão e rodar todas as verificações**

- [ ] **Step 2: Provar a atualização no emulador**

Instalar a `v0.3.0` num emulador limpo, fazer pelo menos três treinos de duas fichas (um deles não concluído, um só com peso do corpo) e instalar esta versão com `adb install -r`. Expected: os dados continuam; o histórico lista os treinos com o trabalho; a análise de um treino compara com a vez anterior; a evolução de um exercício mostra os dois gráficos; o simulador reproduz o exemplo da spec (885 kg contra 560 kg, 58% a mais).

- [ ] **Step 3: Compilar e instalar no S23** — `bash scripts/build-apk.sh` e `bash scripts/install-apk.sh <ip:porta>`, com a mesma assinatura. Nunca desinstalar.

- [ ] **Step 4: Conferência no aparelho, com o usuário**

- tudo o que foi registrado nas versões anteriores continua lá;
- Análises abre no histórico, com filtro de concluídos e não concluídos;
- tocar num treino mostra duração, trabalho total, comparação com a vez anterior e as barras por exercício e por grupo;
- tocar num exercício abre a evolução, com os dois gráficos, o período e a lista de treinos; o lápis abre o cadastro;
- tocar num ponto do gráfico mostra o valor daquele dia;
- o simulador compara combinações, aceita vírgula na carga e parte da última sessão de um exercício;
- o ícone de gráfico na visão de dia do calendário abre a análise do treino;
- o trabalho não aparece em nenhuma tela de registro do treino.

- [ ] **Step 5: Documentar e publicar (perguntar antes)**

README: as quatro entregas feitas. Perguntar antes de enviar, criar a etiqueta `v1.0.0` e juntar na `main`.

- [ ] **Step 6: Lembrar o usuário das pendências anotadas**

Sem esperar ele pedir: o exercício medido por tempo (prancha) e o nome próprio das variações, os dois registrados na spec como "para depois do app pronto", cada um precisando de telas desenhadas e aprovadas antes de construir.
