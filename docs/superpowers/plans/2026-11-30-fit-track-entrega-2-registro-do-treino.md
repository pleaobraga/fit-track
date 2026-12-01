# fit-track, entrega 2: registro do treino — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que o usuário escolha uma ficha na tela Hoje, confira o treino, registre cada série com a barra de anilhas, pause, encerre, retome e corrija treinos, com tudo gravado no celular a cada série, e instalar essa versão por cima da que já está no aparelho sem perder nenhum dado.

**Architecture:** As mesmas três camadas da entrega 1. Regras puras novas em `src/domain/workouts/` (estimativa, relógio do treino, seleção de série, pré-preenchimento). Três tabelas novas e um repositório `src/db/repositories/workouts.ts`, que grava cada série concluída em transação própria. Telas em `src/features/workout/` e `src/features/today/`, lendo o treino do banco a cada mudança: o banco é a única fonte de verdade do treino em andamento, e a tela só guarda a série ainda não gravada.

**Tech Stack:** O da entrega 1, sem dependência nova: Expo SDK 58, React Native 0.88, Expo Router, expo-sqlite, Drizzle ORM `1.0.0-rc.6`, react-native-svg, Jest com `@testing-library/react-native` 14.

**Spec:** [docs/superpowers/specs/2026-11-30-fit-track-design.md](../specs/2026-11-30-fit-track-design.md), seções 5.2 (alternância de variações), 5.5 (o treino do dia), 5.6 (cálculos) e 5.9 (aparência). Telas de referência em [docs/superpowers/specs/telas/](../specs/telas/README.md): `01-comecar-treino`, `02-registrar-serie-e-pausar`, `03-nao-concluido-e-toasts`, `10-treino-estilo-final` e `13-treino-estados-complementares`. Cada tarefa de interface cita a tela e o quadro que implementa: abra o `.html` da tela para tirar medidas, cores e textos.

Este é o segundo de quatro planos: (1) base, exercícios e fichas, concluída e etiquetada `v0.1.0`; (2) registro do treino; (3) planejamento e calendário; (4) análises.

## O que entra e o que fica para depois

Entra: tela Hoje com as fichas para começar, "Conferir o treino", registro de série, navegação entre exercícios, trocar, pular e acrescentar exercício, pausa, encerramento, resumo do treino, treino não concluído, correção de séries, pré-preenchimento, estimativa de duração, alternância de variações, e as três lacunas da entrega 1 que dependiam de existir treino (ficha usada não pode ser excluída, "última vez em" na lista de exercícios, ficha arquivada aberta para consulta).

Fica para a entrega 3 (planejamento e calendário): o cartão "Programada para hoje", o dia de cada ficha nas linhas da tela Hoje, "Não fui", faltas, calendário, lançar um treino em data passada e ajustar início e fim à mão.

Fica para a entrega 4 (análises): histórico de treinos, análise de um treino, simulador, evolução do exercício e a exibição do trabalho (carga × repetições).

## Global Constraints

- Plataforma: só Android. Aparelho de referência: Samsung Galaxy S23, Android 17, One UI 9.0.
- Tudo local: nenhuma chamada de rede, nenhum serviço externo.
- **O celular já tem dados reais.** A migração `drizzle/20261130185123_great_puff_adder/` nunca é editada nem renomeada; toda mudança de banco é uma migração nova. Nenhuma migração desta entrega altera ou recria tabela existente: só cria tabelas. O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando.
- Interface inteira em português do Brasil, com vírgula decimal (`62,5`) e datas `dd/mm/aaaa` ou `dd/mm`. Código inteiro em inglês: identificadores, tabelas, comentários, nomes de testes, mensagens de commit.
- Tema escuro único. Nenhuma cor escrita à mão fora de `src/theme/tokens.ts`. Aquecimento é `colors.warmup`, trabalho é `colors.accent`, repetições são `colors.reps`, carga é `colors.text`. Desde 30/11/2026 `colors.reps` tem o mesmo valor de `colors.text` (o usuário pediu as repetições em branco); continue usando o nome `colors.reps` para repetições. O app não usa verde em lugar nenhum.
- Ícones só por `src/ui/Icon.tsx` (lucide-react-native). Fontes Barlow e Barlow Condensed.
- Todo registro tem `id` (UUID de `newId()`), `createdAt` e `updatedAt` em milissegundos. Carga sempre em gramas, como inteiro.
- Cada série concluída é gravada na hora, em transação própria. Nada do treino em andamento vive só na memória, exceto a série ainda não concluída que está na tela.
- Uma ação que apaga nunca fica encostada no botão principal da tela, e a que não tem volta pede confirmação.
- Todo erro passa por `reportError` (toast "Aconteceu um erro" + registro local). Nenhum `catch` vazio. Regras violadas pelo usuário são `ValidationError` (de `src/db/types.ts`), mostradas como toast com a própria mensagem. Dados de treino não entram no log.
- A tela de registrar série não mostra hora de início, tempo decorrido, descanso nem trabalho. Esses dados aparecem só no resumo.
- Repositório público: nenhum dado pessoal, chave ou dado real de treino no git. `.superpowers/`, `android/` e `dist/` ficam fora.
- TypeScript estrito, sem `any` explícito. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit; nunca `--no-verify`.
- Telas ficam em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha, e nenhum teste fica dentro de `app/`. Testes ficam ao lado do arquivo testado. Repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()`.
- Datas em testes são montadas por componentes locais (`new Date(2026, 10, 30, 18, 42)`), nunca por texto ISO em UTC.
- Os trechos de teste deste plano são esboços: todo teste listado precisa de asserções reais que correspondam ao seu nome, adaptadas às APIs instaladas (`await render(...)` no `@testing-library/react-native` 14).

## Review Focus

Cinco condições que a spec implica e que os testes das tarefas, sem estes acréscimos, não exercitariam. Cada uma tem o seu teste na tarefa indicada.

1. **Atualizar por cima de dados reais.** O banco do celular tem exercícios e fichas criados na entrega 1. A migração nova roda sobre esse banco sem tocar em nenhuma linha e deixa `foreign_key_check` limpo. Teste na tarefa 1.
2. **App fechado no meio do treino.** Depois de concluir uma série, um banco lido do zero mostra essa série, a posição do exercício em que o usuário estava e o relógio coerente. Remontar a tela de registro não perde nada. Testes nas tarefas 6 e 11.
3. **Treino esquecido aberto e virada do dia.** Aberto em outro dia, o treino em andamento é encerrado como não concluído com fim na última série, ou descartado se não teve série. Um treino iniciado às 23:50 com série concluída à 00:05 não é encerrado à 00:10. Testes nas tarefas 2 e 7.
4. **Toque duplo.** Dois toques seguidos em "Concluir série" gravam uma série, não duas; dois toques em "Iniciar treino" criam um treino, não dois. Testes nas tarefas 10 e 11.
5. **Ficha ou exercício mudados depois.** Editar a ficha, mudar as séries previstas ou arquivar um exercício depois de um treino não muda nada no que o treino mostra; uma ficha com treino não pode ser excluída. Testes nas tarefas 5 e 7.

---

## File Structure

```text
drizzle/<timestamp>_workouts/         migração nova: três tabelas (gerada)
src/db/schema.ts                      + workouts, workoutExercises, workoutSets
src/db/repositories/workouts.ts       iniciar, ler, gravar séries, mudar exercícios
src/db/repositories/workoutLifecycle.ts  pausar, encerrar, retomar, excluir, treino esquecido
src/db/repositories/workoutQueries.ts    listas para a tela Hoje, "última vez", contagens
src/domain/workouts/
  types.ts        Workout, WorkoutExercise, WorkoutSet, SetKind, WorkoutStatus
  titles.ts       "Ficha A, variação A1" e "Ficha A1"
  estimate.ts     duração estimada e seus formatos
  timing.ts       relógio do treino: iniciar, pausar, retomar, série feita, encerrar, reabrir
  progress.ts     concluído ou não, número da série dentro do tipo, contagem por tipo
  selection.ts    qual série está na vez; o seletor de tipo; a série ainda não gravada
  prefill.ts      valores iniciais de carga e repetições; a linha da última vez
src/domain/dates.ts                   + formatLongDate, formatDayMonth, formatTime, weekdayName
src/features/workout/
  useWorkout.ts                       lê o treino e relê a cada mudança
  PlateBar.tsx, Plate.tsx, MiniPlates.tsx, plateBarLayout.ts
  NumberPad.tsx, ValueStepper.tsx, SetCard.tsx
  WorkoutTopBar.tsx, ExerciseNav.tsx, WorkoutExerciseBlock.tsx
  ReviewWorkoutScreen.tsx, useReviewDraft.ts, ReviewExerciseRow.tsx, RoutineSwitchSheet.tsx
  LogSetScreen.tsx, useLogSet.ts
  WorkoutScreen.tsx, WorkoutSummaryScreen.tsx, WorkoutDetailScreen.tsx
  IncompleteWorkoutsScreen.tsx
src/features/today/
  TodayScreen.tsx, useToday.ts, StartRow.tsx, WorkoutCard.tsx, IncompleteBanner.tsx
src/features/routines/ArchivedRoutineScreen.tsx   ficha arquivada, só para consulta
app/workout/review.tsx
app/workout/[id]/index.tsx
app/workout/[id]/exercise/[position].tsx
app/workouts/incomplete.tsx
app/routines/view/[id].tsx
```

`src/features/workout/` não importa nada de `src/features/routines/` além de tipos; o que as duas áreas partilham (`describeSets`, `variationLabel`) já está em `src/domain/routines/`.

---

### Task 1: Tabelas do treino e migração

**Files:**

- Modify: `src/db/schema.ts`
- Create: `drizzle/<timestamp>_workouts/` (gerado), e `drizzle/migrations.js` regenerado
- Test: `src/db/workoutsSchema.test.ts`

**Interfaces:**

- Consumes: `entityColumns`, `routines`, `exercises` de `src/db/schema.ts`; `createTestDb`, `migrateWithForeignKeysOff`.
- Produces, em `src/db/schema.ts`:
  - `workouts`: `...entityColumns`, `routineId` (texto, obrigatório, referência a `routines.id`), `routineName` (texto), `routineVersion` (inteiro), `variationIndex` (inteiro, a partir de 0), `variationLabel` (texto), `variationCount` (inteiro), `restSeconds` (inteiro, obrigatório: o descanso da ficha ou o padrão das configurações no momento do início), `estimatedSeconds` (inteiro), `status` (texto: `'in_progress' | 'completed' | 'incomplete'`, com `check`), `date` (texto `yyyy-mm-dd`, dia local do início), `startedAt` (inteiro), `endedAt` (inteiro, nulo enquanto em andamento), `pausedAt` (inteiro, nulo se não está pausado), `segmentStartedAt` (inteiro, obrigatório), `elapsedMs` (inteiro, padrão 0), `lastSetAt` (inteiro, nulo), `elapsedAtLastSetMs` (inteiro, padrão 0), `currentPosition` (inteiro, padrão 0). Índices em `routineId`, `status` e `date`.
  - `workoutExercises`: `...entityColumns`, `workoutId` (referência a `workouts.id`), `exerciseId` (referência a `exercises.id`), `originalExerciseId` (referência a `exercises.id`, nulo se não houve troca), `position` (inteiro), `skipped` (booleano, padrão falso). Índices em `workoutId` e `exerciseId`.
  - `workoutSets`: `...entityColumns`, `workoutExerciseId` (referência a `workoutExercises.id`), `kind` (`'warmup' | 'work'`, com `check`), `position` (inteiro), `planned` (booleano: veio da ficha no início), `plannedLoadGrams` e `plannedReps` (inteiros, nulos), `loadGrams` e `reps` (inteiros, nulos), `completedAt` (inteiro, nulo: série feita é a que tem `completedAt`). Índice em `workoutExerciseId`.
  - Nenhuma chave estrangeira com `ON DELETE CASCADE`, como no resto do esquema.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// src/db/workoutsSchema.test.ts
it('creates the three workout tables on a fresh database');
// insert a routine (saveTestRoutine), a workout, one exercise, one set; read them back
it('refuses a workout whose routine does not exist'); // foreign key
it('refuses a set kind other than warmup or work'); // check
it('refuses a status other than in_progress, completed or incomplete'); // check
it('adds the tables to a delivery 1 database without touching its rows');
// 1. open :memory: with better-sqlite3 and apply ONLY the first migration: copy
//    drizzle/20261130185123_great_puff_adder into a temp folder and migrate from it
// 2. seedDatabase + saveRoutine (two variations); record count(*) of every table
// 3. migrate again from the real drizzle/ folder, through migrateWithForeignKeysOff
// 4. every recorded count is unchanged, PRAGMA foreign_key_check returns no row,
//    and workouts / workout_exercises / workout_sets exist and are empty
it('lists both migrations in drizzle/migrations.js'); // read the file as text: two imports
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/db/workoutsSchema.test.ts`
Expected: FAIL, as tabelas não existem.

- [ ] **Step 3: Declarar as tabelas e gerar a migração**

Acrescentar as três tabelas ao fim de `src/db/schema.ts`. Gerar com `pnpm exec drizzle-kit generate --name workouts`. Conferir que o SQL gerado só tem `CREATE TABLE` e `CREATE INDEX` das três tabelas novas, sem nenhum `ALTER`, `DROP` ou recriação de tabela existente. Não tocar na pasta da primeira migração.

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test src/db && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db drizzle
git commit -m "feat: add workout tables with a new migration"
```

### Task 2: Regras puras: tipos, títulos, estimativa e relógio

**Files:**

- Create: `src/domain/workouts/types.ts`, `titles.ts`, `estimate.ts`, `timing.ts`
- Modify: `src/domain/dates.ts`
- Test: `src/domain/workouts/titles.test.ts`, `estimate.test.ts`, `timing.test.ts`, `src/domain/dates.test.ts`

**Interfaces:**

- Produces:

```ts
// types.ts
export type SetKind = 'warmup' | 'work';
export type WorkoutStatus = 'in_progress' | 'completed' | 'incomplete';
export type WorkoutSet = {
  id: string;
  kind: SetKind;
  planned: boolean;
  plannedLoadGrams: number | null;
  plannedReps: number | null;
  loadGrams: number | null;
  reps: number | null;
  completedAt: number | null;
};
export type WorkoutExercise = {
  id: string;
  exerciseId: string;
  exerciseName: string;
  groupName: string;
  originalExerciseName: string | null;
  skipped: boolean;
  sets: WorkoutSet[];
};
export type Timing = {
  startedAt: number;
  endedAt: number | null;
  pausedAt: number | null;
  segmentStartedAt: number;
  elapsedMs: number;
  lastSetAt: number | null;
  elapsedAtLastSetMs: number;
};
export type Workout = Timing & {
  id: string;
  routineId: string;
  routineName: string;
  routineVersion: number;
  variationIndex: number;
  variationLabel: string;
  variationCount: number;
  restSeconds: number;
  estimatedSeconds: number;
  status: WorkoutStatus;
  date: string;
  currentPosition: number;
  exercises: WorkoutExercise[];
};

// titles.ts
export function workoutTitle(w: { routineName: string; variationLabel: string; variationCount: number }): string;
export function workoutShortTitle(w: { routineName: string; variationLabel: string; variationCount: number }): string;

// estimate.ts
export function estimateSeconds(setCount: number, secondsPerSet: number, restSeconds: number): number;
export function formatMinutes(seconds: number): string; // "49 min"
export function formatClock(seconds: number): string; // "1:30"

// timing.ts — every function returns a new Timing
export function startTiming(now: number): Timing;
export function pauseTiming(t: Timing, now: number): Timing;
export function resumeTiming(t: Timing, now: number): Timing;
export function markSetDone(t: Timing, now: number): Timing;
export function finishTiming(t: Timing): Timing;
export function reopenTiming(t: Timing, now: number): Timing;
export function elapsedNow(t: Timing, now: number): number;
export function lastActivityAt(t: Timing): number;

// dates.ts (additions)
export function formatLongDate(date: Date): string; // "segunda, 30 de novembro"
export function formatDayMonth(timestamp: number): string; // "27/11"
export function formatTime(timestamp: number): string; // "18:05"
export function weekdayName(date: Date): string; // "sexta"
```

Regras:

- `workoutTitle`: com mais de uma variação, `"Ficha A, variação A1"`; com uma, só o nome da ficha.
- `workoutShortTitle`: com mais de uma variação e nome no formato `Ficha X` (o mesmo padrão de `variationLabel`), `"Ficha A1"`; com mais de uma variação e outro nome, o próprio rótulo (`"Peito e costas 2"`); com uma variação, o nome da ficha.
- `estimateSeconds`: `séries × tempo por série + (séries − 1) × descanso`; zero ou menos séries dá 0.
- `formatMinutes`: minutos arredondados para o inteiro mais próximo, no mínimo 1 quando há algum tempo. `formatClock`: minutos e segundos com dois dígitos nos segundos.
- Relógio. `elapsedMs` soma os períodos já fechados; `segmentStartedAt` é o início do período atual. Pausar soma `now − segmentStartedAt` a `elapsedMs` e grava `pausedAt`. Retomar zera `pausedAt` e põe `segmentStartedAt = now`. `markSetDone` grava `lastSetAt = now` e `elapsedAtLastSetMs = elapsedNow(t, now)`. `finishTiming` põe `endedAt = lastSetAt ?? startedAt` e `elapsedMs = elapsedAtLastSetMs`: o tempo depois da última série não conta. `reopenTiming` (continuar um treino não concluído) zera `endedAt` e `pausedAt`, põe `segmentStartedAt = now` e mantém `elapsedMs`. `elapsedNow`: `elapsedMs` se pausado ou encerrado; senão `elapsedMs + (now − segmentStartedAt)`. `lastActivityAt`: o maior entre `segmentStartedAt`, `lastSetAt` e `pausedAt`.
- Dias da semana e meses em minúsculas, em português: "segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo".

- [ ] **Step 1: Escrever os testes que falham**

```ts
// titles.test.ts
expect(workoutTitle({ routineName: 'Ficha A', variationLabel: 'A1', variationCount: 2 })).toBe('Ficha A, variação A1');
expect(workoutTitle({ routineName: 'Ficha C', variationLabel: 'C', variationCount: 1 })).toBe('Ficha C');
expect(workoutShortTitle({ routineName: 'Ficha B', variationLabel: 'B1', variationCount: 2 })).toBe('Ficha B1');
expect(workoutShortTitle({ routineName: 'Peito e costas', variationLabel: 'Peito e costas 2', variationCount: 2 })).toBe('Peito e costas 2');
expect(workoutShortTitle({ routineName: 'Ficha C', variationLabel: 'C', variationCount: 1 })).toBe('Ficha C');

// estimate.test.ts — the spec's two examples
expect(estimateSeconds(20, 60, 90)).toBe(2910);
expect(formatMinutes(2910)).toBe('49 min');
expect(estimateSeconds(20, 60, 120)).toBe(3480);
expect(formatMinutes(3480)).toBe('58 min');
expect(estimateSeconds(0, 60, 120)).toBe(0);
expect(estimateSeconds(1, 60, 120)).toBe(60);
expect(formatMinutes(20)).toBe('1 min');
expect(formatMinutes(0)).toBe('0 min');
expect(formatClock(90)).toBe('1:30');
expect(formatClock(120)).toBe('2:00');

// timing.test.ts — times in minutes for readability: const m = (n: number) => n * 60_000
it('counts only running time: start 0, pause 10, resume 25, set done 30 → elapsed at last set 15 min');
it('ends at the last set, not at the tap: set done 30, pause 50, finish → endedAt 30, elapsedMs 15 min');
it('ignores a pause and resume made after the last set');
// set done 30, pause 40, resume 45, pause 50, finish → still 15 min
it('ends at the start with zero duration when no set was done');
it('reopens an ended workout keeping its counted time'); // reopen at day+1, set done 5 min later → 20 min
it('reports the latest of segment start, last set and pause as the last activity');

// dates.test.ts (additions)
expect(formatLongDate(new Date(2026, 10, 30))).toBe('segunda, 30 de novembro');
expect(formatDayMonth(new Date(2026, 10, 27, 18, 5).getTime())).toBe('27/11');
expect(formatTime(new Date(2026, 10, 27, 8, 5).getTime())).toBe('08:05');
expect(weekdayName(new Date(2026, 10, 27))).toBe('sexta');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/domain`
Expected: FAIL, módulos inexistentes.

- [ ] **Step 3: Implementar os quatro módulos e as quatro funções de data**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test src/domain && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain
git commit -m "feat: add workout titles, duration estimate and timing rules"
```

### Task 3: Regras puras: andamento e série da vez

**Files:**

- Create: `src/domain/workouts/progress.ts`, `src/domain/workouts/selection.ts`
- Test: `src/domain/workouts/progress.test.ts`, `src/domain/workouts/selection.test.ts`

**Interfaces:**

- Consumes: `WorkoutSet`, `WorkoutExercise`, `SetKind` (tarefa 2); `describeSets` de `src/domain/routines/validate.ts`.
- Produces:

```ts
// progress.ts
export function isDone(set: { completedAt: number | null }): boolean;
export function hasAnyDoneSet(exercises: WorkoutExercise[]): boolean;
export function isWorkoutComplete(exercises: WorkoutExercise[]): boolean;
export function setOrdinal(sets: { kind: SetKind }[], index: number): number; // 1-based, within its kind
export function describeSetCount(sets: { kind: SetKind }[]): string; // "9 séries: 4 aquec. + 5 trab."

// selection.ts
export type Selection =
  | { type: 'set'; setId: string }
  | { type: 'tentative'; kind: SetKind; index: number };
export type Slot = {
  key: string;
  kind: SetKind;
  ordinal: number;
  label: string; // "aquec. 2", "trab. 1"
  state: 'done' | 'pending';
  current: boolean;
  setId: string | null; // null for the tentative set
};
export function initialSelection(sets: WorkoutSet[], preferKind?: SetKind): Selection;
export function selectKind(sets: WorkoutSet[], selection: Selection, kind: SetKind): Selection;
export function selectSet(setId: string): Selection;
export function selectNewAtEnd(sets: WorkoutSet[], kind: SetKind): Selection;
export function selectionKind(sets: WorkoutSet[], selection: Selection): SetKind;
export function buildSlots(sets: WorkoutSet[], selection: Selection): Slot[];
```

Regras (spec 5.5, "O seletor de tipo"):

- `isWorkoutComplete`: há pelo menos uma série feita no treino, e todo exercício não pulado tem todas as séries feitas.
- `describeSetCount`: total e divisão, com singular: `"1 série: 1 trab."`, `"3 séries: 3 trab."`, `"9 séries: 4 aquec. + 5 trab."`.
- A série "tentativa" é a que o usuário está prestes a fazer e que ainda não existe no banco. Ela nunca é gravada antes de ser concluída.
- `initialSelection`: a primeira série não feita, na ordem. Se todas estão feitas, uma tentativa no fim (`index = sets.length`) do tipo `preferKind`, ou do tipo da última série, ou `'work'` se não há série.
- `selectKind`: se a série da vez já é desse tipo, não muda. Senão, a primeira série não feita desse tipo. Se não houver, uma tentativa desse tipo na posição da série da vez (o índice dela em `sets`, ou o índice da tentativa atual). Nunca altera o tipo de uma série prevista.
- `selectNewAtEnd`: tentativa do tipo dado em `index = sets.length`.
- `buildSlots`: as séries na ordem, com a tentativa inserida no seu índice. `ordinal` conta dentro do tipo, incluindo a tentativa. `label` é `"aquec. N"` ou `"trab. N"`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// selection.test.ts — helper: sets('W+', 'w', 'w', 'w') builds one done warm-up and three pending
// work sets; upper case = warm-up, '+' = done
it('starts on the first pending set'); // W+ w w w → set index 1
it('offers one more set of the last kind when all are done'); // W+ w+ w+ → tentative work at 3
it('keeps the selection when the kind is already selected');
it('moves to the next pending set of the chosen kind'); // W W+ w, current w → warm-up index 0
it('creates a tentative warm-up at the current point, keeping the planned work sets');
// spec example: W+ w w w, current first work set, selectKind warm-up →
// { type: 'tentative', kind: 'warmup', index: 1 }; buildSlots labels:
// ['aquec. 1', 'aquec. 2', 'trab. 1', 'trab. 2', 'trab. 3'], current is 'aquec. 2', its setId null
it('drops the tentative set when going back to the other kind');
// from the state above, selectKind work → { type: 'set', setId: <first work set> }; 4 slots
it('numbers each kind on its own'); // W w W w → ordinals 1, 1, 2, 2
it('selects a new set at the end on request'); // selectNewAtEnd(W+ w, 'work') → tentative at 2

// progress.test.ts
it('is complete when every set of every exercise that was not skipped is done');
it('is not complete with a pending set');
it('ignores the pending sets of a skipped exercise');
it('is not complete when nothing was done'); // all exercises skipped
expect(describeSetCount(kinds('W', 'W', 'W', 'W', 'w', 'w', 'w', 'w', 'w'))).toBe('9 séries: 4 aquec. + 5 trab.');
expect(describeSetCount(kinds('w'))).toBe('1 série: 1 trab.');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/domain/workouts`
Expected: FAIL.

- [ ] **Step 3: Implementar `progress.ts` e `selection.ts`**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test src/domain/workouts && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/workouts
git commit -m "feat: add workout progress and current-set selection rules"
```

### Task 4: Regras puras: pré-preenchimento e última vez

**Files:**

- Create: `src/domain/workouts/prefill.ts`
- Test: `src/domain/workouts/prefill.test.ts`

**Interfaces:**

- Consumes: `WorkoutSet`, `SetKind`, `Slot`; `formatLoad` de `src/domain/load.ts`.
- Produces:

```ts
export type PastSet = {
  kind: SetKind;
  done: boolean;
  loadGrams: number | null;
  reps: number | null;
  plannedLoadGrams: number | null;
  plannedReps: number | null;
};
/** The exercise as it was in one earlier workout, sets in order. */
export type LastTime = { startedAt: number; sets: PastSet[] };
export type PrefillInput = {
  sets: WorkoutSet[]; // today's sets of the exercise, in order
  kind: SetKind; // of the set to fill
  ordinal: number; // 1-based position within its kind (Slot.ordinal)
  planned: { loadGrams: number | null; reps: number | null }; // nulls for a tentative set
  lastSameVariation: LastTime | null;
  lastAnywhere: LastTime | null;
};
export type Prefill = { loadGrams: number | null; reps: number | null; note: string | null };
export function prefillSet(input: PrefillInput): Prefill;
/** Last time's load and reps for each plate, or null where there was no equivalent done set. */
export function lastTimeValues(
  slots: Pick<Slot, 'kind' | 'ordinal'>[],
  last: LastTime | null,
): ({ loadGrams: number | null; reps: number | null } | null)[];
```

Regras (spec 5.5, "Os campos já vêm preenchidos"). A série equivalente é a de mesmo tipo e mesmo `ordinal`. Carga e repetições são decididas separadamente, cada uma pela primeira fonte que tiver valor:

1. O previsto na ficha, quando há `lastSameVariation` e a série equivalente dela tinha outro valor previsto para esse campo (a ficha mudou depois do último treino dessa variação).
2. O que foi feito na série equivalente de `lastSameVariation`, se ela foi feita.
3. O que foi feito na série equivalente de `lastAnywhere`, se ela foi feita.
4. O previsto na ficha.
5. O que foi feito hoje na série anterior do mesmo tipo.
6. Em branco (`null`).

"Série anterior do mesmo tipo" é, entre as séries de hoje desse tipo que estão feitas e têm `ordinal` menor que o desta, a de maior `ordinal`.

Diferença de hoje, só para a carga e só quando a fonte foi 2 ou 3: pegue a série anterior do mesmo tipo feita hoje; se ela tem equivalente feita na mesma fonte e a carga de hoje é diferente, some essa diferença (nunca abaixo de 0) e preencha `note`:

- diferença positiva: `"última vez 65 kg, mais 2,5 de hoje"`;
- negativa: `"última vez 65 kg, menos 2,5 de hoje"`.

Nos demais casos `note` é `null`. Os números da nota usam `formatLoad`.

`lastTimeValues`: para cada série da barra, os valores da equivalente feita em `last`, ou `null` quando não houve equivalente ou ela não foi feita.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// helpers: done(kind, kg, reps), pending(kind, plannedKg?, plannedReps?), past(...)
it('uses what was done in the equivalent set of the same variation');
// last: work 60×10, work 65×10 → ordinal 1 gives 60 kg / 10, ordinal 2 gives 65 kg / 10
it('applies today’s load difference to the following sets of the same kind');
// last: work 60×10, 65×10; today work 1 done with 62,5×10 → work 2: 67 500 g, 10 reps,
// note 'última vez 65 kg, mais 2,5 de hoje'
it('writes a negative difference as "menos"');
// today work 1 done with 57,5 → work 2: 62 500 g, note 'última vez 65 kg, menos 2,5 de hoje'
it('does not apply the difference to reps, nor across kinds');
it('prefers the routine’s planned load when it changed since the last workout of the variation');
// last equivalent: planned 60 000, done 60 000; today planned 65 000 → 65 000, note null;
// reps still come from last time
it('ignores an unchanged planned value in favour of what was done');
// last: planned 60 000, done 62 500; today planned 60 000 → 62 500
it('falls back to the last time in any routine'); // lastSameVariation null
it('falls back to the planned value, then to the previous set of the same kind done today');
it('fills an extra set like the previous set of its kind done today');
// today: work 60×10 done, work 62,5×8 done; tentative work ordinal 3, no equivalent → 62 500 / 8
it('leaves both fields empty when nothing is known');
it('skips an equivalent set that was not done last time'); // falls to the next source
it('lists last time’s values per plate, with null where there was no equivalent');
// last: warm-up 30×10, work 60×10, work 65×10 (third work set not done)
// slots: aquec 1, aquec 2, trab 1, trab 2, trab 3 → [30×10, null, 60×10, 65×10, null]
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/domain/workouts/prefill.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementar `prefillSet` e `lastTimeValues`**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test src/domain/workouts && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/workouts
git commit -m "feat: add set prefill rules and last-time values"
```

### Task 5: Repositório: iniciar e ler um treino

**Files:**

- Create: `src/db/repositories/workouts.ts`, `src/testing/workoutFixtures.ts`
- Modify: `src/db/repositories/routines.ts` (`isRoutineUsed`, `workoutCount`)
- Test: `src/db/repositories/workouts.start.test.ts`, e acréscimos em `src/db/repositories/routines.test.ts`

**Interfaces:**

- Consumes: tabelas da tarefa 1; `Workout`, `startTiming`, `estimateSeconds`, `workoutTitle` (tarefa 2); `getRoutineDraft`, `getSettings`, `variationLabel`, `todayIsoDate`, `ValidationError`, `newId`.
- Produces:

```ts
// workouts.ts
export type StartExercise = {
  exerciseId: string;
  originalExerciseId: string | null;
  sets: SetDraft[]; // kind + planned load and reps, from src/domain/routines/types
};
export type StartWorkoutInput = {
  routineId: string;
  variationIndex: number;
  exercises: StartExercise[];
};
export function nextVariationIndex(db: Db, routineId: string, variationCount: number): number;
export function startWorkout(db: Db, input: StartWorkoutInput, now?: number): { id: string };
export function getWorkout(db: Db, id: string): Workout | null;
export function getActiveWorkout(db: Db): Workout | null;

// src/testing/workoutFixtures.ts — for tests of this and later tasks
export function startTestWorkout(
  db: Db,
  opts?: { routineId?: string; variationIndex?: number; now?: number },
): string; // saves a routine with saveTestRoutine when none is given, starts its variation as planned
```

Regras:

- `nextVariationIndex`: a variação seguinte à do treino mais recente (por `startedAt`) daquela ficha com `status` `completed` ou `incomplete`, voltando ao início depois da última; `0` se a ficha nunca foi feita. O treino em andamento não conta.
- `startWorkout`, numa única transação: lê a ficha (nome, versão atual, número de variações, descanso) e as configurações; grava o treino com `status 'in_progress'`, `date` = dia local de `now`, o relógio de `startTiming(now)`, `restSeconds` = descanso da ficha ou `defaultRestSeconds`, `estimatedSeconds` = `estimateSeconds(total de séries, secondsPerSet, restSeconds)`, `variationLabel` de `variationLabel(nome, índice, total)`; grava os exercícios na ordem, com `originalExerciseId`, e as séries com `planned = true` e os valores previstos copiados.
- Recusa com `ValidationError`: lista de exercícios vazia (`'O treino precisa de pelo menos um exercício.'`); já existe treino em andamento (`'Já existe um treino em andamento.'`); ficha inexistente ou arquivada (`'Esta ficha não está disponível.'`).
- `getWorkout` devolve a árvore inteira em ordem de `position`, com `exerciseName` e `groupName` lidos do cadastro atual do exercício e `originalExerciseName` do exercício original.
- Em `routines.ts`: `isRoutineUsed` passa a ser verdadeiro quando existe algum treino da ficha, em qualquer `status`; `workoutCount` de `RoutineListItem` passa a contar os treinos `completed` e `incomplete`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// workouts.start.test.ts
it('copies the variation into the workout: exercises in order, sets with planned values');
it('stores the routine name, version, variation label and count');
it('uses the routine rest time, or the default from settings when the routine has none');
it('estimates the duration from the set count'); // 4 sets, 60 s, 90 s rest → 510
it('starts in progress, at position 0, with the local date of the start');
it('refuses an empty exercise list, a second workout in progress, and an archived routine');
it('writes nothing when the start fails half way'); // unknown exerciseId → no workout row left
it('alternates variations: none → 0, after A1 → 1, after A2 → 0');
it('counts an incomplete workout for the alternation, but not the one in progress');
it('keeps the workout unchanged after the routine is edited'); // Review Focus 5
// start, finish (set status directly), then saveRoutine with other sets and name →
// getWorkout still returns the original sets, planned values and routineName
it('reads the current name and group of each exercise, and the original one after a swap');

// routines.test.ts (additions)
it('reports a routine as used once a workout exists, and refuses to delete it');
it('counts finished workouts in the routine list');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/db/repositories`
Expected: FAIL.

- [ ] **Step 3: Implementar `workouts.ts` (as quatro funções), o auxiliar de teste e as duas mudanças em `routines.ts`**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test src/db && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db src/testing
git commit -m "feat: start and read workouts, and mark routines as used"
```

### Task 6: Repositório: gravar séries e mudar exercícios

**Files:**

- Modify: `src/db/repositories/workouts.ts`
- Test: `src/db/repositories/workouts.sets.test.ts`

**Interfaces:**

- Consumes: tarefa 5; `markSetDone` (tarefa 2).
- Produces, em `workouts.ts`:

```ts
export type SetValues = { kind: SetKind; loadGrams: number; reps: number };
export function completeSet(db: Db, setId: string, values: SetValues, now?: number): void;
export function addCompletedSet(
  db: Db,
  workoutExerciseId: string,
  input: SetValues & { index: number },
  now?: number,
): { id: string };
export function correctSet(db: Db, setId: string, values: SetValues): void;
export function uncompleteSet(db: Db, setId: string): void;
export function removeSet(db: Db, setId: string): void;
export function setExerciseSkipped(db: Db, workoutExerciseId: string, skipped: boolean): void;
export function replaceWorkoutExercise(db: Db, workoutExerciseId: string, exerciseId: string): void;
export function addWorkoutExercises(db: Db, workoutId: string, exerciseIds: string[]): void;
export function setCurrentPosition(db: Db, workoutId: string, position: number): void;
```

Regras:

- Cada função é uma transação própria. Carga inteira de 0 a 999 900 gramas e repetições inteiras de 1 a 999; fora disso, `ValidationError` (`'Carga ou repetições inválidas.'`).
- `completeSet`: grava tipo, carga, repetições e `completedAt`. Com o treino em andamento e rodando, `completedAt = now` e o relógio do treino recebe `markSetDone`. Com o treino pausado, recusa (`'O treino está pausado.'`). Com o treino já encerrado (correção posterior), `completedAt = endedAt` do treino e o relógio não é tocado. Série já feita: não faz nada (toque duplo).
- `addCompletedSet`: cria a série na posição `index` do exercício, empurrando as seguintes, com `planned = false`, já concluída, com as mesmas regras de relógio.
- `correctSet`: muda tipo, carga e repetições de uma série feita, sem tocar em `completedAt` nem no relógio. Recusa série não feita.
- `uncompleteSet`: a série volta a não feita (`loadGrams`, `reps` e `completedAt` nulos); o relógio do treino não muda.
- `removeSet`: apaga uma série não feita e fecha o buraco nas posições. Recusa série feita (`'Desfaça a série antes de remover.'`) e a única série do exercício (`'O exercício precisa de pelo menos uma série.'`).
- `replaceWorkoutExercise`: recusa se o exercício já tem série feita (`'Este exercício já tem séries feitas e não pode ser trocado.'`); senão troca `exerciseId`, guarda o original em `originalExerciseId` só na primeira troca, e zera os valores previstos das séries, mantendo os tipos.
- `addWorkoutExercises`: acrescenta ao fim, na ordem dada, cada um com 2 séries de trabalho não feitas, `planned = false`, sem previsão.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('records a set at once: a fresh read of the workout shows it'); // Review Focus 2
it('moves the workout clock to the set: lastSetAt and elapsedAtLastSetMs');
it('records nothing twice when the same set is completed twice'); // Review Focus 4
it('refuses to record while the workout is paused');
it('stamps a set completed after the end with the workout end, leaving the clock alone');
it('inserts a tentative set at its index, shifting the later ones');
// W+ w w w, addCompletedSet warm-up at index 1 → kinds W W w w w, positions 0..4
it('corrects a done set without changing when it was done');
it('returns a done set to pending');
it('removes a pending set and closes the gap; refuses a done set and the last set');
it('rejects loads and reps out of range, and fractional values');
it('skips and unskips an exercise');
it('replaces an exercise keeping the first original and clearing the planned values');
it('refuses to replace an exercise that already has a done set');
it('appends exercises with two pending work sets each');
it('remembers the exercise the user is on');
it('leaves nothing half written when a step fails'); // unknown set id → no change at all
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/db/repositories/workouts.sets.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementar as nove funções**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test src/db && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db
git commit -m "feat: record, correct and remove workout sets, and change exercises"
```

### Task 7: Repositório: pausar, encerrar, retomar, listas e última vez

**Files:**

- Create: `src/db/repositories/workoutLifecycle.ts`, `src/db/repositories/workoutQueries.ts`
- Modify: `src/db/repositories/exercises.ts` (`lastDoneOn`, `workoutCount`)
- Test: `src/db/repositories/workoutLifecycle.test.ts`, `workoutQueries.test.ts`, acréscimos em `exercises.test.ts`

**Interfaces:**

- Consumes: tarefas 2 a 6; `listRoutines`, `getRoutineDraft`, `getSettings`.
- Produces:

```ts
// workoutLifecycle.ts
export type FinishOutcome = 'completed' | 'incomplete' | 'discarded';
export function pauseWorkout(db: Db, id: string, now?: number): void;
export function resumeWorkout(db: Db, id: string, now?: number): void;
export function finishWorkout(db: Db, id: string): FinishOutcome;
export function reopenWorkout(db: Db, id: string, now?: number): void;
export function markWorkoutCompleted(db: Db, id: string): void;
export function deleteWorkout(db: Db, id: string): void;
export function closeStaleWorkout(db: Db, now?: number): FinishOutcome | 'none';

// workoutQueries.ts
export type StartOption = {
  routineId: string;
  routineName: string;
  variationCount: number;
  variationIndex: number; // the next one
  variationLabel: string;
  title: string; // workoutTitle
  groups: string[]; // of the next variation, no repeats, in order
  exerciseCount: number;
  estimatedSeconds: number;
};
export type WorkoutListItem = {
  id: string;
  title: string;
  shortTitle: string;
  status: WorkoutStatus;
  date: string;
  startedAt: number;
  endedAt: number | null;
  durationMs: number;
  estimatedSeconds: number;
  groups: string[];
};
export function listStartOptions(db: Db): StartOption[];
export function listIncompleteWorkouts(db: Db): WorkoutListItem[]; // newest first
export function listFinishedWorkoutsOn(db: Db, isoDate: string): WorkoutListItem[]; // oldest first
export function getLastTimes(
  db: Db,
  query: { exerciseId: string; routineId: string; variationIndex: number; excludeWorkoutId: string },
): { sameVariation: LastTime | null; anywhere: LastTime | null };
```

- Em `exercises.ts`: `ExerciseListItem.lastDoneOn` passa a ser o dia (`yyyy-mm-dd`, local) da série feita mais recente do exercício, ou `null`; `ExerciseDetail` ganha `workoutCount: number`, o número de treinos com pelo menos uma série feita do exercício.

Regras:

- `pauseWorkout` e `resumeWorkout` aplicam `pauseTiming` e `resumeTiming`; pausar um treino já pausado, ou retomar um que está rodando, não faz nada.
- `finishWorkout`: sem nenhuma série feita, apaga o treino inteiro e devolve `'discarded'`. Senão aplica `finishTiming` e grava `status` `'completed'` se `isWorkoutComplete`, ou `'incomplete'`.
- `reopenWorkout`: só para treino `incomplete`; volta a `'in_progress'` com `reopenTiming`. Recusa se houver outro treino em andamento (`'Já existe um treino em andamento.'`).
- `markWorkoutCompleted`: `incomplete` vira `completed`; nada mais muda.
- `deleteWorkout`: apaga séries, exercícios e o treino, nessa ordem, numa transação.
- `closeStaleWorkout`: se existe treino em andamento cujo `lastActivityAt` caiu num dia local anterior ao de `now`, encerra como `finishWorkout`, mas sempre `'incomplete'` quando houve série feita. Devolve `'none'` se não havia o que encerrar.
- `listStartOptions`: fichas ativas na ordem de `listRoutines`; para cada uma, a variação de `nextVariationIndex`, os grupos e a contagem dessa variação, e a estimativa com as configurações atuais.
- `getLastTimes`: `sameVariation` é o treino mais recente (por `startedAt`), `completed` ou `incomplete`, diferente de `excludeWorkoutId`, da mesma ficha e mesmo `variationIndex`, em que o exercício tem pelo menos uma série feita; `anywhere` é o mesmo sem o filtro de ficha e variação. Cada um traz as séries do exercício naquele treino, em ordem.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// workoutLifecycle.test.ts
it('pauses and resumes, counting only running time');
it('ends as completed when every set is done, at the time of the last set');
it('ends as incomplete when sets are left');
it('discards a workout ended with no set done: no row is left');
it('reopens an incomplete workout and refuses when another is in progress');
it('marks an incomplete workout as completed without touching sets or times');
it('deletes a workout with all its rows, making the routine unused again');
it('closes a workout left open on an earlier day as incomplete, ending at its last set');
it('discards a workout left open on an earlier day with no set done');
it('leaves alone a workout started at 23:50 with a set done at 00:05, checked at 00:10');
// Review Focus 3: now = new Date(2026, 11, 1, 0, 10)
it('does nothing when no workout is in progress');

// workoutQueries.test.ts
it('lists active routines with their next variation, groups, exercise count and estimate');
it('leaves archived routines out of the start options');
it('lists incomplete workouts newest first, and the workouts finished on a day');
it('finds the last time in the same variation and the last time anywhere');
it('ignores the current workout, workouts in progress and workouts where the exercise had no done set');
it('keeps showing an archived exercise in a past workout'); // Review Focus 5

// exercises.test.ts (additions)
it('reports the day an exercise was last done and in how many workouts');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/db/repositories`
Expected: FAIL.

- [ ] **Step 3: Implementar os dois módulos e as mudanças em `exercises.ts`**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test src/db && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db
git commit -m "feat: add workout lifecycle, start options and last-time queries"
```

### Task 8: Peças de interface: anilhas, teclado numérico e ajuste de valor

Forma das séries: halter deitado, opção B da tela `18-series-como-halter` (escolha do usuário em 30/11/2026); os nomes de arquivo e de componente deste plano continuam `Plate`, `PlateBar` e `MiniPlates`, mas o que eles desenham é o halter. Telas de referência: `10-treino-estilo-final`, quadros 1, 2 e 3 (fileira de séries, teclado, série tracejada de acrescentar); `16-series-em-tabela`, quadros 1, 2 e 3 (o que vai escrito sob as anilhas, que substitui as duas linhas "hoje" e data da tela 10); `01-comecar-treino`, quadro 2 (anilhas mínimas ao lado de "1 aquec. + 3 trab.").

**Files:**

- Create: `src/features/workout/Plate.tsx`, `PlateBar.tsx`, `MiniPlates.tsx`, `plateBarLayout.ts`, `NumberPad.tsx`, `numberPadInput.ts`, `ValueStepper.tsx`
- Modify: `src/ui/Icon.tsx` (nomes novos: `pause` → `Pause`, `play` → `Play`, `stop` → `Square`, `skip` → `SkipForward`, `clock` → `Clock`)
- Test: `PlateBar.test.tsx`, `plateBarLayout.test.ts`, `numberPadInput.test.ts`, `NumberPad.test.tsx`, `ValueStepper.test.tsx`, `MiniPlates.test.tsx`

**Interfaces:**

- Consumes: `SetKind`; `formatLoad`, `parseLoad`; tokens de cor.
- Produces:

```ts
// PlateBar.tsx
export type PlateValues = { loadGrams: number | null; reps: number | null };
export type PlateBarItem = {
  key: string;
  kind: SetKind;
  state: 'done' | 'pending' | 'add'; // 'add' is the dashed plate that offers one more set
  current: boolean;
  label?: string; // "aquec. 4"; "série" under the dashed plate
  today?: PlateValues | 'now' | null; // 'now' marks the current set: "hoje" header in the kind's colour
  last?: PlateValues | 'none'; // 'none': no equivalent set last time, dashes in that column
};
export function PlateBar(props: {
  items: PlateBarItem[];
  size: 'large' | 'small';
  lastLabel?: string; // "26/11": comparison table (last time | hoje); without it, the plain table (carga | reps)
  onPressItem?: (key: string) => void;
  testID?: string;
}): JSX.Element;

// MiniPlates.tsx — outline-only plates for a list row
export function MiniPlates(props: { kinds: SetKind[] }): JSX.Element;

// plateBarLayout.ts
export function hiddenCounts(input: {
  offsetX: number;
  viewportWidth: number;
  itemWidth: number;
  count: number;
}): { left: number; right: number };
export function offsetToCenter(input: {
  index: number;
  viewportWidth: number;
  itemWidth: number;
  count: number;
}): number;

// numberPadInput.ts
export type PadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'backspace';
export function pressKey(text: string, key: PadKey, mode: 'load' | 'reps', fresh: boolean): string;
export function parsePadValue(text: string, mode: 'load' | 'reps'): number | null;

// NumberPad.tsx — the keys only; the number being typed is drawn by ValueStepper
export function NumberPad(props: {
  mode: 'load' | 'reps';
  canConfirm: boolean;
  onKey: (key: PadKey) => void;
  onConfirm: () => void;
}): JSX.Element;

// ValueStepper.tsx
export function ValueStepper(props: {
  mode: 'load' | 'reps';
  value: number | null; // grams or reps
  stepGrams: number; // used in 'load' mode; reps step is always 1
  editingText: string | null; // not null while the number pad is open for this field
  onChange: (value: number) => void;
  onPressValue: () => void;
}): JSX.Element;
```

Regras:

- Cada série é um halter deitado (`Plate`): dois pesos ligados por um cabo fino, sem barra comprida atrás. Aquecimento pequeno em `colors.warmup`; trabalho maior em `colors.accent`; cheio quando feita; pesos só com contorno quando pendente (cinza); contorno na cor do tipo com anel em volta quando é a da vez; o de acrescentar é tracejado, com "+". Medidas da tela `18-series-como-halter`, opção B: no tamanho grande, trabalho 50×34 com pesos de 13 de largura, aquecimento 36×22 com pesos de 9, cabo de 4; no tamanho pequeno, trabalho 34×22 com pesos de 9, aquecimento 24×14 com pesos de 6, cabo de 3. `MiniPlates` desenha o mesmo halter em miniatura.
- `PlateBar` desliza para os lados e mantém a anilha da vez no centro quando ela muda. Nas pontas, a marca de séries escondidas (`"‹ 3"`, `"2 ›"`), que não aparece quando o lado não esconde nada. Cada coluna tem alvo de toque de pelo menos 44 de largura.
- Sob cada anilha, o rótulo dela e uma tabelinha (tela `16-series-em-tabela`, quadros 1 e 2): duas colunas, a da última vez, com `lastLabel` no cabeçalho, e a de hoje, com `"hoje"` no cabeçalho; duas linhas, carga e repetições. À esquerda da barra, fixos, os rótulos das linhas: `"carga"` e `"reps"`. Carga em `colors.text` e repetições em `colors.reps`; os valores da última vez em tom apagado; campo nulo vira `"–"`.
- Na série da vez (`today: 'now'`), o cabeçalho `"hoje"` fica na cor do tipo e as duas células mostram `"–"`. Onde não houve série equivalente (`last: 'none'`), a coluna da última vez mostra `"–"` nas duas linhas. A anilha tracejada de acrescentar não tem tabela.
- Sem `lastLabel`, a tabela é a simples (tela `19-esconder-comparacao`, quadro 2; escolha do usuário em 30/11/2026 para todo lugar sem comparação): em cada série, uma linha de cabeçalho com duas colunas, `"carga"` e `"reps"`, e uma única linha embaixo com os valores de hoje; os rótulos fixos à esquerda não existem neste formato. Na série da vez o cabeçalho fica na cor do tipo e os valores são `"–"`; série pendente fica com as células vazias no tamanho pequeno e `"–"` no grande. É o formato do tamanho pequeno em todo o app (resumo, treino encerrado, dia do calendário, análise) e o da tela de registro quando a comparação está escondida ou o exercício nunca foi feito. Largura da coluna de cada série: 78 no tamanho grande, nos dois formatos; 64 no pequeno.
- `pressKey`: com `fresh` verdadeiro, a primeira tecla substitui o texto. Carga: até 3 dígitos inteiros, uma vírgula, um dígito decimal. Repetições: até 3 dígitos, sem vírgula. Tecla que quebraria a regra é ignorada.
- `parsePadValue`: carga por `parseLoad`; repetições inteiras de 1 a 999; texto vazio ou inválido dá `null`.
- `ValueStepper`: botões com o passo escrito (`"−2,5"` e `"+2,5"` a partir de `stepGrams`; `"−1"` e `"+1"`), número grande com a unidade (`"kg"`, `"reps"`), repetições em `colors.reps`. De valor nulo, "+" leva ao passo (ou 1) e "−" a 0 (ou 1). Limites: carga de 0 a 999 900, repetições de 1 a 999. Tocar no número chama `onPressValue`. Rótulos de acessibilidade: "Diminuir carga", "Aumentar carga", "Diminuir repetições", "Aumentar repetições", e no número `"Carga, 65 kg, toque para digitar"` ou `"Repetições, 10, toque para digitar"`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// plateBarLayout.test.ts
expect(hiddenCounts({ offsetX: 0, viewportWidth: 300, itemWidth: 60, count: 9 })).toEqual({ left: 0, right: 4 });
expect(hiddenCounts({ offsetX: 180, viewportWidth: 300, itemWidth: 60, count: 9 })).toEqual({ left: 3, right: 1 });
expect(hiddenCounts({ offsetX: 0, viewportWidth: 300, itemWidth: 60, count: 4 })).toEqual({ left: 0, right: 0 });
expect(offsetToCenter({ index: 0, viewportWidth: 300, itemWidth: 60, count: 9 })).toBe(0); // clamped
expect(offsetToCenter({ index: 4, viewportWidth: 300, itemWidth: 60, count: 9 })).toBe(120);
expect(offsetToCenter({ index: 8, viewportWidth: 300, itemWidth: 60, count: 9 })).toBe(240); // clamped

// numberPadInput.test.ts
expect(pressKey('65', '6', 'load', true)).toBe('6'); // first key replaces
expect(pressKey('67', ',', 'load', false)).toBe('67,');
expect(pressKey('67,5', '5', 'load', false)).toBe('67,5'); // one decimal only
expect(pressKey('67,', ',', 'load', false)).toBe('67,');
expect(pressKey('999', '9', 'load', false)).toBe('999'); // three whole digits
expect(pressKey('10', ',', 'reps', false)).toBe('10'); // no comma in reps
expect(pressKey('6', 'backspace', 'load', false)).toBe('');
expect(parsePadValue('67,5', 'load')).toBe(67500);
expect(parsePadValue('', 'load')).toBeNull();
expect(parsePadValue('67,', 'load')).toBeNull();
expect(parsePadValue('0', 'reps')).toBeNull();
expect(parsePadValue('12', 'reps')).toBe(12);

// PlateBar.test.tsx
it('writes the label of each plate and today’s load and reps in the "hoje" column');
it('marks the current set and shows dashes in its "hoje" column');
it('writes last time’s load and reps under the date header, and dashes where there was no equivalent set');
it('labels the two rows "carga" and "reps" once, at the left, when there is a lastLabel');
it('without lastLabel, writes "carga" and "reps" as each set’s header, today’s values in one row below, and no row labels at the left');
it('tells which plate was pressed');
// NumberPad.test.tsx
it('sends each key, hides the comma for reps, and disables OK when it cannot confirm');
// ValueStepper.test.tsx
it('steps the load by the configured step and writes it on the buttons');
it('starts from the step when the load is empty, and never goes below zero');
it('keeps reps between 1 and 999');
it('shows the text being typed instead of the value');
// MiniPlates.test.tsx
it('draws one plate per set');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/features/workout`
Expected: FAIL.

- [ ] **Step 3: Implementar as peças**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test src/features/workout src/ui && pnpm lint && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout src/ui
git commit -m "feat: add plate bar, number pad and value stepper"
```

### Task 9: Tela Hoje e lista de treinos não concluídos

Telas de referência: `13-treino-estados-complementares`, quadros 1, 2 e 4; `03-nao-concluido-e-toasts`, quadro 2 (cartão "Feito hoje" e aviso); `01-comecar-treino`, quadro 1 (cabeçalho, aviso e linhas de "Outras fichas").

**Files:**

- Create: `src/features/today/useToday.ts`, `StartRow.tsx`, `WorkoutCard.tsx`, `IncompleteBanner.tsx`, `src/features/workout/useWorkout.ts`, `src/features/workout/IncompleteWorkoutsScreen.tsx`, `app/workouts/incomplete.tsx`
- Modify: `src/features/today/TodayScreen.tsx` (deixa de ser a tela provisória)
- Test: `src/features/today/TodayScreen.test.tsx` (reescrito), `IncompleteBanner.test.tsx`, `src/features/workout/IncompleteWorkoutsScreen.test.tsx`

**Interfaces:**

- Consumes: `listStartOptions`, `listIncompleteWorkouts`, `listFinishedWorkoutsOn`, `closeStaleWorkout`, `getActiveWorkout`, `getWorkout`; `workoutTitle`, `formatMinutes`, `elapsedNow`, `formatLongDate`, `formatTime`, `formatDayMonth`, `weekdayName`, `todayIsoDate`. `useToday` relê no foco da tela, do mesmo jeito que `useRoutines`.
- Produces:

```ts
// src/features/workout/useWorkout.ts
export function notifyWorkoutsChanged(): void; // every mounted workout reader reads again
export function useWorkout(id: string): { workout: Workout | null; reload: () => void };

// src/features/today/useToday.ts
export type TodayData = {
  active: Workout | null;
  incomplete: WorkoutListItem[];
  doneToday: WorkoutListItem[];
  options: StartOption[];
};
export function useToday(): TodayData;
export function resetLaunchResumeForTests(): void;

// IncompleteBanner.tsx
export function incompleteBannerText(items: WorkoutListItem[], today: Date): string;
```

Regras:

- `useToday`, a cada foco, a cada `notifyWorkoutsChanged` e quando o app volta para a frente (`AppState` em `'active'`): chama `closeStaleWorkout(db)` e depois lê os quatro conjuntos. `doneToday` são os treinos encerrados com `date` de hoje.
- Retomada: na primeira vez que a tela Hoje aparece depois de o app abrir, se há treino em andamento, navega para `/workout/<id>` e em seguida para `/workout/<id>/exercise/<currentPosition>`. Só uma vez por abertura do app.
- Cabeçalho: "Hoje", a data por `formatLongDate`, e o botão de configurações que já existe.
- Aviso de não concluídos, só quando há algum: um → `"1 treino não concluído, de sexta"` (o dia da semana do treino; se ele tem 7 dias ou mais, `"de 27/11"`); mais de um → `"N treinos não concluídos"`. Toque: com um, abre `/workout/<id>`; com mais, abre `/workouts/incomplete`.
- Com treino em andamento: seção "Em andamento" com o cartão (título por `workoutTitle`, linha `"início 18:18, 26 min"`, grupos, botão "Continuar treino", que leva ao exercício em `currentPosition` passando pelo resumo). As fichas para começar não aparecem.
- Sem treino em andamento: seção "Feito hoje" (um cartão por treino de `doneToday`, com `"18:18 a 18:52, 34 min"`, grupos e a marca "não concluído" quando for o caso; toque abre `/workout/<id>`), e a seção "Fichas" com uma linha por `StartOption`: título, relógio com `formatMinutes(estimatedSeconds)` e o botão redondo de play, com rótulo de acessibilidade `"Começar <título>"`, que abre `/workout/review` com o parâmetro `routineId`.
- Sem nenhuma ficha ativa: o texto "Você ainda não tem fichas." e o botão "Criar ficha", que abre `/routines/new`.
- `IncompleteWorkoutsScreen`: barra com voltar e "Treinos não concluídos"; uma linha por treino com o título curto e `"sexta, 27/11, 18:05 a 18:41"`; toque abre `/workout/<id>`. Lista vazia volta para a tela anterior.
- Falhas de leitura passam por `reportError` com `screen: 'Hoje'`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// TodayScreen.test.tsx — expo-router mocked as in the existing screen tests
it('shows the date and one row per active routine, with its next variation and estimate');
it('opens the review of a routine from its play button');
it('offers to create a routine when there is none');
it('shows the workout in progress instead of the routines, and continues it');
it('goes to the workout in progress the first time it appears after launch, once');
it('shows the workouts finished today, marking the incomplete one');
it('closes a workout left open on an earlier day before showing anything');
// start with now = yesterday, complete one set → today the banner says 1 and no card is in progress
// IncompleteBanner.test.tsx
expect(incompleteBannerText([fridayItem], monday)).toBe('1 treino não concluído, de sexta');
expect(incompleteBannerText([tenDaysAgoItem], monday)).toBe('1 treino não concluído, de 20/11');
expect(incompleteBannerText([a, b], monday)).toBe('2 treinos não concluídos');
// IncompleteWorkoutsScreen.test.tsx
it('lists the incomplete workouts with day and times, and opens the one pressed');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/features/today src/features/workout`
Expected: FAIL.

- [ ] **Step 3: Implementar a tela Hoje, o aviso, a lista e as rotas**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test && pnpm lint && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app src
git commit -m "feat: add the Today screen with routines to start and unfinished workouts"
```

### Task 10: Conferir o treino

Tela de referência: `01-comecar-treino`, quadros 2 e 3.

**Files:**

- Create: `src/features/workout/useReviewDraft.ts`, `ReviewWorkoutScreen.tsx`, `ReviewExerciseRow.tsx`, `RoutineSwitchSheet.tsx`, `app/workout/review.tsx`
- Test: `useReviewDraft.test.ts`, `ReviewWorkoutScreen.test.tsx`

**Interfaces:**

- Consumes: `getRoutineDraft`, `listStartOptions`, `nextVariationIndex`, `startWorkout`, `getExercise`, `getSettings`; `estimateSeconds`, `formatMinutes`; `variationLabel`, `describeSets`; `usePickerResult`; `MiniPlates`; `notifyWorkoutsChanged`.
- Produces:

```ts
// useReviewDraft.ts — the pure functions are exported for tests
export type ReviewExercise = {
  key: string; // stable within the screen
  exerciseId: string;
  exerciseName: string;
  groupName: string;
  originalExerciseId: string | null;
  sets: SetDraft[];
};
export function reviewExercises(draft: RoutineDraft, variationIndex: number): ReviewExercise[];
export function replaceInReview(
  list: ReviewExercise[],
  key: string,
  exercise: { id: string; name: string; groupName: string },
): ReviewExercise[];
export function removeFromReview(list: ReviewExercise[], key: string): ReviewExercise[];
export function addToReview(
  list: ReviewExercise[],
  exercises: { id: string; name: string; groupName: string }[],
): ReviewExercise[];
export function toStartInput(routineId: string, variationIndex: number, list: ReviewExercise[]): StartWorkoutInput;
```

Regras:

- Nada é gravado até "Iniciar treino". Voltar com a seta não pede confirmação e não deixa rastro.
- A tela abre na ficha do parâmetro `routineId`, na variação de `nextVariationIndex`. Trocar de ficha ou de variação recomeça a lista de exercícios da nova escolha.
- Abas de variação, só com mais de uma: o rótulo e, embaixo, "a da vez" na de `nextVariationIndex` e "próxima" na seguinte a ela.
- Linha de fatos: `"4 exercícios"` (`"1 exercício"`) e `"cerca de 44 min"`, recalculados a cada mudança, com o descanso da ficha ou o padrão.
- Cada linha: nome, tag do grupo, `MiniPlates`, `describeSets`, o botão de trocar (rótulo `"Trocar <nome>"`) e o de tirar (rótulo `"Tirar <nome> do treino de hoje"`).
- Trocar abre o seletor em modo `single`, excluindo os exercícios já na lista. O exercício novo fica com as mesmas séries, sem carga nem repetições previstas, e guarda como original o exercício que veio da ficha (o primeiro, se trocar de novo). Um exercício acrescentado nesta tela não tem original.
- "Adicionar exercício" abre o seletor em modo `multiple`, excluindo os da lista; cada escolhido entra no fim com 2 séries de trabalho sem previsão.
- "Trocar ficha" abre a folha "Qual ficha você vai fazer?", com uma linha por `StartOption` (nome e, se houver mais de uma variação, `"variação A1"`), a marca na ficha atual, e "Cancelar".
- Rodapé: a frase "O que você mudar aqui vale só para hoje. A ficha não é alterada." e o botão "Iniciar treino", desligado quando a lista está vazia.
- "Iniciar treino": `startWorkout`, `notifyWorkoutsChanged`, depois substituir esta tela por `/workout/<id>` e abrir `/workout/<id>/exercise/0`. Um segundo toque enquanto o primeiro está em curso não faz nada. `ValidationError` vira toast com a mensagem; outro erro vai para `reportError`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useReviewDraft.test.ts
it('lists the exercises and planned sets of the chosen variation');
it('replaces an exercise keeping the set kinds, clearing the forecast and remembering the original');
it('keeps the first original when replaced twice, and none for an exercise added here');
it('adds exercises at the end with two work sets and no forecast');
it('builds the start input in list order');

// ReviewWorkoutScreen.test.tsx
it('opens on the next variation, marked "a da vez", with the exercise count and the estimate');
it('shows no variation tabs for a routine with one variation');
it('switches variation and routine, restarting the list');
it('updates the count and the estimate when an exercise is removed');
it('disables "Iniciar treino" with no exercise left');
it('starts the workout with what is on screen and goes to its first exercise');
it('starts one workout when "Iniciar treino" is pressed twice'); // Review Focus 4
it('leaves the routine untouched'); // getRoutineDraft before and after are equal
it('writes nothing when the user goes back'); // no workout row
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/features/workout`
Expected: FAIL.

- [ ] **Step 3: Implementar a tela, a folha de fichas e a rota**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test && pnpm lint && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app src
git commit -m "feat: add the workout review screen"
```

### Task 11: Registrar série

Telas de referência: `10-treino-estilo-final`, quadros 1, 2 e 3; `13-treino-estados-complementares`, quadro 3; `19-esconder-comparacao`, quadros 1 e 2 (botão de comparação).

**Files:**

- Create: `src/features/workout/useLogSet.ts`, `SetCard.tsx`, `LogSetScreen.tsx`, `app/workout/[id]/exercise/[position].tsx`
- Test: `useLogSet.test.tsx`, `LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `useWorkout`, `notifyWorkoutsChanged`; `completeSet`, `addCompletedSet`, `correctSet`, `uncompleteSet`, `removeSet`; `getLastTimes`; `initialSelection`, `selectKind`, `selectSet`, `selectNewAtEnd`, `selectionKind`, `buildSlots`; `prefillSet`, `lastTimeValues`; `describeSetCount`; `PlateBar`, `ValueStepper`, `NumberPad`, `pressKey`, `parsePadValue`; `getSettings`; `Segmented`, `Menu`, `Tag`, `HeaderButton`.
- Produces:

```ts
// useLogSet.ts
export type LogSet = {
  workout: Workout | null;
  exercise: WorkoutExercise | null;
  items: PlateBarItem[]; // slots + the dashed plate, ready for PlateBar
  lastLabel: string | undefined; // "26/11"; undefined when there is no last time or the comparison is hidden
  canToggleLast: boolean; // false when the exercise has no last time
  showLast: boolean; // screen state only: starts false on every exercise, never stored
  toggleLast(): void;
  kind: SetKind;
  ordinal: number;
  mode: 'record' | 'correct'; // 'correct' when the selected set is already done
  loadGrams: number | null;
  reps: number | null;
  note: string | null;
  canConfirm: boolean;
  menu: 'uncomplete' | 'remove' | null; // which action the three-dots menu offers
  pressItem(key: string): void;
  setKind(kind: SetKind): void;
  setLoad(grams: number): void;
  setReps(reps: number): void;
  confirm(): void;
  uncomplete(): void;
  remove(): void;
};
export function useLogSet(workoutId: string, position: number): LogSet;
```

Regras:

- A tela lê o treino do banco e relê depois de cada ação. A única coisa que vive só na tela é a seleção, o tipo ligado e os dois números ainda não gravados.
- Ao abrir, a série da vez é `initialSelection`. Sempre que a seleção muda para uma série pendente ou tentativa, os números voltam ao `prefillSet` dela, com `getLastTimes` do exercício; para uma série feita, voltam ao que está gravado. Enquanto a seleção não muda, o que o usuário ajustou fica.
- A linha da última vez usa `sameVariation ?? anywhere`: `lastLabel` é `formatDayMonth(startedAt)`, e cada anilha recebe `last` de `lastTimeValues` (`'none'` onde não houve). Sem última vez, a coluna da última vez não aparece.
- Botão de comparação (tela `19-esconder-comparacao`, aprovada em 30/11/2026): um botão só com ícone (`history`), à direita da linha de `describeSetCount`, mostra e esconde a comparação com a última vez. A comparação começa ESCONDIDA e o estado vive só na tela: não é gravado em lugar nenhum, e ao entrar em outro exercício (ou voltar a este) ela vem escondida de novo, mesmo que estivesse ligada no anterior (regra do usuário). Ligado, o botão fica na cor de destaque; desligado, em cinza; rótulos de acessibilidade `"Mostrar a última vez"` e `"Esconder a última vez"`. Com a comparação escondida, `lastLabel` vai `undefined` e a `PlateBar` desenha a tabela simples. O botão não aparece quando o exercício não tem última vez (`canToggleLast` falso). A nota de origem da carga não depende do botão. Testes: `it('starts with the comparison hidden and shows the last-time column after the button is pressed')`, `it('hides the comparison again when the screen opens on another exercise')`, `it('has no comparison button for an exercise that was never done')`.
- Depois da última anilha vem a tracejada, rotulada "série". Tocá-la seleciona `selectNewAtEnd` com o tipo ligado. Ela não aparece quando a própria série da vez já é uma tentativa no fim.
- Tocar numa anilha seleciona aquela série. O seletor "Aquecimento / Trabalho": com série pendente ou tentativa, aplica `selectKind`; com série feita (correção), só muda o tipo que será gravado em "Salvar correção".
- Cabeçalho do cartão: `"2ª série"` na cor do tipo, o seletor, e o menu de três pontos, que só existe para série já gravada: `"Desfazer série"` na feita; `"Remover série"`, em cor de perigo, na pendente.
- A nota de origem (`note`) aparece acima dos números só no modo de registro.
- Botão principal, na cor do tipo: "Concluir série" no registro; "Salvar correção" na correção, desligado enquanto nada mudou. `canConfirm` exige carga preenchida (0 vale) e repetições de pelo menos 1.
- `confirm`: tentativa → `addCompletedSet` no índice dela; pendente → `completeSet`; feita → `correctSet`. Em seguida `notifyWorkoutsChanged` e a seleção vai para `initialSelection(sets, tipo usado)`. Um segundo toque enquanto o primeiro está em curso não faz nada. O app não muda de exercício sozinho.
- Tocar num número abre o teclado (`NumberPad`) para aquele campo: a barra de anilhas e os botões de baixo dão lugar ao teclado, e o topo passa a mostrar `"Remada curvada, 2ª série de trabalho"` (ou `"de aquecimento"`). "OK" grava o número no campo e fecha; o botão de voltar do aparelho fecha sem gravar.
- Topo desta tarefa: o botão "Resumo do treino", que volta para a tela anterior. A linha `"Exercício 2 de 4"` com a tag do grupo, o nome e `describeSetCount`, com as contagens nas cores dos tipos. Pausa, "Anterior / Próximo", "Trocar exercício" e "Pular" chegam na tarefa 12.
- Posição inválida ou treino inexistente: volta para a tela anterior.
- `ValidationError` vira toast com a mensagem; outro erro vai para `reportError` com `screen: 'Registrar série'`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// LogSetScreen.test.tsx — fixtures: a routine whose first exercise has 1 warm-up + 3 work sets
it('opens on the first pending set, with its number, kind and the set count');
it('fills the fields from the last time and writes last time under each plate');
it('records the set, writes its values under the plate and moves to the next pending one');
it('records one set when "Concluir série" is pressed twice'); // Review Focus 4
it('keeps everything after the screen is mounted again'); // Review Focus 2: unmount, render again
it('creates a second warm-up without consuming a planned work set');
// warm-up 1 done; press "Aquecimento" → "2ª série", 5 plates; conclude → 2 warm-ups, 3 work pending
it('drops the tentative warm-up when going back to "Trabalho"');
it('offers one more set after the last one, filled like the previous');
it('shows the origin note when today’s load differs from last time');
it('types a load on the number pad and confirms it with OK');
it('does not let a set be recorded without reps');
it('corrects a done set with "Salvar correção", keeping when it was done');
it('returns a done set to pending from the menu');
it('removes a pending set from the menu, and shows the reason when it is the only one');
it('goes back when the position does not exist');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/features/workout`
Expected: FAIL.

- [ ] **Step 3: Implementar o gancho, o cartão, a tela e a rota**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test && pnpm lint && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app src
git commit -m "feat: add the set logging screen"
```

### Task 12: Pausar, encerrar e andar entre exercícios

Telas de referência: `02-registrar-serie-e-pausar`, quadros 1 e 2; `10-treino-estilo-final`, quadro 1 (botões de baixo).

**Files:**

- Create: `src/features/workout/WorkoutTopBar.tsx`, `ExerciseNav.tsx`, `exerciseOrder.ts`
- Modify: `src/features/workout/LogSetScreen.tsx`
- Test: `WorkoutTopBar.test.tsx`, `exerciseOrder.test.ts`, acréscimos em `LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `pauseWorkout`, `resumeWorkout`, `finishWorkout`, `setCurrentPosition`, `setExerciseSkipped`, `replaceWorkoutExercise`; `workoutShortTitle`, `formatTime`; `usePickerResult`; `useToast`.
- Produces:

```ts
// WorkoutTopBar.tsx
export function WorkoutTopBar(props: { workout: Workout; left: ReactNode }): JSX.Element;
/** Dims its children and blocks every touch while the workout is paused. */
export function PausedDim(props: { paused: boolean; children: ReactNode }): JSX.Element;

// exerciseOrder.ts
export function previousPosition(exercises: WorkoutExercise[], position: number): number | null;
export function nextPosition(exercises: WorkoutExercise[], position: number): number | null;
export function positionAfterSkip(exercises: WorkoutExercise[], position: number): number | null;

// ExerciseNav.tsx
export function ExerciseNav(props: {
  exercises: WorkoutExercise[];
  position: number;
  onGo: (position: number) => void;
}): JSX.Element;
```

Regras:

- `WorkoutTopBar`, rodando: `left` e o botão de pausar, só ícone, com rótulo de acessibilidade "Pausar treino". Pausado: o título curto do treino, "Encerrar" (contorno em cor de perigo) e "Continuar" (botão principal), e abaixo o aviso `"Treino pausado às 18:44"` com `"o tempo parado não entra na duração"`.
- Pausado, todo o resto da tela fica apagado e não responde a toque (`PausedDim`).
- "Encerrar" chama `finishWorkout`, depois `notifyWorkoutsChanged`, fecha as telas do treino voltando para a tela Hoje, e mostra o toast: `"Treino encerrado"` para concluído ou não concluído; `"Treino descartado"` quando nenhuma série foi feita. Não há outra confirmação.
- `previousPosition` e `nextPosition` andam só entre exercícios não pulados; `null` nas pontas. `positionAfterSkip`: o próximo não pulado; se não houver, o anterior; se não houver, `null`.
- `ExerciseNav`: dois botões lado a lado, `"‹ Anterior"` e `"Próximo ›"`, cada um com o nome do exercício para onde leva embaixo. No primeiro só existe "Próximo"; no último, só "Anterior". Ir e voltar não conclui nem apaga nada.
- Em `LogSetScreen`: o topo passa a ser `WorkoutTopBar` com o botão "Resumo do treino" à esquerda; ao abrir um exercício, grava `setCurrentPosition`; andar entre exercícios substitui a tela atual pela do outro exercício (não empilha).
- "Trocar exercício" abre o seletor em modo `single`, excluindo os exercícios do treino, e chama `replaceWorkoutExercise`; fica apagado e sem ação quando o exercício já tem série feita.
- "Pular" chama `setExerciseSkipped(true)` e vai para `positionAfterSkip`; se for `null`, volta ao resumo.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// exerciseOrder.test.ts — s = skipped
it('walks over skipped exercises'); // [a, s, c]: next(0) = 2, previous(2) = 0
it('has no previous at the first and no next at the last');
it('goes to the next one after a skip, or back when it was the last, or nowhere');

// WorkoutTopBar.test.tsx
it('pauses from the icon button and shows when it was paused');
it('continues from where it was');
it('ends the workout as incomplete when sets are left, and says "Treino encerrado"');
it('discards a workout with no set done, and says "Treino descartado"');

// LogSetScreen.test.tsx (additions)
it('does not record a set while paused'); // "Concluir série" does nothing
it('shows where "Anterior" and "Próximo" lead, and only "Próximo" on the first exercise');
it('remembers the exercise the user moved to');
it('replaces the exercise from the picker, and disables the action after a done set');
it('skips the exercise and moves to the next one');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/features/workout`
Expected: FAIL.

- [ ] **Step 3: Implementar a barra do treino, a navegação e as duas ações**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test && pnpm lint && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: pause, end and move between exercises during a workout"
```

### Task 13: Resumo do treino

Tela de referência: `10-treino-estilo-final`, quadro 4.

**Files:**

- Create: `src/features/workout/WorkoutExerciseBlock.tsx`, `WorkoutSummaryScreen.tsx`, `WorkoutScreen.tsx`, `useNow.ts`, `app/workout/[id]/index.tsx`
- Test: `WorkoutSummaryScreen.test.tsx`, `WorkoutExerciseBlock.test.tsx`

**Interfaces:**

- Consumes: `useWorkout`, `WorkoutTopBar`, `PausedDim`, `PlateBar`; `addWorkoutExercises`, `setExerciseSkipped`, `setCurrentPosition`; `workoutTitle`, `elapsedNow`, `formatMinutes`, `formatClock`, `formatTime`, `describeSetCount`; `usePickerResult`.
- Produces:

```ts
// WorkoutExerciseBlock.tsx — one exercise of a workout, used by the summary and by the detail
export function WorkoutExerciseBlock(props: {
  exercise: WorkoutExercise;
  highlighted: boolean; // the exercise in progress: name in the accent colour
  currentSetId?: string | null; // marks this plate as the current set
  onPress: () => void;
}): JSX.Element;

// useNow.ts
export function useNow(intervalMs: number): number;

// WorkoutScreen.tsx — the route /workout/[id]
export default function WorkoutScreen(): JSX.Element | null;
```

Regras:

- `WorkoutScreen` lê o treino: em andamento, mostra `WorkoutSummaryScreen`; treino inexistente, volta para a tela Hoje. O treino encerrado é tratado na tarefa 14; nesta tarefa ele também volta para a tela Hoje.
- O resumo não tem seta de voltar. Topo: `WorkoutTopBar` com o texto "Resumo do treino" à esquerda. O botão de voltar do aparelho leva à tela Hoje, com o treino continuando.
- Título por `workoutTitle`. Três dados: "Início" (`formatTime(startedAt)`), "Tempo" (`"26 min de 44"`: o decorrido por `elapsedNow`, atualizado a cada 20 segundos, e o número de minutos da estimativa) e "Descanso" (`formatClock(restSeconds)`).
- A lista de exercícios rola; o topo e os três dados ficam fixos.
- `WorkoutExerciseBlock`: nome, tag do grupo no fim da linha, uma linha com `"trocado, era Leg press."` (se houve troca) seguida de `describeSetCount`, e a barra de anilhas pequena com carga e repetições sob cada série feita. Exercício pulado: nome riscado, a tag mantida, e abaixo do nome a marca `"pulado"` com `"toque para desfazer"`, sem barra.
- O exercício em andamento é o de `currentPosition`; se ele estiver pulado, o primeiro não pulado. Ele aparece destacado, com a série da vez marcada na barra (`initialSelection`, quando ela é uma série gravada).
- Tocar num exercício grava `setCurrentPosition` e abre `/workout/<id>/exercise/<posição>`. Tocar num exercício pulado desfaz o pulo, sem navegar.
- "Adicionar exercício" abre o seletor em modo `multiple`, excluindo os do treino, e chama `addWorkoutExercises`.
- Rodapé fixo: o botão `"Continuar: Remada curvada"`, que abre o exercício em andamento. Com todos pulados, o botão não aparece.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// WorkoutSummaryScreen.test.tsx
it('shows the title, the start time, the elapsed time against the estimate and the rest time');
it('lists every exercise with its set count and the values of the done sets');
it('highlights the exercise in progress and continues it from the bottom button');
it('opens the exercise that was pressed and remembers it');
it('marks a replaced exercise with the name of the original');
it('shows a skipped exercise struck through and undoes the skip on press');
it('adds exercises from the picker at the end');
it('dims the list while paused and ends the workout from the top bar');
// WorkoutExerciseBlock.test.tsx
it('marks the current set and shows dashes under pending ones');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/features/workout`
Expected: FAIL.

- [ ] **Step 3: Implementar o bloco de exercício, o resumo e a rota**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test && pnpm lint && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app src
git commit -m "feat: add the workout summary screen"
```

### Task 14: Treino encerrado: não concluído, concluído e correção

Telas de referência: `03-nao-concluido-e-toasts`, quadro 1; `13-treino-estados-complementares`, quadro 5.

**Files:**

- Create: `src/features/workout/WorkoutDetailScreen.tsx`
- Modify: `src/features/workout/WorkoutScreen.tsx`, `src/features/workout/LogSetScreen.tsx`, `src/features/workout/useLogSet.ts`
- Test: `WorkoutDetailScreen.test.tsx`, acréscimos em `LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `useWorkout`, `WorkoutExerciseBlock`; `reopenWorkout`, `markWorkoutCompleted`, `deleteWorkout`, `getActiveWorkout`; `workoutShortTitle`, `weekdayName`, `formatDayMonth`, `formatTime`, `formatMinutes`; `ConfirmDialog`, `TopBar`.
- Produces: `WorkoutScreen` passa a mostrar `WorkoutDetailScreen` para treino `completed` ou `incomplete`.

Regras:

- Barra com voltar e o título `"Treino não concluído"` ou `"Treino concluído"`. Abaixo, o título curto do treino.
- Dados: "Dia" (`"sexta, 27/11"`) e "Horário" (`"18:05 a 18:41"`). No treino concluído, também "Duração" (`"34 min de 44"`: `elapsedMs` e os minutos da estimativa).
- Exercícios em `WorkoutExerciseBlock`, sem destaque. Tocar num exercício não pulado abre `/workout/<id>/exercise/<posição>` para corrigir as séries.
- Treino não concluído, nesta ordem: "Continuar treino" (botão principal), "Marcar como concluído" e, separado, "Excluir treino" em cor de perigo. Treino concluído: só "Excluir treino".
- "Continuar treino" chama `reopenWorkout` e `notifyWorkoutsChanged`; a mesma rota passa a mostrar o resumo, e a tela abre o exercício de `currentPosition`. O botão não aparece enquanto houver outro treino em andamento.
- "Marcar como concluído": `markWorkoutCompleted`, toast `"Treino marcado como concluído"`, volta.
- "Excluir treino" pede confirmação: título `"Excluir treino?"`, texto `"O treino será apagado como se não tivesse acontecido. Isso não tem volta."`, botões "Excluir" e "Cancelar". Confirmado: `deleteWorkout`, toast `"Treino excluído"`, volta.
- `LogSetScreen` num treino encerrado (modo de correção do treino): o topo é a barra comum com voltar e o título curto, sem pausa; não há "Trocar exercício", "Pular" nem nota de origem; "Anterior / Próximo" continuam. Uma série pendente pode ser concluída (o repositório carimba a hora do fim do treino) e uma feita pode ser corrigida ou desfeita. Os horários do treino não mudam.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// WorkoutDetailScreen.test.tsx
it('shows an incomplete workout with its day, times, exercises and the three ways out');
it('shows a completed workout with its duration and only "Excluir treino"');
it('continues an incomplete workout: the route turns into the summary');
it('hides "Continuar treino" while another workout is in progress');
it('marks the workout as completed and says so');
it('deletes the workout only after the confirmation');
it('opens an exercise to correct its sets');
// LogSetScreen.test.tsx (additions)
it('shows no pause, swap or skip in an ended workout');
it('corrects a set of an ended workout without changing its start, end or duration');
it('completes a set left pending in an ended workout, stamped with the workout end');
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/features/workout`
Expected: FAIL.

- [ ] **Step 3: Implementar a tela do treino encerrado e o modo de correção**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test && pnpm lint && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add ended workout screen with continue, complete, delete and corrections"
```

### Task 15: Exercícios e fichas: o que dependia de existir treino

Telas de referência: `07-exercicios`, quadros 1 e 3; `13-treino-estados-complementares`, quadro 6.

**Files:**

- Create: `src/features/routines/ArchivedRoutineScreen.tsx`, `app/routines/view/[id].tsx`
- Modify: `src/features/exercises/ExerciseRow.tsx`, `src/features/exercises/UsedInNote.tsx`, `src/features/exercises/ExerciseFormScreen.tsx`, `src/features/routines/ArchivedRoutinesScreen.tsx`
- Test: `ArchivedRoutineScreen.test.tsx`, acréscimos em `ExerciseListScreen.test.tsx`, `ExerciseFormScreen.test.tsx`, `ArchivedRoutinesScreen.test.tsx`, `RoutineEditorScreen.test.tsx`

**Interfaces:**

- Consumes: `ExerciseListItem.lastDoneOn`, `ExerciseDetail.workoutCount` (tarefa 7); `getRoutineDraft`, `unarchiveRoutine`, `describeRecurrence`, `variationLabel`, `describeSets`, `formatSeconds`; `MiniPlates`; `notifyRoutinesChanged`.
- Produces: rota `/routines/view/<id>`.

Regras:

- Lista de exercícios: sob o nome, `"última vez em 26/11"` (dia e mês de `lastDoneOn`) quando o exercício já foi feito; nada quando nunca foi.
- Cadastro do exercício: depois das linhas "Usado em…", a linha `"Feito em 14 treinos."` (`"Feito em 1 treino."`), só quando `workoutCount` é maior que zero. Ela aparece mesmo que o exercício não esteja em nenhuma ficha.
- Lista de fichas arquivadas: tocar na ficha abre `/routines/view/<id>`; "Reativar" continua na linha.
- `ArchivedRoutineScreen`: barra com voltar, o nome da ficha, a tag "arquivada" e, à direita, o botão "Reativar". Corpo só de leitura: a regra de repetição com o ícone do seu tipo, o descanso (`"descanso de 1 min 30 s"`, ou `"descanso não definido"`), as abas das variações quando há mais de uma, e os exercícios da variação escolhida com tag, `MiniPlates` e `describeSets`. Nenhum controle de edição.
- "Reativar": `unarchiveRoutine`, `notifyRoutinesChanged`, o mesmo toast que a lista de arquivadas já mostra, e volta.
- Edição de ficha: um teste novo confirma que uma ficha com treino não oferece "Excluir ficha" no menu.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('shows when each exercise was last done, and nothing for one never done'); // ExerciseListScreen
it('says in how many workouts the exercise was done, in singular and plural'); // ExerciseFormScreen
it('opens an archived routine from the archived list'); // ArchivedRoutinesScreen
it('shows an archived routine read-only: rule, rest, variations and exercises'); // ArchivedRoutineScreen
it('has nothing to edit: no save, no add, no remove');
it('reactivates the routine and goes back');
it('does not offer "Excluir ficha" for a routine with a workout'); // RoutineEditorScreen
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test src/features/exercises src/features/routines`
Expected: FAIL.

- [ ] **Step 3: Implementar as mudanças e a tela nova**

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test && pnpm lint && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app src
git commit -m "feat: show last workout dates, workout counts and archived routines read-only"
```

### Task 16: Versão 0.2.0 no celular, por cima dos dados (feita pelo orquestrador)

**Files:**

- Modify: `app.json` (`expo.version` `0.2.0`, `expo.android.versionCode` `2`), `package.json` (`version` `0.2.0`), `README.md` (estado do projeto)

- [ ] **Step 1: Subir a versão**

`app.json`: `"version": "0.2.0"` e, dentro de `android`, `"versionCode": 2`. `package.json`: `"version": "0.2.0"`. Rodar `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`.

- [ ] **Step 2: Provar a atualização no emulador antes de tocar no celular**

1. Compilar a etiqueta `v0.1.0` para o emulador (`FITTRACK_ARCHS=x86_64`, assinada com a mesma chave) numa cópia de trabalho temporária, instalar num emulador limpo, criar um exercício com grupo novo e uma ficha com duas variações.
2. Compilar esta versão para o emulador e instalar com `adb install -r`.
3. Expected: a instalação termina com `Success`; o app abre; o exercício e a ficha continuam lá; `PRAGMA foreign_key_check` não devolve linha; as três tabelas novas existem.
4. Fazer um treino inteiro no emulador: iniciar, registrar séries, digitar um valor, criar um aquecimento a mais, pausar, continuar, fechar o app à força no meio e reabrir, encerrar com séries sobrando, continuar depois, marcar como concluído.

- [ ] **Step 3: Compilar a versão do celular**

Run: `bash scripts/build-apk.sh`
Expected: `dist/fit-track-0.2.0.apk`, e a impressão digital SHA-256 do assinante igual à de `dist/fit-track-0.1.0.apk` (conferir com `apksigner verify --print-certs` nos dois).

- [ ] **Step 4: Instalar no S23**

Pedir ao usuário o endereço e a porta da tela de Depuração sem fio (o pareamento já existe) e rodar `bash scripts/install-apk.sh <ip:porta>`. Se o script acusar assinatura diferente, parar: nunca desinstalar o app.

Expected: `Success`, o app abre, e as fichas e os exercícios do usuário continuam lá.

- [ ] **Step 5: Conferência no aparelho, com o usuário**

- as fichas e os exercícios criados na versão anterior continuam todos lá;
- a tela Hoje lista as fichas com a variação da vez e a duração estimada;
- "Conferir o treino" permite trocar de ficha e de variação, trocar, tirar e acrescentar exercício, e nada disso muda a ficha;
- registrar uma série custa um toque quando os números já vêm certos;
- os botões de mais e menos e o teclado de digitar funcionam, com vírgula;
- a barra de anilhas desliza com muitas séries e mostra as escondidas;
- um aquecimento a mais não consome série de trabalho;
- "Anterior" e "Próximo" não apagam nada; "Pular" e "Trocar exercício" funcionam;
- pausar apaga a tela e para o tempo; "Continuar" volta ao mesmo ponto;
- fechar o app no meio do treino e reabrir volta ao mesmo exercício, sem perder série;
- encerrar com séries sobrando gera o aviso de treino não concluído, com continuar, marcar como concluído e excluir;
- no segundo treino da mesma ficha, a variação alternou e os campos vieram com os valores da última vez;
- corrigir uma série de um treino já encerrado funciona;
- uma ficha arquivada abre para consulta; a lista de exercícios mostra "última vez em";
- tudo funciona em modo avião.

- [ ] **Step 6: Documentar e publicar (perguntar antes)**

`README.md`: "on delivery 3 of 4" e a entrega 2 como feita em `v0.2.0`. Commit `build: release 0.2.0`. Perguntar ao usuário antes de enviar ao GitHub, criar a etiqueta `v0.2.0` e juntar na `main`.

---

## Pendências herdadas da entrega 1

Entram neste plano:

- Ficha arquivada não abria para consulta, embora a spec diga que abre (tarefa 15).
- `isRoutineUsed` devolvia sempre falso, `workoutCount` sempre zero e `lastDoneOn` sempre nulo (tarefas 5 e 7).
- "Feito em N treinos" no cadastro do exercício e "última vez em" na lista (tarefa 15).

Perguntas ao usuário que ficaram sem resposta e continuam abertas (não bloqueiam esta entrega):

- Remover variação é um toque longo na aba, sem dica na tela.
- Textos escritos sem estarem nas telas: "As mudanças feitas nesta ficha serão perdidas.", "As mudanças feitas neste exercício serão perdidas.", "Nenhum exercício arquivado", "Nenhuma ficha arquivada", "Você ainda não tem fichas.", "Ficha alterada.", o rótulo "Nome do grupo".
- O aviso de cópia do Android cobre o toast "Registro copiado".
- A permissão de internet pode ser removida do app.
- O calendário de "Começa em" segue o idioma do sistema.

Achados menores da revisão da entrega 1, ainda abertos, para tratar quando a área for tocada:

- **Toasts:** a posição supõe a barra de abas em toda tela, então em telas sem abas o toast encosta no botão do rodapé; `TAB_BAR_HEIGHT` é uma constante local.
- **Carga e texto:** `parseLoad` sem testes para `.5`, `5.`, `62,` e `007`; `formatLoad` sem proteção contra negativo; na tela de séries previstas, texto inválido no campo de carga é descartado em silêncio e `0` repetições é aceito como previsão.
- **Fichas:** `routines.ts` passou de 500 linhas; `listRoutines` faz cerca de três consultas por ficha; `toRecurrence` esconde linhas corrompidas; o retrato da versão guarda a data de início antiga quando só ela muda; dias da semana fora de 1 a 7 e `restDays` não inteiro passam na validação; a chave das linhas da edição usa só `exerciseId`; sem proteção contra toque duplo em "Salvar".
- **Exercícios:** sem proteção contra toque duplo em "Salvar"; os ganchos de lista engolem o erro da primeira leitura e leem duas vezes; a lista de arquivados é carregada só para contar; o campo de busca não tem botão de limpar.
- **Banco e carga inicial:** um grupo pré-carregado futuro que colida com um grupo do usuário quebra no índice único; exercício pré-carregado futuro pode duplicar o nome de um do usuário; a ordem dos grupos vem do índice da lista; `Number('')` numa configuração vira 0 em vez do padrão.
- **Erros:** um erro fatal antes de o banco abrir só chega ao console; falha de fonte é registrada com a ação "abrir o banco de dados"; cópia do registro na tela de erro de inicialização não dá retorno; `useCopyLog` sem proteção contra toque duplo.
- **Acessibilidade:** o menu não tem papel de menu nem estado aberto; o fundo do diálogo repete o rótulo do botão cancelar; o erro do campo de texto não é anunciado; os botões de dias da semana ficam menores que 44 em telas estreitas; `SelectField` esconde o valor escolhido do leitor de tela.
- **Aparência:** números soltos fora dos tokens de espaçamento em vários componentes; o ícone de configurações tem duas linhas e o desenho tem três; rótulo de aba inativa em peso médio.
- **Ferramentas:** `build-apk.sh` procura a chave em `~/.gradle` e não em `$GRADLE_USER_HOME`; o `ci.yml` não declara permissões mínimas; `react-dom` está listado num app só de Android; o cache do Babel pode servir SQL antigo depois de uma migração nova (usar `expo start -c`).
