# fit-track, entrega 3: planejamento e calendário — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer o app dizer o que treinar em cada dia, a partir das regras das fichas e do que foi feito de verdade, registrar faltas ("Não fui"), e mostrar feito, falta e planejado no calendário por dia, semana e mês.

**Architecture:** O planejamento não é gravado: uma regra pura em `src/domain/planning/` recebe as fichas, os treinos feitos e as faltas, e simula um dia de cada vez. O banco só ganha a tabela de faltas e uma coluna nos treinos. Um repositório junta os fatos e chama a regra; a tela Hoje e o calendário leem dele.

**Tech Stack:** O da entrega 2, sem dependência nova. O relógio do sistema para ajustar horário usa `@react-native-community/datetimepicker`, que já está no projeto.

**Spec:** [docs/superpowers/specs/2026-11-30-fit-track-design.md](../specs/2026-11-30-fit-track-design.md), seção 5.4 inteira, e em 5.5 os itens "Começar treino" (ficha programada, "Não fui"), "treino lançado depois em data passada" e "início e fim podem ser ajustados à mão". Telas: `01-comecar-treino` (quadros 1 e 3), `04-calendario` e `14-planejamento-estados-complementares`.

Este é o terceiro de quatro planos. Ele supõe a entrega 2 concluída: os nomes de funções, tipos e telas citados em "Consumes" são os que o plano da entrega 2 define. Antes de despachar a tarefa 1, o orquestrador confere esses nomes contra o código que existir e corrige o plano onde a entrega 2 tiver ficado diferente.

## O que entra e o que fica para depois

Entra: a regra do dia e a projeção, faltas manuais e automáticas, desfazer falta, a tela Hoje com a ficha programada, as três visões do calendário, lançar um treino em data passada e ajustar o horário de um treino.

Fica para a entrega 4: o ícone de análise na visão de dia, o histórico de treinos e tudo o que mostra o trabalho.

## Global Constraints

Valem todas as restrições do plano da entrega 2 (seção "Global Constraints" de `2026-11-30-fit-track-entrega-2-registro-do-treino.md`), e mais estas:

- O planejamento nunca é gravado. Só fatos são gravados: treinos e faltas. Dias passados mostram apenas fatos; de hoje em diante, a projeção.
- A semana começa na segunda-feira. Dias são texto `yyyy-mm-dd` no horário local do aparelho. Toda conta de datas é feita por componentes locais (ano, mês, dia), nunca somando milissegundos.
- No máximo um treino planejado por dia.
- As migrações anteriores não são editadas. A migração desta entrega só cria uma tabela e acrescenta uma coluna com valor padrão; não recria tabela existente.
- A regra de planejamento fica em `src/domain/planning/`, sem React e sem banco, e os exemplos da seção 5.4 da spec são casos de teste, com as mesmas fichas e os mesmos dias.
- O ícone de descanso é sempre o nome `rest` de `src/ui/Icon.tsx`, nunca um ícone escolhido na tela. O usuário escolheu a bateria carregando (`BatteryCharging`, opção B da tela 17); as telas 04 e 14 já mostram esse ícone.
- Marcas do calendário: cheia amarela para treino concluído, contorno amarelo para não concluído, contorno cinza para planejado, contorno em cor de perigo para falta. Nenhuma usa verde.

## Review Focus

1. **Semanas sem abrir o app.** Depois de um mês parado, o app não cria uma fila de treinos atrasados de dias fixos: cada ficha tem no máximo uma ocorrência pendente, e as faltas automáticas só existem a partir do dia em que o planejamento passou a valer. Testes nas tarefas 4 e 5.
2. **Falta desfeita não volta.** Desfazer uma falta e reabrir o app não a recria; lançar um treino num dia com falta troca a falta pelo treino. Testes nas tarefas 5 e 6.
3. **Ficha mudada no meio do caminho.** Ficha arquivada sai do plano; data de início no futuro não planeja nada antes dela; trocar a regra de descanso para dias fixos não quebra a projeção. Teste nas tarefas 3 e 4.
4. **Viradas de calendário.** Somar dias atravessando fim de mês, fim de ano e 29 de fevereiro; semana que atravessa dois meses; mês que começa num domingo. Teste na tarefa 2.
5. **Dois treinos no mesmo dia.** O calendário mostra os dois, e a regra conta cada um para a sua ficha. Testes nas tarefas 3 e 8.

---

## File Structure

```text
drizzle/<timestamp>_planning/          migração: tabela absences e coluna workouts.times_known
src/db/schema.ts                       + absences, workouts.timesKnown
src/db/repositories/planning.ts        faltas, início do planejamento, plano do período, faltas automáticas
src/db/repositories/pastWorkouts.ts    lançar treino em data passada, ajustar horário
src/domain/planning/
  calendar.ts     somar dias, semana, grade do mês, títulos, letra da ficha, "amanhã / terça"
  types.ts        PlanRoutine, DoneFact, AbsenceFact, PlannedDay, PlanInput, PlanResult
  plan.ts         a simulação dia a dia
src/features/today/                    TodayScreen e useToday ganham a ficha programada e "Não fui"
src/features/calendar/
  CalendarScreen.tsx, useCalendar.ts, CalendarHeader.tsx, DayMark.tsx
  WeekView.tsx, MonthView.tsx, DayView.tsx
src/features/workout/
  ReviewWorkoutScreen.tsx              ganha o modo "Lançar treino"
  WorkoutDetailScreen.tsx              ganha a folha de horário
  WorkoutTimesSheet.tsx
```

---

### Task 1: Tabela de faltas e coluna de horário informado

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- Modify também `src/db/workoutsSchema.test.ts`: ele afirma que `__drizzle_migrations` tem 2 linhas depois de aplicar a pasta `drizzle/` inteira; com a migração nova passa a 3 (ou conte as pastas).
- O padrão "aplicar só as migrações antigas a partir de uma pasta temporária" já existe em `src/db/workoutsSchema.test.ts` (`fs.mkdtempSync` + `cpSync` + `migrateWithForeignKeysOff`); as duas pastas existentes são `20261130185123_great_puff_adder` e `20261201015513_workouts`. Gerar a nova com `pnpm exec drizzle-kit generate --name planning`.
- `isRoutineUsed` (`src/db/repositories/routines.ts`) só olha `workouts`. Uma ficha que só tem faltas seria excluída e bateria na chave estrangeira de `absences.routine_id`. Nesta tarefa: `isRoutineUsed` passa a contar também as faltas, com teste.

**Files:**

- Modify: `src/db/schema.ts`
- Create: `drizzle/<timestamp>_planning/` (gerado), `drizzle/migrations.js` regenerado
- Test: `src/db/planningSchema.test.ts`

**Interfaces:**

- Produces:
  - `absences`: `...entityColumns`, `date` (texto `yyyy-mm-dd`, com índice único), `routineId` (referência a `routines.id`: a ficha que estava planejada), `automatic` (booleano), `dismissedAt` (inteiro, nulo: preenchido quando a falta foi desfeita).
  - `workouts.timesKnown`: booleano, obrigatório, padrão verdadeiro. Falso só em treino lançado em data passada sem horário.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('creates the absences table with one row per day'); // second insert for the same date fails
it('refuses an absence whose routine does not exist');
it('adds times_known as true to every workout that already existed');
// apply migrations 1 and 2 from a temp folder, start and finish a workout, record counts;
// apply all migrations → counts unchanged, timesKnown true, foreign_key_check clean
it('lists three migrations in drizzle/migrations.js');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/planningSchema.test.ts`. Expected: FAIL.

- [ ] **Step 3: Declarar e gerar** — `pnpm exec drizzle-kit generate --name planning`. Conferir que o SQL tem só `CREATE TABLE`, `CREATE UNIQUE INDEX` e um `ALTER TABLE workouts ADD COLUMN`, sem recriar tabela.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db drizzle
git commit -m "feat: add absences table and known-times flag for workouts"
```

### Task 2: Regras puras de calendário

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- Assinaturas reais em `src/domain/dates.ts`: `formatDayMonth(timestamp: number)`, `weekdayName(date: Date)`, `parseIsoDate(iso): Date`, `formatLongDate(date: Date)` (já devolve "segunda, 30 de novembro"), `formatIsoDate` (dd/mm/aaaa), `todayIsoDate(now: Date = new Date())`. Para um dia em texto ISO: `formatDayMonth(parseIsoDate(iso).getTime())`.
- `formatDayTitle` é `formatLongDate(parseIsoDate(iso))`: reutilize, não reescreva. `relativeDayLabel` reutiliza `weekdayName`.

**Files:**

- Create: `src/domain/planning/calendar.ts`
- Test: `src/domain/planning/calendar.test.ts`

**Interfaces:**

- Consumes: `parseIsoDate`, `todayIsoDate`, `weekdayName`, `formatDayMonth` de `src/domain/dates.ts`.
- Produces:

```ts
export function addDays(iso: string, days: number): string;
export function isoWeekday(iso: string): number; // 1 = Monday ... 7 = Sunday
export function mondayOf(iso: string): string;
export function weekDays(iso: string): string[]; // the 7 days, Monday to Sunday, of the week of `iso`
export function monthGrid(year: number, month: number): string[][]; // month 1-12; full weeks
export function formatWeekTitle(mondayIso: string): string; // "30 de nov. a 6 de dez."
export function formatMonthTitle(year: number, month: number): string; // "novembro de 2026"
export function formatDayTitle(iso: string): string; // "quinta, 26 de novembro"
export function shortWeekday(iso: string): string; // "seg", "ter", "qua", "qui", "sex", "sáb", "dom"
export function routineLetter(routineName: string): string;
export function relativeDayLabel(iso: string, todayIso: string): string;
```

Regras:

- `monthGrid`: da segunda-feira da semana do dia 1 até o domingo da semana do último dia; 4, 5 ou 6 semanas.
- `formatWeekTitle`: dia e mês abreviado com ponto das duas pontas; se a semana cabe num mês, `"7 a 13 de dez."`. Abreviações: jan., fev., mar., abr., mai., jun., jul., ago., set., out., nov., dez.
- `routineLetter`: para nome no formato `Ficha X` (X com 1 a 3 caracteres), o `X`; senão a primeira letra do nome, em maiúscula.
- `relativeDayLabel`: `"hoje"`, `"amanhã"`, o dia da semana por extenso para 2 a 6 dias à frente (`"terça"`), e `dd/mm` para o resto.

- [ ] **Step 1: Escrever os testes que falham**

```ts
expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
expect(isoWeekday('2026-11-30')).toBe(1);
expect(isoWeekday('2026-12-06')).toBe(7);
expect(mondayOf('2026-12-06')).toBe('2026-11-30');
expect(weekDays('2026-12-03')).toEqual([
  '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
]);
// November 2026: the 1st is a Sunday → the grid starts on Monday 26 October, 6 weeks
expect(monthGrid(2026, 11)[0][0]).toBe('2026-10-26');
expect(monthGrid(2026, 11)).toHaveLength(6);
expect(monthGrid(2026, 11)[5][6]).toBe('2026-12-06');
expect(monthGrid(2027, 2)).toHaveLength(4); // February 2027 starts on a Monday, 28 days
expect(formatWeekTitle('2026-11-30')).toBe('30 de nov. a 6 de dez.');
expect(formatWeekTitle('2026-12-07')).toBe('7 a 13 de dez.');
expect(formatMonthTitle(2026, 11)).toBe('novembro de 2026');
expect(formatDayTitle('2026-11-26')).toBe('quinta, 26 de novembro');
expect(shortWeekday('2026-12-05')).toBe('sáb');
expect(routineLetter('Ficha A')).toBe('A');
expect(routineLetter('Ficha AB')).toBe('AB');
expect(routineLetter('peito e costas')).toBe('P');
expect(relativeDayLabel('2026-11-30', '2026-11-30')).toBe('hoje');
expect(relativeDayLabel('2026-12-01', '2026-11-30')).toBe('amanhã');
expect(relativeDayLabel('2026-12-03', '2026-11-30')).toBe('quinta');
expect(relativeDayLabel('2026-12-12', '2026-11-30')).toBe('12/12');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/planning`. Expected: FAIL.

- [ ] **Step 3: Implementar `calendar.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/planning
git commit -m "feat: add calendar date rules"
```

### Task 3: Regra do dia: fichas com descanso em dias, faltas e projeção

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- `Recurrence` (em `src/domain/routines/types.ts`) é `{ type: 'rest_days'; restDays } | { type: 'weekdays'; weekdays }`, com dias da semana ISO de 1 a 7. O literal do tipo por descanso é `'rest_days'`.

**Files:**

- Create: `src/domain/planning/types.ts`, `src/domain/planning/plan.ts`
- Test: `src/domain/planning/plan.rest.test.ts`

**Interfaces:**

- Consumes: `Recurrence` de `src/domain/routines/types.ts`; `addDays`, `isoWeekday` (tarefa 2).
- Produces:

```ts
// types.ts
export type PlanRoutine = {
  id: string;
  recurrence: Recurrence;
  startDate: string;
  variationCount: number;
}; // active routines only, in list order
export type DoneFact = { date: string; routineId: string; variationIndex: number };
export type AbsenceFact = { date: string; routineId: string };
export type PlannedDay = { date: string; routineId: string; variationIndex: number };
export type PlanInput = {
  routines: PlanRoutine[];
  done: DoneFact[]; // every workout, ended or in progress, any date
  absences: AbsenceFact[]; // not dismissed
  dismissed: string[]; // days whose absence was undone
  today: string;
  until: string; // last day to project, today or later
  autoSince: string; // first day on which a missed day becomes an automatic absence
};
export type PlanResult = {
  planned: PlannedDay[]; // at most one per day, from today to `until`, in date order
  missed: AbsenceFact[]; // past days that were planned and have no record: absences to create
};

// plan.ts
export function buildPlan(input: PlanInput): PlanResult;
```

Regras (spec 5.4). A simulação anda um dia de cada vez, do dia inicial até `until`.

- Dia inicial: o mais antigo entre `today` e `autoSince`, nunca mais de 56 dias antes de `today`, recuado até a segunda-feira da sua semana.
- Vencimento de ficha com descanso de N dias: a data do treino mais recente dela (em `done`, anterior ao dia simulado) + N + 1; se nunca foi feita, a `startDate`.
- Em cada dia, as candidatas são as fichas vencidas (vencimento ≤ dia). Entra a que venceu há mais tempo; em empate, a que vem primeiro em `routines`. As demais continuam vencidas.
- Dia passado (antes de `today`): valem só os fatos. Cada treino de `done` naquele dia renova o vencimento da sua ficha (dia + N + 1) e a variação seguinte dela. Uma falta em `absences` não muda vencimento nenhum. Se o dia tinha candidata, não tem treino, não tem falta, não está em `dismissed` e é igual ou posterior a `autoSince`, ele entra em `missed` com a ficha candidata, e passa a valer como falta dali em diante.
- Hoje: se já existe treino hoje em `done` ou falta hoje em `absences`, não há planejado para hoje, e os fatos valem como num dia passado. Senão, a candidata é o planejado de hoje e a simulação supõe que ela será feita hoje.
- Dias depois de hoje: a candidata é o planejado, e a simulação supõe que será feita nesse dia.
- Variação de um planejado: a seguinte à do último treino daquela ficha (real ou simulado), voltando ao início depois da última; `0` se nunca foi feita.
- Ficha com `startDate` posterior ao dia não é candidata nesse dia.
- Nesta tarefa, fichas de dias fixos são ignoradas (não são candidatas); a tarefa 4 as acrescenta.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// helper: rest(id, restDays, startDate, variationCount = 1); 2026-11-30 is a Monday
it('alternates two routines with 3 rest days: A B — — A B — — A B');
// A starts Mon 30/11, B Tue 01/12, today Mon 30/11, until Wed 09/12 →
// planned: 30 A, 01 B, 04 A, 05 B, 08 A, 09 B
it('moves everything one day after an absence, keeping the order');
// spec: planned Fri A, Sat B; absence on Friday → Sat A, Sun B, Wed A, Thu B
it('counts the rest from the day the workout was really done');
// A (rest 3) done on Wednesday instead of Monday → next A on Sunday
it('keeps the routine that was left behind due for the next day');
// both due today, B done today → tomorrow A
it('plans nothing today once a workout was done today');
it('plans nothing today once today has an absence');
it('picks the routine due for longer, then the first in the list');
it('plans nothing before the start date of a routine');
it('alternates variations along the projection'); // 2 variations, last done 0 → 1, 0, 1
it('lists past planned days without any record as missed, from autoSince on');
// today Thu; A due Mon and never done; autoSince Tue → missed: Tue, Wed (A both days)
it('does not list a dismissed day, nor a day with a workout or an absence, as missed');
it('counts two workouts on the same day, each for its routine'); // Review Focus 5
it('returns nothing with no routines');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/planning/plan.rest.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar `types.ts` e `buildPlan` para fichas com descanso em dias**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain/planning && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/planning
git commit -m "feat: add the rule of the day for rest-based routines"
```

### Task 4: Regra do dia: fichas de dias fixos e atraso da semana

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- `Recurrence` é `{ type: 'rest_days'; restDays } | { type: 'weekdays'; weekdays }` (ISO 1 a 7).
- `nextVariationIndex` (`src/db/repositories/workouts.ts`) ignora treino `in_progress` e ordena por `startedAt`. A variação que `buildPlan` escolhe tem de ser a mesma que a tela "Conferir o treino" abre: acrescente um teste de coerência entre os dois.

**Files:**

- Modify: `src/domain/planning/plan.ts`
- Test: `src/domain/planning/plan.weekdays.test.ts`

**Interfaces:**

- Consumes e produces: os mesmos da tarefa 3; `buildPlan` passa a tratar `recurrence.type === 'weekdays'`.

Regras (spec 5.4, "Ficha de dias fixos também anda depois de uma falta"):

- Uma **ocorrência** é uma ficha de dias fixos num dia marcado, a partir da `startDate`. Ela nasce no dia marcado com data efetiva = dia + atraso da semana naquele momento, e fica pendente até a ficha ser feita.
- O **atraso da semana** começa cada segunda-feira valendo o número de ocorrências pendentes naquele momento (as que sobraram da semana anterior) e é zero se nada sobrou.
- Uma falta num dia cuja ficha faltada é de dias fixos soma 1 ao atraso e empurra um dia a data efetiva de todas as ocorrências pendentes. Falta de ficha com descanso em dias não mexe no atraso.
- Uma ocorrência é candidata do dia quando a sua data efetiva é ≤ dia; a data efetiva é o seu "venceu em" na disputa com as outras fichas, de qualquer regra.
- Fazer uma ficha de dias fixos (fato ou simulação) tira a ocorrência pendente dela. Se ela não tinha ocorrência pendente, tira a próxima ocorrência dela ainda na mesma semana (segunda a domingo), se houver; senão, nada.
- Cada ficha tem no máximo uma ocorrência pendente: quando nasce uma nova e a anterior da mesma ficha ainda está pendente, a anterior é descartada.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// helper: fixed(id, weekdays, startDate); weeks start on Monday 30/11/2026
it('plans each routine on its marked days when nothing is missed');
// A Mon, B Wed, C Fri → 30 A, 02 B, 04 C, 07 A
it('shifts the whole week one day after an absence, keeping the gaps');
// spec: A Mon, B Wed, C Fri; absence Monday → Tue A, Thu B, Sat C, next Mon A
it('carries what did not fit into the next week, which starts late');
// spec: A..F Mon..Sat; absences Monday and Tuesday →
// Wed A, Thu B, Fri C, Sat D, Sun E, Mon F, Tue A, Wed B, Thu C, Fri D, Sat E, Sun F,
// and the Monday after that is A again, on its own day
it('returns to the marked days on the first Monday with nothing left over');
it('keeps one pending occurrence per routine after weeks without training'); // Review Focus 1
// A..F Mon..Sat, no fact for 4 weeks, autoSince = today (Monday) →
// planned from today: A B C D E F on Mon..Sat, exactly one of each
it('does not add delay for an absence of a rest-based routine');
it('mixes fixed and rest-based routines by who is due for longer, then list order');
it('uses up the next occurrence of the week when a fixed routine is done early');
// A on Thursday, done on Tuesday of the same week → nothing planned on Thursday
it('plans a fixed routine left behind for the next day without delaying the others');
// A Mon, B Wed; on Monday the user does a rest-based routine R instead → Tue A, Wed B
it('ignores marked days before the start date');
it('handles a routine changed from rest days to fixed days'); // Review Focus 3
// facts from when it was rest-based do not break the projection: it is planned on its marked days
it('lists missed fixed days as absences and applies their delay to the following days');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/planning/plan.weekdays.test.ts`. Expected: FAIL.

- [ ] **Step 3: Acrescentar as ocorrências e o atraso a `buildPlan`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain/planning && pnpm typecheck`. Expected: PASS (os testes da tarefa 3 continuam passando).

- [ ] **Step 5: Commit**

```bash
git add src/domain/planning
git commit -m "feat: plan fixed-weekday routines with the weekly delay"
```

### Task 5: Repositório do planejamento

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- `listRoutines` devolve `RoutineListItem`, sem o objeto `Recurrence`, sem `startDate` e sem o número de variações. Monte `PlanRoutine` por `getRoutineDraft(db, id)`, que devolve `{ draft, version, used }` (use `draft.recurrence`, `draft.startDate`, `draft.variations.length`), como `listStartOptions` em `src/db/repositories/workoutQueries.ts` já faz.
- `getSettings` / `updateSettings` só conhecem as chaves tipadas (`secondsPerSet`, `defaultRestSeconds`, `loadStepGrams`); `updateSettings` ignora qualquer outra. `ensurePlanningSince` lê e grava direto na tabela `settings` (chave e valor em texto).
- Estimativa como em `listStartOptions`: `estimateSeconds(setCount, secondsPerSet, draft.restSeconds ?? defaultRestSeconds)`. Caminhos: `estimateSeconds` em `src/domain/workouts/estimate.ts`; `workoutTitle({ routineName, variationLabel, variationCount })` e `workoutShortTitle` em `src/domain/workouts/titles.ts`; `variationLabel(name, index, total)` em `src/domain/routines/recurrence.ts`.
- `listFinishedWorkoutsOn(db, isoDate)` serve um dia só e não traz `timesKnown`; `toListItems` não é exportada. Para o intervalo do calendário escreva uma consulta por intervalo, exportando ou reaproveitando `toListItems`, e acrescente `timesKnown` ao item.
- `StartOption` é `{ routineId, routineName, variationCount, variationIndex, variationLabel, title, groups, exerciseCount, estimatedSeconds }`: reaproveite a lógica de `listStartOptions` para a variação escolhida pelo plano.

**Files:**

- Create: `src/db/repositories/planning.ts`
- Test: `src/db/repositories/planning.test.ts`

**Interfaces:**

- Consumes: `buildPlan` e tipos (tarefas 3 e 4); `addDays`, `routineLetter` (tarefa 2); `listRoutines`, `getRoutineDraft`, `getSettings`; `estimateSeconds`, `workoutTitle`, `workoutShortTitle`, `variationLabel`; tabelas `workouts`, `absences`, `settings`.
- Produces:

```ts
export type PlannedEntry = {
  kind: 'planned';
  routineId: string;
  variationIndex: number;
  title: string; // "Ficha A, variação A2"
  letter: string;
  groups: string[];
  exerciseCount: number;
  estimatedSeconds: number;
};
export type WorkoutEntry = {
  kind: 'workout';
  workoutId: string;
  title: string;
  letter: string;
  status: WorkoutStatus;
  timesKnown: boolean;
  startedAt: number;
  endedAt: number | null;
  durationMs: number;
  estimatedSeconds: number;
};
export type AbsenceEntry = { kind: 'absence'; routineId: string; title: string; letter: string };
export type DayEntry = PlannedEntry | WorkoutEntry | AbsenceEntry;
export type CalendarDay = { date: string; entries: DayEntry[] }; // no entries = rest

export function ensurePlanningSince(db: Db, today: string): string;
export function recordMissedDays(db: Db, today: string): number; // absences created
export function registerAbsence(db: Db, date: string, routineId: string): void;
export function undoAbsence(db: Db, date: string): void;
export function getCalendarDays(db: Db, from: string, to: string, today: string): CalendarDay[];
export function getPlannedToday(db: Db, today: string): PlannedEntry | null;
export function getNextPlannedDates(db: Db, today: string): Record<string, string>; // routineId → date
```

Regras:

- `ensurePlanningSince`: lê a chave `planningSince` da tabela `settings`; se não existe, grava `today` e devolve. É a data a partir da qual dias sem registro viram falta automática.
- `recordMissedDays`: garante `planningSince`, roda `buildPlan` até `today` e grava uma falta `automatic` para cada item de `missed`. Rodar de novo sem nada novo grava zero.
- `registerAbsence`: grava a falta do dia (`automatic` falso). Se já existe linha para o dia, reativa (limpa `dismissedAt`) e atualiza a ficha. Recusa dia com treino (`'Já existe um treino neste dia.'`) e dia futuro.
- `undoAbsence`: preenche `dismissedAt`; a linha fica, para a falta automática não voltar.
- `getCalendarDays`, um item por dia do intervalo, em ordem: os treinos do dia (ordem de `startedAt`); se não há treino, a falta ativa do dia; se não há nenhum dos dois e o dia é hoje ou futuro, o planejado de `buildPlan`. Dia passado sem fato fica sem entradas. A projeção vai no máximo a 400 dias depois de `today`; além disso, sem entradas.
- `title` do planejado e da falta é `workoutTitle` com a variação: a planejada, ou, na falta, a que seria a da vez naquele dia. `letter` por `routineLetter`.
- `getPlannedToday`: o planejado de hoje, ou `null` (descanso, treino já feito hoje, ou falta hoje).
- `getNextPlannedDates`: para cada ficha ativa, o primeiro dia, de hoje até 60 dias à frente, em que ela é a planejada; fichas sem dia nesse intervalo ficam fora.
- Fichas arquivadas não entram em `PlanInput.routines`. Treinos em andamento contam como feitos.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('stores the first day of planning once'); // second call with a later day returns the first
it('records nothing as missed before planning started'); // routine due for a week, first open today
it('records one automatic absence per missed planned day, and nothing the second time');
it('does not bring back an absence that was undone'); // Review Focus 2
it('registers an absence for today and refuses a day with a workout or a future day');
it('reactivates an undone absence when it is registered again');
it('shows past days with facts only, and the projection from today on');
it('shows the workout, not the absence, on a day that has both');
it('shows two workouts on the same day, in the order they started');
it('leaves archived routines out of the plan and counts a workout in progress as done');
it('gives the title, letter, groups and estimate of a planned day');
it('tells what is planned today, or nothing after a workout or an absence today');
it('tells the next planned day of each routine');
it('does not create a backlog after a month without opening the app'); // Review Focus 1
// planningSince 35 days ago, six fixed routines Mon..Sat, no facts →
// recordMissedDays creates at most one absence per past planned day, and getCalendarDays
// for this week shows each routine exactly once
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/planning.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar o repositório**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db
git commit -m "feat: add planning repository with absences and calendar days"
```

### Task 6: Repositório: treino em data passada e horário ajustado à mão

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- `startWorkout(db, input, now)` recusa quando há treino em andamento, tira `date` de `now`, e `StartWorkoutInput` não tem `date`. `createPastWorkout` não pode chamá-la como está: extraia a gravação (treino, exercícios e séries) para um auxiliar compartilhado em `workouts.ts`, usado pelas duas, sem mudar o comportamento de `startWorkout` (os testes dela continuam passando).
- `timesKnown` precisa entrar em `readWorkout` (`workouts.ts`, que mapeia campo a campo) e no tipo `Workout` (`src/domain/workouts/types.ts`); ajuste os auxiliares de teste em `src/testing/` se montarem `Workout` à mão.
- Decisão: num treino encerrado, `completeSet` carimba a série com o `endedAt` do treino (regra da entrega 2). Isso vale também aqui; `setWorkoutTimes` não recarimba as séries. Escreva um teste que deixe isso explícito.
- Decisão: treino lançado em data passada nasce `incomplete` e, enquanto tiver série pendente, aparece no aviso e na lista de não concluídos como qualquer outro. É o comportamento desejado: ele some de lá ao ser marcado como concluído.
- Decisão (corrigida na revisão): um treino LANÇADO para um dia que já passou nunca tem "Continuar treino", com ou sem horário informado. O marcador é derivado, sem coluna nova: `createdAt` cai num dia local posterior ao `date` do treino (`isPastEntry` em `src/domain/workouts/pastEntry.ts`); `getWorkout` devolve `pastEntry`. `reopenWorkout` recusa com `ValidationError('Este treino foi lançado em outra data. Preencha as séries e marque como concluído.')`. Treino não concluído comum continua podendo ser retomado em outro dia.
- Um treino é "esquecido" só quando a última atividade foi num dia anterior e há pelo menos 3 horas (`closeStaleWorkout`, regra nova da entrega 2).

**Files:**

- Create: `src/db/repositories/pastWorkouts.ts`
- Modify: `src/db/repositories/workouts.ts` (`getWorkout` passa a devolver `timesKnown`), `src/domain/workouts/types.ts` (`Workout.timesKnown: boolean`)
- Test: `src/db/repositories/pastWorkouts.test.ts`

**Interfaces:**

- Consumes: `StartWorkoutInput`, `startWorkout` (entrega 2); `undoAbsence`.
- Produces:

```ts
export function createPastWorkout(db: Db, input: StartWorkoutInput & { date: string }, today: string): { id: string };
export function setWorkoutTimes(db: Db, id: string, times: { startedAt: number; endedAt: number }): void;
```

Regras:

- `createPastWorkout`: recusa data de hoje ou futura (`'Escolha um dia que já passou.'`) e lista de exercícios vazia. Cria o treino com a mesma cópia de `startWorkout`, mas já encerrado: `status 'incomplete'`, `date` = a data dada, `timesKnown` falso, `startedAt` e `endedAt` ao meio-dia local daquele dia (só para ordenar), relógio zerado, todas as séries pendentes. Se o dia tinha falta, ela é desfeita (`undoAbsence`). Um treino em andamento não impede o lançamento.
- `setWorkoutTimes`: só para treino encerrado. Recusa fim anterior ou igual ao início, início fora do dia do treino e intervalo maior que 24 horas (`'Horário inválido.'`). Grava `startedAt`, `endedAt`, `timesKnown` verdadeiro, e a duração passa a ser `endedAt − startedAt` (`elapsedMs` e `elapsedAtLastSetMs`). A hora de cada série não muda.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('creates an ended, incomplete workout on the past day with every set pending');
it('marks its times as unknown and keeps it out of the way of a workout in progress');
it('replaces the absence of that day'); // Review Focus 2
it('refuses today, a future day and an empty exercise list');
it('counts for the variation alternation and for the last time of its exercises once sets are done');
it('sets start and end by hand, making the duration their interval');
it('refuses an end before the start, a start on another day, and a workout in progress');
it('leaves the time of each set untouched');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/pastWorkouts.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db src/domain
git commit -m "feat: create workouts on past days and set workout times by hand"
```

### Task 7: Tela Hoje com a ficha programada e "Não fui"

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- O ícone `rest` ainda NÃO existe em `src/ui/Icon.tsx` e esta tarefa precisa dele (cartão de descanso): acrescente aqui `rest: BatteryCharging` (lucide), e não na tarefa 8.
- `RoutineSwitchSheet` recebe `options: StartOption[]` de `useReviewDraft` (`listStartOptions`): acrescente `src/features/workout/useReviewDraft.ts` aos arquivos modificados, para fornecer as próximas datas, e uma prop nova na folha (`nextDates`). `StartRow` tem props `{ option, onStart }`: acrescente `nextDate`.
- `app/workout/review.tsx` só recebe o parâmetro `routineId`; a variação vem de `nextVariationIndex`. Não há parâmetro de variação: o cartão planejado abre `/workout/review` com `routineId` e confia nessa regra (que a tarefa 4 mantém coerente com `buildPlan`).
- `WorkoutCard({ testID, title, detail, groups, notConcluded, onPress, children })` já existe em `src/features/today/`: o cartão planejado pode embrulhá-lo.
- `useToday.reload` faz `closeStaleWorkout` e depois `readToday`, dentro de um `try` com `reportError(..., { screen: 'Hoje', action: 'carregar treinos' })`; quando `closeStaleWorkout` devolve algo diferente de `'none'` ele chama `notifyWorkoutsChanged()`. Ponha `recordMissedDays` entre os dois. `TodayData` hoje é `{ active, incomplete, doneToday, options }`. `openWorkoutExercise` já usa `positionInProgress`.
- Gravações (registrar e desfazer falta) passam pelo gancho `useAttempt('Hoje')` de `src/features/workout/useAttempt.ts` (`ValidationError` vira toast, o resto vai para `reportError`). `Button` já tem a variante `danger`; o toast com ação é `toast.show({ message, action: { label, onPress } })`.
- O aviso de não concluído agora diz "de hoje", "de ontem", o dia da semana, ou a data com 7 dias ou mais (`IncompleteBanner`).

Telas de referência: `01-comecar-treino`, quadros 1 e 3; `14-planejamento-estados-complementares`, quadros 1 e 2.

**Files:**

- Modify: `src/features/today/TodayScreen.tsx`, `useToday.ts`, `StartRow.tsx`, `src/features/workout/RoutineSwitchSheet.tsx`
- Create: `src/features/today/PlannedCard.tsx`, `AbsenceCard.tsx`, `RestCard.tsx`
- Test: acréscimos em `TodayScreen.test.tsx`, `ReviewWorkoutScreen.test.tsx`

**Interfaces:**

- Consumes: `recordMissedDays`, `getPlannedToday`, `getNextPlannedDates`, `registerAbsence`, `undoAbsence`, `getCalendarDays`; `relativeDayLabel`; `listStartOptions`; `notifyWorkoutsChanged`.
- Produces: `TodayData` ganha `planned: PlannedEntry | null`, `absenceToday: AbsenceEntry | null` e `nextDates: Record<string, string>`.

Regras:

- `useToday`, depois de `closeStaleWorkout`, chama `recordMissedDays` e lê o planejado de hoje, a falta de hoje e os próximos dias.
- Com treino em andamento, a tela não muda em relação à entrega 2.
- Com ficha programada e nada feito hoje: seção "Programada para hoje" com o cartão do quadro 1 da tela 01 (título, `"4 exercícios"`, `"cerca de 44 min"`, grupos, "Começar treino", que abre `/workout/review` com a ficha); seção "Outras fichas" com as demais; e, no fim, o botão "Não fui hoje".
- Linha de ficha: além do relógio, o ícone de calendário com `relativeDayLabel` do próximo dia daquela ficha; sem dia conhecido, só o relógio.
- "Não fui hoje": `registerAbsence(hoje, ficha programada)`, toast `"Falta registrada"` com a ação "Desfazer" (`undoAbsence`), e a tela relê.
- Com falta hoje: sob o mesmo rótulo "Programada para hoje", no lugar do cartão, `AbsenceCard` (marca com contorno em cor de perigo, título, `"não fui hoje"`, botão "Desfazer"), e abaixo a seção "Fichas" com todas as fichas. Sem "Não fui hoje".
- Sem nada programado e sem falta: `RestCard` (`"Dia de descanso"` e `"próximo treino: Ficha B, amanhã"`, pela ficha de dia mais próximo; sem ficha com dia, só o título), e a seção "Fichas" com todas. Sem "Não fui hoje".
- "Feito hoje" continua como na entrega 2, acima das fichas; com treino feito hoje não há cartão de programada nem "Não fui hoje".
- Folha "Qual ficha você vai fazer?": a linha de cada ficha passa a dizer `"programada para hoje, variação A1"`, `"programada para terça, variação B1"` ou `"programada para quinta"` (sem variação quando só há uma); sem dia conhecido, só a variação.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('shows the routine planned for today in a card, and the others below with their next day');
it('starts the planned routine from "Começar treino"');
it('registers an absence from "Não fui hoje", says so, and shows the absence card');
it('undoes the absence from the toast and from the card');
it('shows a rest day with the next workout when nothing is planned');
it('hides "Não fui hoje" on a rest day, after a workout today and after an absence');
it('records the missed days before showing the plan'); // a planned day last week with no record
it('tells in the routine sheet when each routine is planned'); // ReviewWorkoutScreen
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/today src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: show the planned routine on Today and register absences"
```

### Task 8: Calendário: estrutura e visão de semana

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- `src/features/calendar/CalendarScreen.test.tsx` testa o texto da tela provisória e vai falhar: reescreva-o (entra nos arquivos de teste desta tarefa).
- O ícone `rest` já foi acrescentado na tarefa 7; aqui é só usar.
- Para reler quando algo muda, consuma `useReloadOnWorkoutsChanged(reload)` de `src/features/workout/useWorkout.ts` e siga o padrão de `useToday` (`useFocusEffect` + `reportError`).
- `formatMinutes(seconds)` recebe segundos; `durationMs` vem em milissegundos: divida por 1000, como a tela Hoje faz.

Telas de referência: `04-calendario`, quadro "Semana"; `14-planejamento-estados-complementares`, quadro 3.

**Files:**

- Create: `src/features/calendar/useCalendar.ts`, `CalendarHeader.tsx`, `DayMark.tsx`, `WeekView.tsx`
- Modify: `src/features/calendar/CalendarScreen.tsx` (deixa de ser a tela provisória), (o ícone `rest` → `BatteryCharging` entra em `src/ui/Icon.tsx` na tarefa 7, que é a primeira a usá-lo)
- Test: `CalendarScreen.test.tsx`, `WeekView.test.tsx`, `DayMark.test.tsx`

**Interfaces:**

- Consumes: `getCalendarDays`, `recordMissedDays`; `weekDays`, `mondayOf`, `addDays`, `formatWeekTitle`, `shortWeekday`; `formatMinutes`; `Segmented`.
- Produces:

```ts
// useCalendar.ts
export type CalendarView = 'day' | 'week' | 'month';
export function useCalendar(): {
  view: CalendarView;
  date: string; // the day the view is anchored on
  today: string;
  days: CalendarDay[]; // the days the current view shows
  setView(view: CalendarView): void;
  goTo(date: string, view?: CalendarView): void;
  previous(): void;
  next(): void;
};

// DayMark.tsx
export function DayMark(props: { entry: DayEntry; size: 'row' | 'cell' }): JSX.Element;

// WeekView.tsx
export function WeekView(props: { days: CalendarDay[]; today: string; onPressDay: (date: string) => void }): JSX.Element;
```

Regras:

- A aba abre na visão de semana, na semana de hoje. O seletor do topo tem "Dia", "Semana" e "Mês". A rota aceita os parâmetros `view` e `date`, para outras telas abrirem um dia direto.
- `previous` e `next` andam um dia, uma semana ou um mês, conforme a visão. `useCalendar` chama `recordMissedDays` antes de ler e relê no foco e a cada `notifyWorkoutsChanged`.
- Cabeçalho: setas e o título da visão (`formatWeekTitle` na semana).
- `DayMark`: a letra da ficha numa marca: cheia amarela para treino concluído; contorno amarelo para não concluído ou em andamento; contorno cinza para planejado; contorno em cor de perigo para falta.
- Semana: uma linha por dia, de segunda a domingo, com borda por fora e linhas entre os dias. À esquerda o número do dia e `shortWeekday`; hoje destacado. Conteúdo, pela primeira entrada do dia:
  - treino: o título, e embaixo o relógio com `formatMinutes` da duração (nada se `timesKnown` é falso); se não concluído, o aviso `"não concluído, 18 min"`;
  - falta: o título e `"não fui"` em cor de perigo;
  - planejado: o título e `"cerca de 44 min"`, com `"hoje"` antes quando for hoje;
  - sem entrada: o ícone de descanso (`rest`) e `"descanso"`.
- Dia com mais de um treino: uma linha de conteúdo por treino, dentro da mesma linha do dia.
- Tocar num dia chama `onPressDay`, que muda para a visão de dia naquela data.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('opens on the week of today, Monday to Sunday, with its title');
it('moves to the next and the previous week');
it('shows a done workout with its duration, an absence, an incomplete workout and a planned day');
it('shows rest on a day with nothing, and "hoje" on today');
it('shows both workouts of a day with two'); // Review Focus 5
it('opens the day view of the day that was pressed');
it('opens on the view and day given in the route');
it('draws each kind of mark with its own style'); // DayMark: by testID per state
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/calendar`. Expected: FAIL.

- [ ] **Step 3: Implementar** — nesta tarefa, as visões de dia e de mês mostram só o cabeçalho com o título e as setas; o conteúdo delas vem nas tarefas 9 e 10.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the calendar with the week view"
```

### Task 9: Calendário: visão de mês

Tela de referência: `04-calendario`, quadro "Mês".

**Files:**

- Create: `src/features/calendar/MonthView.tsx`
- Modify: `src/features/calendar/CalendarScreen.tsx`, `useCalendar.ts`
- Test: `MonthView.test.tsx`

**Interfaces:**

- Consumes: `monthGrid`, `formatMonthTitle`, `DayMark`, `CalendarDay`.
- Produces: `MonthView(props: { year: number; month: number; days: CalendarDay[]; today: string; onPressDay: (date: string) => void })`.

Regras:

- Na visão de mês, `useCalendar` lê todos os dias de `monthGrid` (semanas completas, com os dias dos meses vizinhos).
- Grade com borda por fora e linhas por dentro; cabeçalho `seg ter qua qui sex sáb dom`.
- Cada célula: o número do dia e, embaixo, a marca da primeira entrada; com mais de uma entrada, duas marcas lado a lado. Dias do mês vizinho apagados, com a marca também apagada. Hoje destacado.
- Legenda embaixo: "feito", "planejado", "não concluído", "não fui", cada uma com a sua marca.
- Tocar num dia abre a visão de dia naquela data, mesmo sendo de outro mês.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('shows full weeks, with the days of the neighbouring months');
it('shows the mark of each day with something, and none on rest days');
it('shows two marks on a day with two workouts');
it('shows the legend with the four kinds of mark');
it('moves to the next and the previous month, with the title "dezembro de 2026"');
it('opens the day view of the day that was pressed, even from another month');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/calendar`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the month view to the calendar"
```

### Task 10: Calendário: visão de dia

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- `WorkoutExerciseBlock` tem props `{ exercise: WorkoutExercise, highlighted: boolean (obrigatória), currentSetId?, undoableSkip?, onPress }` e precisa do treino inteiro de `getWorkout`: passe `highlighted={false}` e `undoableSkip={false}`. Ele já desenha os halteres e a tabela simples ("carga" | "reps", valores embaixo).
- Um dia futuro planejado não tem `WorkoutExercise`: use `MiniPlates({ kinds: SetKind[] })` com `describeSets(sets: SetDraft[])` (`src/domain/routines/validate.ts`). `getRoutineDraft` devolve `{ draft, version, used }`.
- Para "Continuar treino" reutilize `openWorkoutExercise(router, workout)` exportada de `src/features/today/useToday.ts`. As linhas Dia / Horário / Duração já existem em `WorkoutDetailScreen` como o componente local `Fact`: extraia-o para um arquivo próprio e use nos dois lugares, em vez de copiar.

Telas de referência: `04-calendario`, quadro "Dia"; `14-planejamento-estados-complementares`, quadros 4, 5 e 6.

**Files:**

- Create: `src/features/calendar/DayView.tsx`
- Modify: `src/features/calendar/CalendarScreen.tsx`
- Test: `DayView.test.tsx`

**Interfaces:**

- Consumes: `CalendarDay`; `getWorkout`, `getRoutineDraft`; `WorkoutExerciseBlock`, `MiniPlates`; `undoAbsence`, `registerAbsence`; `formatDayTitle`, `formatTime`, `formatMinutes`; `PlannedCard` (tarefa 7).
- Produces: `DayView(props: { day: CalendarDay; today: string })`.

Regras, pelo que o dia tem:

- **Treino** (um bloco por treino): título; a linha `"18:20 a 19:02, 42 min de 44 previstos"` (ou `"horário não informado"` quando `timesKnown` é falso); a marca `"concluído"` (cheia, amarela, com o ícone de certo) ou `"não concluído"` (contorno amarelo, com o ícone de aviso); e os exercícios em `WorkoutExerciseBlock`. Tocar no título abre `/workout/<id>` (a tela do treino encerrado); tocar num exercício abre a correção dele. Treino em andamento: o título e o botão "Continuar treino".
- **Planejado em dia futuro:** título, a marca `"planejado"`, `"cerca de 46 min"`, os grupos, e os exercícios da variação com tag, `MiniPlates` e `describeSets`. Nenhum botão.
- **Planejado hoje:** o mesmo cartão "Programada para hoje" da tela Hoje, com "Começar treino".
- **Falta:** título, a marca `"não fui"`, o texto `"A ficha passou para o dia seguinte."`, e o botão "Desfazer falta".
- **Sem entrada, dia passado:** o ícone de descanso, `"descanso"` e `"Nada foi registrado neste dia."`. Sem entrada, hoje ou futuro: o ícone de descanso e `"descanso"`.
- O botão "Lançar treino neste dia" dos quadros 5 e 6 entra na tarefa 11, junto com a tela que ele abre.
- "Desfazer falta": `undoAbsence`, toast `"Falta desfeita"`, e a tela relê.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('shows a past workout with times, duration against the estimate, status and exercises');
it('says the times were not informed for a workout created on a past day');
it('opens the workout from its title and an exercise for correction');
it('shows a planned future day with the estimate and the exercises, and no button');
it('shows the start card when the planned day is today');
it('shows an absence with "Desfazer falta", and undoes it');
it('shows rest on a day with nothing, with the extra line only on a past day');
it('shows both workouts of a day with two');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/calendar`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the day view to the calendar"
```

### Task 11: Lançar treino em data passada e ajustar o horário

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- Relógio: o projeto usa a forma imperativa `DateTimePickerAndroid.open({ mode: 'time', is24Hour: true, value, onChange })` (veja `src/features/routines/StartDateField.tsx`); o `jest.setup.ts` só simula `DateTimePickerAndroid` (`open`, `dismiss`). Não use o componente `DateTimePicker`.
- `ReviewWorkoutScreen` lê só `routineId` e protege o início com a referência `starting`; o modo de lançamento acrescenta o parâmetro `date` e pode reaproveitar esse padrão.
- `Fact` (extraído na tarefa 10) não tem `onPress`: acrescente para o "Horário" ser tocável. A linha "Duração" hoje só aparece em treino `completed`: num treino lançado e ainda não concluído mostre "não informado" no horário e nenhuma duração.
- Esconda "Continuar treino" quando `workout.pastEntry` é verdadeiro (treino lançado para um dia que já passou; decisão registrada na tarefa 6), com teste, antes e depois de o horário ser informado. As demais saídas (marcar como concluído, excluir) continuam.
- A tela de registrar série, aberta para um treino encerrado, já funciona como correção e não mostra pausa, trocar nem pular.

Tela de referência: `14-planejamento-estados-complementares`, quadros 7 e 8.

**Files:**

- Create: `src/features/workout/WorkoutTimesSheet.tsx`
- Modify: `src/features/workout/ReviewWorkoutScreen.tsx`, `WorkoutDetailScreen.tsx`, `src/features/calendar/DayView.tsx`
- Test: acréscimos em `ReviewWorkoutScreen.test.tsx`, `WorkoutDetailScreen.test.tsx` e `DayView.test.tsx`; `WorkoutTimesSheet.test.tsx`

**Interfaces:**

- Consumes: `createPastWorkout`, `setWorkoutTimes`; `formatDayTitle`, `formatTime`; `DateTimePicker` em modo `time`.
- Produces: `WorkoutTimesSheet(props: { visible: boolean; date: string; startedAt: number | null; endedAt: number | null; onSave: (times: { startedAt: number; endedAt: number }) => void; onClose: () => void })`.

Regras:

- Na visão de dia do calendário, um dia passado com falta ou sem nenhuma entrada ganha o botão "Lançar treino neste dia", que abre `/workout/review` com os parâmetros `date` e `routineId` (a ficha que faltou, ou a primeira ficha ativa). Hoje e dias futuros não têm o botão; sem nenhuma ficha ativa, ele não aparece.
- `ReviewWorkoutScreen` com o parâmetro `date` entra no modo de lançamento: título "Lançar treino", a linha da data (`formatDayTitle`), abas de variação sem "a da vez" e "próxima" (abre na variação da vez), a linha de fatos só com o número de exercícios (sem estimativa de duração), a frase `"O treino é criado sem horário. Depois você preenche as séries e, se quiser, o início e o fim."`, e o botão "Lançar treino". O resto é igual.
- "Lançar treino": `createPastWorkout`, `notifyWorkoutsChanged`, e esta tela é substituída por `/workout/<id>` (a tela do treino não concluído, de onde se preenchem as séries). Toque duplo cria um treino só.
- `WorkoutDetailScreen`: o dado "Horário" mostra `"não informado"` quando `timesKnown` é falso e passa a ser tocável, com um lápis; o toque abre `WorkoutTimesSheet`.
- A folha: título "Horário do treino"; as linhas "Início" e "Fim", cada uma abrindo o relógio do sistema; o texto `"A duração passa a ser o intervalo entre início e fim."`; "Cancelar" e "Salvar". "Salvar" fica desligado enquanto faltar um dos dois ou o fim não for depois do início. Os horários escolhidos são sempre no dia do treino.
- "Salvar": `setWorkoutTimes`, toast `"Horário salvo"`, a tela relê.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('offers "Lançar treino neste dia" on a past day with an absence or with nothing, never on today or later'); // DayView
it('enters launch mode with a date: title, date line, no estimate, note and "Lançar treino"');
it('creates the workout on that day and opens it, once even with two presses');
it('shows "não informado" for a workout without times and opens the sheet from "Horário"');
it('keeps "Salvar" off until there is a start and a later end');
it('saves the times and shows the new time range and duration');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: launch workouts on past days and edit workout times"
```

### Task 12: Versão 0.3.0 no celular (feita pelo orquestrador)

**Conferência contra o código da entrega 2 (01/12/2026). Onde este bloco e o resto da tarefa divergirem, vale este bloco:**

- `app.json` está em `0.2.0` com `android.versionCode` 2: esta entrega passa a `0.3.0` e 3. Os testes já leem a versão de `app.json`.
- Pendência herdada da entrega 2, para tratar nesta entrega quando a área for tocada: `src/features/workout/writeCooldown.ts` lê `Date.now`; trocar por uma fonte que não ande para trás (`performance.now`), porque um ajuste do relógio do aparelho para trás faria "Concluir série" ser ignorado até o relógio alcançar.

**Files:**

- Modify: `app.json` (`version` `0.3.0`, `android.versionCode` `3`), `package.json`, `README.md`

- [ ] **Step 1: Subir a versão e rodar todas as verificações**

- [ ] **Step 2: Provar a atualização no emulador**

Instalar a `v0.2.0` num emulador limpo, criar fichas das duas regras e fazer dois treinos; instalar esta versão com `adb install -r`. Expected: os dados continuam; nenhuma falta aparece em dias anteriores a hoje; a tela Hoje mostra a ficha programada. Depois, com a data do emulador adiantada dois dias, reabrir: os dias pulados viram falta e o plano anda. Conferir as três visões, "Não fui", desfazer, lançar treino em data passada e ajustar horário.

- [ ] **Step 3: Compilar e instalar no S23** — `bash scripts/build-apk.sh` e `bash scripts/install-apk.sh <ip:porta>`, com a mesma assinatura. Nunca desinstalar.

- [ ] **Step 4: Conferência no aparelho, com o usuário**

- os treinos e as fichas da versão anterior continuam lá;
- a tela Hoje mostra a ficha programada, as outras com o dia de cada uma, e "Não fui hoje";
- "Não fui" passa a ficha para amanhã e desloca as outras; "Desfazer" volta atrás;
- fazer outra ficha no lugar da programada deixa a programada para amanhã;
- o calendário mostra semana, mês e dia, com feito, falta, não concluído e planejado;
- a semana aparece inteira mesmo atravessando dois meses;
- um dia passado com treino mostra as séries; um dia futuro mostra a ficha planejada;
- lançar um treino num dia passado e preencher as séries funciona, e o plano se recalcula;
- ajustar o horário de um treino muda a duração.

- [ ] **Step 5: Documentar e publicar (perguntar antes)** — README com a entrega 3 feita em `v0.3.0`; perguntar antes de enviar, etiquetar e juntar na `main`.

---

## Pendências herdadas da entrega 2

Achados menores das revisões da entrega 2 que ficaram abertos. A revisão final os classificou como "pode ficar"; tratar quando a área for tocada. Estão em inglês, como foram registrados. Já resolvidos na rodada de correções e não repetidos aqui: marcas da fileira de séries, aviso "de hoje", toque duplo em "Reativar", lista de não concluídos, retomada em exercício pulado.

- Task 1: minor (deferred): migrate.test.ts "no-op second time" compares the row count with the number of folders in drizzle/ → assert the count is unchanged between the first and second run instead (drops readdirSync).
- Task 2: minors (deferred to the final wave): (a) no test for the pauseTiming guard (pause twice / pause after finish); (b) resumeTiming on a running clock drops the open segment — guard it like pause (no-op when pausedAt === null); (c) dates.ts formatLongDate month lookup has no fallback while weekdayName has `?? ''`.
- Task 3: minors (deferred to the final wave): (a) buildSlots does not throw on a stale 'set' id while selectionKind/selectKind do → make consistent; (b) duplicate not-found check in selectionKind; (c) selectKind copies a raw tentative index without the clamp buildSlots applies; (d) no tests for the throw, the clamp, or a non-skipped exercise with zero sets in isWorkoutComplete; (e) setOrdinal out of range returns 0.
- Task 4: minors (deferred to the final wave): (a) prefill.test.ts "decides load and reps separately" does not exercise the null-field fall-through of a done equivalent set → use ordinal 1 with past('work', 60, null) and equal plans; (b) prefill.ts ~460 `previousToday && (...)` readability.
- Task 5: minors (deferred to the final wave): (a) startWorkout's "already in progress" check loads the whole tree → select id limit 1; (b) variationIndex not validated against the variation count; (c) nextVariationIndex ties on identical startedAt; (d) half-way-failure test uses bare .toThrow(); (e) listRoutines runs one count query per routine.
- Task 6: minors (deferred to the final wave): (a) garbled doc comment on correctSet (~workouts.ts:664); (b) replaceWorkoutExercise with the same exercise id should be a no-op (else "trocado de X" for X and planned values wiped); (c) test "leaves nothing half written when a step fails" does not exercise a mid-transaction failure → rename or use addWorkoutExercises([valid, 'nonexistent']); (d) setCurrentPosition does not validate position; (e) uncompleteSet/correctSet use Date.now() for updatedAt.
- Task 7: minors (deferred to the final wave): (a) exercises.test.ts "untouched" workout is discarded and tests nothing → drop it or complete another exercise's set in it; (b) listStartOptions: getRoutineDraft runs isRoutineUsed per routine; (c) unbounded inArray in toListItems; (d) reopenWorkout wrong status throws a plain Error (generic toast) → ValidationError if a stale list can reach it.
- Task 8: minors (deferred to the final wave; (a) is the one that matters): (a) PlateBar edge-mark counts are cached from the last scroll event and not recomputed when items change → keep the offset in state and derive hiddenCounts during render; (b) Column accessibilityLabel does not read the load/reps values ("trab. 1, feita, 62,5 kg, 9 reps"); (c) PlateBar scroll test never checks scrollTo; (d) numberPadInput: document that the caller clears `fresh` after backspace; (e) PlateBar.tsx 380 lines — split the table; no test for done+current.
- Task 9: minors (deferred to the final wave): (a) useToday first read skips closeStaleWorkout → stale workout shows "Em andamento" for one frame: run closeStaleWorkout in the lazy initializer or render nothing until the first reload; (b) IncompleteWorkoutsScreen suppresses exhaustive-deps → use the router ref pattern; (c) no variation badge in the incomplete list (mockup 13 fr.4) — note: IncompleteWorkoutsScreen is removed in delivery 4, low value; (d) duplicated title style in StartRow and IncompleteWorkoutsScreen; (e) redundant resetLaunchResumeForTests + misleading comment in TodayScreen.test; (f) mock restores at the end of test bodies → afterEach; (g) banner "de segunda" for a workout of today → "de hoje".
- Task 10: minors (deferred to the final wave): (a) no test for swap A→B→A giving originalExerciseId null; (b) ReviewExercise.originalExerciseId "null or equal to current means none" is a trap — doc comment exists; (c) "Conferir o treino" literal duplicated instead of the SCREEN constant; (d) RoutineSwitchSheet repeats OptionSheet's modal chrome → shared BottomSheet shell later; (e) notifyWorkoutsChanged inside the try after startWorkout succeeded → move it out so the guard cannot reset.
- Task 11: minors (deferred to the final wave): (a) done+current set's "hoje" header not tinted (PlateBar tints on 'now' only) → tint on `current`; (b) Segmented.test hand-written #5B9BF0 → colors.warmup; (c) getSettings(db) in useMemo unguarded; (d) no test for the reportError path of the log screen; (e) pad state not scoped to workoutId:position; (f) local type named View → ScreenState.
- Task 12: minors (deferred to the final wave): (a) mockup 02 fr.1: "Anterior/Próximo" sit right under the card and "Próximo" is slightly highlighted — code stacks all four buttons in one footer with equal style; (b) OutlinedAction now always sets accessibilityState.disabled; (c) setCurrentPosition also written for finished workouts.
- Task 13: minors (deferred to the final wave): (a) test name "shows dashes under pending ones" contradicts its assertions → rename; (b) useNow ticks every 20 s and is not refreshed on resume → clamp with Math.max(now, segmentStartedAt) or re-read on pausedAt change; (c) formatMinutes(...).replace(/ min$/, '') is fragile → numeric helper; (d) eslint-disable exhaustive-deps in WorkoutScreen → router ref.
- Task 12: out-of-scope observation (final wave): ReviewWorkoutScreen.tsx ~101-105 has the same ValidationError/reportError pattern inline (not a drop-in for useAttempt).
- Task 14: minors (deferred to the final wave): (a) estimatedMinutes via formatMinutes(...).replace(/ min$/, '') in WorkoutDetailScreen too → one numeric helper for both screens; (b) undoableSkip boolean vs optional onPress; (c) two components named Fact; (d) `leaving` stays true after "Continuar treino" if the reload failed.
- Task 15: minors (deferred to the final wave): (a) ArchivedRoutineScreen "Reativar" has no re-entry guard (double tap → back twice, two toasts); (b) no test pressing the groups/date block of the archived row; (c) "Feito em N treinos" count not bold as in mockup 07 fr.3; (d) StrictMode double effect on a missing routine.
- Parked — writeCooldown reads Date.now: a device clock stepped backwards would ignore writes/skips until it catches up — Ruling: real but rare (needs a backward clock step larger than 500 ms during a workout) and there is no second fix wave; carry it into delivery 3's inherited-pending list to switch to a monotonic source (performance.now) — cost if wrong: after a backward clock sync, "Concluir série" does nothing for as long as the step.
- EMULATOR FIXES RE-REVIEW (sonnet): E1-E6 all ADDRESSED, no new Critical/Important. Minors parked for delivery 3: (a) hiddenCounts right-hand count can be off by one mid-drag (corrects at the snap); (b) router.dismissAll() runs before notifyWorkoutsChanged() and outside `attempt` — if it threw, readers would not be notified; (c) tapping the SAME field again with the pad open resets its text to the stored value (typed text lost; old behaviour, outside the E2 decision).

Perguntas e observações para o usuário, ainda abertas:

- Uma variação nova nasce como cópia da atual (está na spec como "duplicar"); o usuário pode preferir começar vazia.
- Ficha que não se chama "Ficha X" gera o título "Ficha Teste, variação Ficha Teste 1", cortado na tela Hoje. O nome próprio das variações (desenho em `docs/superpowers/specs/2026-12-01-nome-da-variacao-design.md`) resolve parte disso.
- Rever a frase de origem da carga no cartão da série (pedido do usuário para revisitar).
