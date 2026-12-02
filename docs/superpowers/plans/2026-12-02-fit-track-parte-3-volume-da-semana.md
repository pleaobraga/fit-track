# fit-track, parte 3 dos ajustes depois da 1.0.0 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Nenhuma migração.** O volume da semana só lê o que já está gravado: uma consulta nova em `analysisQueries.ts` (as séries de trabalho feitas dos treinos encerrados entre duas datas, com o grupo muscular), funções puras no domínio e uma seção nova na aba Análises. A semana escolhida vive no estado da tela. `git status --short -- drizzle src/db/schema.ts` sai vazio antes de cada commit.

**Goal:** Construir a parte 3 dos ajustes pedidos depois da 1.0.0 (seção 4 do desenho, "Análises: o volume da semana"): a quarta escolha "Semana" no seletor da aba Análises, com o trabalho da semana (segunda a domingo) por grupo muscular, as séries de trabalho e as diferenças para a semana anterior. Esta parte não libera versão: o orquestrador decide com qual versão ela sai.

**Architecture:** As mesmas três camadas. A aritmética da semana fica em `src/domain/analysis/week.ts` (`formatWeekRange`, `spokenWeekRange`, `weekCaption`, `shiftWeek`, `weekEnd`, `hasNextWeek`, `nextWeekChoice`), sobre `mondayOf` e `addDays` de `src/domain/planning/calendar.ts`. A conta da semana fica em `weekVolume` (`src/domain/analysis/weekVolume.ts`), que recebe as séries das duas semanas e devolve o total, os treinos, as séries, uma linha por grupo e os grupos só com tempo, com as diferenças pelo `workDiff` da visão em números (agora exportado); o trabalho passa só por `setsWork`. A leitura é `listWorkSetsBetween` (`analysisQueries.ts`), chamada duas vezes por `useWeekVolume` (a semana mostrada e a anterior). A tela é `WeekSection`, que reaproveita `WorkBarRow` (com um rodapé novo, opcional) e o cartão do alto da análise do treino, extraído para `FactTile`. O `Segmented` ganha `dense`, para quatro escolhas caberem numa tela de 360 dp.

**Tech Stack:** O da 1.0.0: Expo SDK 58, React Native 0.88, Expo Router, TypeScript estrito (`noUncheckedIndexedAccess`), pnpm, expo-sqlite, Drizzle ORM `1.0.0-rc.6`, Jest com better-sqlite3 e `@testing-library/react-native` 14, ícones `lucide-react-native` 1.84. Nenhuma dependência nova.

**Spec:** [docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md](../specs/2026-12-02-ajustes-depois-da-1.0-design.md), seção 4 ("decidido" foi dito pelo usuário; "proposta" é construída como está escrita). Tela: `telas/37-volume-da-semana`, opção A (quadro 1, `.v37-week`, `.v37-facts`, `.v37-g`, `.v37-note`). Onde a tela discorda do texto, vale o texto. Captura da aba Análises e da análise de um treino como estão hoje (a aparência a seguir: a lista por grupo com a barra): `.superpowers/tools/out/pontos-analise-do-treino.png`.

As outras seções do desenho são das partes 1, 2, 4 e 5. Duas consequências delas para esta parte, decididas pelo orquestrador:

- **O dobro nos exercícios "cada lado"** (seção 3) é da parte 2, que ainda não existe e pode ser construída antes ou depois desta. Esta parte calcula o trabalho da semana só por `setsWork` (`src/domain/analysis/work.ts`), a mesma função das outras análises, sem segunda fórmula. O tipo das séries da semana, `WeekWorkSet`, estende `WorkCandidate`: quando a parte 2 acrescentar a `WorkCandidate` o modo como a carga foi anotada, o TypeScript obriga `listWorkSetsBetween` a ler a coluna nova (como obriga `workOfWorkouts`), e `weekVolume` não muda. Se a parte 2 já estiver no ramo quando a tarefa 3 for feita, a consulta seleciona todas as colunas que `WorkCandidate` pedir no HEAD.
- **"O trabalho da semana soma todos os treinos, de qualquer local"** não pede nada aqui: os locais são da parte 4, e a consulta não filtra por local.

## Global Constraints

- Plataforma: só Android (Samsung Galaxy S23 e Redmi Note 15 Pro 5G). Tudo local: nenhuma chamada de rede.
- **Os celulares têm dados reais e este plano não mexe no banco.** Nenhum arquivo novo ou alterado em `drizzle/`, nenhuma mudança em `src/db/schema.ts`, nenhuma migração. `git status --short -- drizzle src/db/schema.ts` sai vazio antes de cada commit (a parte 2 pode já ter mexido no banco: o que conta é esta tarefa não mexer). O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando. Os treinos, fichas e configurações gravados pela 0.4.0 e pela 1.0.0 abrem como estavam: treinos encerrados de outros dias, séries por tempo com e sem carga, exercícios com séries a mais, "Descanso padrão" fora da lista.
- Repositório público: nenhum dado pessoal, chave ou dado real de treino no git. `.superpowers/`, `android/` e `dist/` ficam fora.
- Interface em português do Brasil, com vírgula decimal; código inteiro em inglês (identificadores, comentários, nomes de testes, mensagens de commit).
- Tema escuro único; nenhuma cor escrita à mão fora de `src/theme/tokens.ts`. Os nomes `Plate`, `PlateBar` e `MiniPlates` ficam, embora desenhem halteres deitados.
- Ícones só por `src/ui/Icon.tsx`. Fontes Barlow e Barlow Condensed.
- Todo erro passa por `reportError`; nenhum `catch` vazio. Toasts: sucesso `toast.show`, aviso `toast.warn` (azul), erro por `reportError`. Toda gravação disparada por uma tela passa por `useAttempt(SCREEN)` de `src/errors/useAttempt.ts`. Leitura que falha passa por `reportError` com a tela e a ação.
- **Só série de trabalho conta**: a regra de exercício feito existe numa só função, `isExerciseDone` (`src/domain/workouts/progress.ts`), e não muda; nenhuma tela decide isso por conta própria. No volume da semana, aquecimento não entra no trabalho, nas séries nem na contagem de treinos.
- **O trabalho tem uma fórmula só**: `setsWork` (`src/domain/analysis/work.ts`). Séries por tempo ficam fora do trabalho e entram como contagem e tempo; a frase de sempre é `TIMED_SETS_NOTE`.
- TypeScript estrito, sem `any`. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit: o gancho `.husky/pre-commit` roda os quatro; nunca `--no-verify`.
- Escreva o teste primeiro e veja falhar antes de implementar.
- Outros agentes trabalham nesta mesma cópia: **commit só pelos caminhos da tarefa** (`git add <arquivo> <arquivo> ...`), nunca `git add -A`, `git add .` ou uma pasta inteira; nada de `git stash`, `git reset` ou troca de ramo. A parte 1 continua sendo construída em outra cópia de trabalho, só em `src/features/workout/`: **nenhuma tarefa deste plano muda arquivo em `src/features/workout/`** (importar `useReloadOnWorkoutsChanged` e `notifyWorkoutsChanged` de `../workout/useWorkout` é permitido).
- Telas em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha, sem testes; testes ao lado do arquivo testado; repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()`.
- Datas em testes por componentes locais (`new Date(2026, 10, 26, 18, 20)`), nunca por texto ISO em UTC. Um treino por dia: testes que fazem vários treinos usam dias diferentes. O relógio dos testes de tela e de gancho é fixado com `jest.useFakeTimers({ now, doNotFake: [...] })`, com a lista de `doNotFake` de `src/features/analysis/useEvolution.test.tsx`.
- Os trechos de teste são esboços: cada teste listado precisa de asserções reais que correspondam ao nome (`await render(...)` / `await renderWithProviders(...)` / `await renderHook(...)` no `@testing-library/react-native` 14). Com `noUncheckedIndexedAccess`, `groups[1]` é `GroupWork | undefined` e precisa de `?.` ou de uma checagem.
- Fixtures: `seededDb()`, `saveTestRoutine(db, overrides)` (por padrão "Ficha A", descanso 60 s, duas variações, A1 e A2), `exerciseDraft(db, name, sets?)` (por padrão `[warmupSet, workSet, workSet]`), `workSet`, `exerciseId` de `src/testing/routineFixtures.ts`; `startTestWorkout` e `launchTestPastWorkout` de `src/testing/workoutFixtures.ts`; `finishTestWorkout` de `src/testing/analysisFixtures.ts`; `completeSet`, `getWorkout` de `src/db/repositories/workouts.ts`; `saveExercise`, `archiveExercise` de `src/db/repositories/exercises.ts`; `setScreenFocused`, `resetScreenFocus` de `src/testing/screenFocus.ts`; `listErrors` de `src/errors/errorLog.ts`; em `analysisQueries.test.ts`, os ajudantes locais `at(day)`, `work(loadGrams, reps)`, `launchPast(db, routineId, date)` e `statementsOf(db, call)`.
- Nenhuma dependência nova.
- **Leia cada arquivo no HEAD antes de mudar** e não confie nos números de linha.

## Review Focus

1. **As bordas da semana.** Um treino de domingo 6/12 é da semana de 30/11; um de segunda 7/12, da seguinte; um treino lançado depois para um dia passado entra pela data dele; o treino em andamento não entra até ser encerrado; um treino que começou no domingo às 23h59, com uma série feita depois da meia-noite, conta no domingo (a data do treino é a do começo). Testes nas tarefas 1 e 3.
2. **A aba aberta na virada de domingo para segunda.** Com "esta semana" na tela (nenhuma semana escolhida), voltar à aba depois da meia-noite mostra a semana nova; uma semana escolhida pelas setas continua a mesma, agora com a seta da direita. Testes na tarefa 5 (`useWeekVolume.test.tsx`).
3. **A semana anterior vazia, e grupos que aparecem ou somem.** Sem treino na semana anterior, nenhuma seta inventada ("▲ 39.260 kg") e a frase "nenhum treino na semana anterior"; um grupo que só existe nesta semana ganha a seta com o valor inteiro; um que só existiu na anterior não ganha linha. Testes nas tarefas 2 e 5.
4. **Grupos sem trabalho.** Um grupo só com séries de peso do corpo (carga 0) aparece com "0 kg" e sem barra, nunca com barra `NaN`; um grupo só com séries por tempo vai para a frase do fim; um grupo com repetições e tempo fica na lista, contando as séries por tempo. Testes nas tarefas 2 e 5.
5. **Quatro escolhas numa tela de 360 dp, e com a fonte do sistema maior.** "Exercícios" não pode quebrar no meio da palavra nem empurrar as outras. O seletor das Análises usa `dense` (2 dp de cada lado do texto, uma linha só). Testes de estilo nas tarefas 4 e 6; a conferência à mão fica na lista do fim.

---

## File Structure

```text
src/domain/analysis/week.ts                   a semana, de segunda a domingo: rótulo, legenda, vizinhas (novo, puro)
src/domain/analysis/comparison.ts             workDiff passa a ser exportado
src/domain/analysis/weekVolume.ts             o trabalho da semana por grupo e as diferenças (novo, puro)
src/db/repositories/analysisQueries.ts        + listWorkSetsBetween
src/features/analysis/FactTile.tsx            o cartão do alto da análise do treino, extraído; + diff (novo)
src/features/analysis/WorkoutAnalysisScreen.tsx  usa FactTile no lugar do Tile local
src/features/analysis/WorkBarRow.tsx          + footer: a segunda linha ("15 séries" e a seta)
src/ui/Segmented.tsx                          + dense: 2 dp de cada lado e o texto numa linha
src/features/analysis/useWeekVolume.ts        lê a semana e a anterior; foco e mudança de treino (novo)
src/features/analysis/WeekSection.tsx         a seção "Semana" (novo)
src/features/analysis/AnalysisScreen.tsx      a quarta escolha, o seletor denso e a semana guardada
docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md  o que o plano decidiu
```

Ordem. As tarefas rodam na ordem numérica, cada uma partindo do commit da anterior. As tarefas 1, 2 e 4 não tocam os mesmos arquivos e podem rodar em paralelo, em cópias de trabalho fora da pasta do repositório; a 3 consome o tipo da 2; a 5 consome 1, 2, 3 e 4; a 6 consome a 4 e a 5; a 7 vem por último. Não há tarefa de versão.

---

### Task 1: A semana, de segunda a domingo

Desenho, seção 4, segundo item; tela 37, `.v37-week`. Só funções puras. Elas ficam em `src/domain/analysis/week.ts`, e não em `src/domain/dates.ts`, porque `mondayOf`, `addDays` e `MONTH_ABBREVIATIONS` moram em `src/domain/planning/calendar.ts`, que importa `dates.ts`: pôr a semana em `dates.ts` criaria um ciclo ou uma segunda `mondayOf`.

**Files:**

- Create: `src/domain/analysis/week.ts`
- Test: `src/domain/analysis/week.test.ts`

**Interfaces:**

- Consumes: `mondayOf(iso)`, `addDays(iso, days)`, `MONTH_ABBREVIATIONS` (`'nov.'`, `'dez.'`…) de `src/domain/planning/calendar.ts`; `parseIsoDate`, `MONTH_NAMES` de `src/domain/dates.ts`.
- Produces (toda semana é dada pela sua segunda-feira, `yyyy-mm-dd`):

```ts
// week.ts
/** The Monday `weeks` weeks after `monday` (before, when negative). */
export function shiftWeek(monday: string, weeks: number): string;
/** The Sunday that ends the week of `monday`. */
export function weekEnd(monday: string): string;
/** "30 nov a 6 dez"; "7 a 13 dez" when the week fits in one month. */
export function formatWeekRange(monday: string): string;
/** "30 de novembro a 6 de dezembro"; "7 a 13 de dezembro": the range for a screen reader. */
export function spokenWeekRange(monday: string): string;
/**
 * The line under the range: "esta semana", "semana passada", or, for an older week, the year it
 * belongs to (the year of its Thursday, which holds most of its days).
 */
export function weekCaption(monday: string, today: string): string;
/** Whether a later week can be shown: false for the week of `today` (and any later one). */
export function hasNextWeek(monday: string, today: string): boolean;
/** Where the right arrow leads: the next Monday, or null when that is the week of `today` (null follows today). */
export function nextWeekChoice(monday: string, today: string): string | null;
```

Regras:

- Os meses abreviados são os de `MONTH_ABBREVIATIONS` sem o ponto ("nov", "dez", "mai"), sem uma segunda lista. O rótulo não leva ano; o ano aparece na legenda das semanas mais antigas que a passada.
- "esta semana" é `monday === mondayOf(today)`; "semana passada" é `monday === shiftWeek(mondayOf(today), -1)`; o resto, o ano de `addDays(monday, 3)`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// week.test.ts
expect(shiftWeek('2026-11-30', -1)).toBe('2026-11-23');
expect(shiftWeek('2025-12-29', 1)).toBe('2026-01-05'); // across a year end
expect(shiftWeek('2026-01-05', -1)).toBe('2025-12-29');
expect(weekEnd('2026-11-30')).toBe('2026-12-06');
expect(weekEnd('2026-02-23')).toBe('2026-03-01'); // 2026 is not a leap year
expect(weekEnd('2025-12-29')).toBe('2026-01-04');

expect(formatWeekRange('2026-11-30')).toBe('30 nov a 6 dez');
expect(formatWeekRange('2026-12-07')).toBe('7 a 13 dez');
expect(formatWeekRange('2026-04-27')).toBe('27 abr a 3 mai'); // the dot of 'mai.' goes too
expect(formatWeekRange('2025-12-29')).toBe('29 dez a 4 jan');
expect(spokenWeekRange('2026-11-30')).toBe('30 de novembro a 6 de dezembro');
expect(spokenWeekRange('2026-12-07')).toBe('7 a 13 de dezembro');

expect(weekCaption('2026-11-30', '2026-12-02')).toBe('esta semana');
expect(weekCaption('2026-11-30', '2026-12-06')).toBe('esta semana'); // Sunday is still this week
expect(weekCaption('2026-11-30', '2026-12-07')).toBe('semana passada'); // Monday starts a new one
expect(weekCaption('2026-11-16', '2026-12-02')).toBe('2026');
expect(weekCaption('2025-12-22', '2026-01-02')).toBe('semana passada'); // across a year end
expect(weekCaption('2025-12-29', '2026-03-10')).toBe('2026'); // Thursday 1/1/2026
expect(weekCaption('2026-12-28', '2027-02-10')).toBe('2026'); // Thursday 31/12/2026

expect(hasNextWeek('2026-11-30', '2026-12-06')).toBe(false);
expect(hasNextWeek('2026-11-30', '2026-12-07')).toBe(true);
expect(hasNextWeek('2026-11-23', '2026-12-02')).toBe(true);
expect(nextWeekChoice('2026-11-23', '2026-12-02')).toBeNull(); // back to this week
expect(nextWeekChoice('2026-11-16', '2026-12-02')).toBe('2026-11-23');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/week.test.ts`. Expected: FAIL (o módulo não existe).

- [ ] **Step 3: Implementar as sete funções em `week.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis/week.ts src/domain/analysis/week.test.ts
git commit -m "feat: add the Monday to Sunday week of the analyses"
```

### Task 2: O trabalho da semana por grupo muscular

Desenho, seção 4, itens 3 a 6, 8 e 9; tela 37, quadro 1 (os números do teste são os da tela). Só funções puras.

**Files:**

- Create: `src/domain/analysis/weekVolume.ts`
- Modify: `src/domain/analysis/comparison.ts` (só o `export` de `workDiff`)
- Test: `src/domain/analysis/weekVolume.test.ts`

**Interfaces:**

- Consumes: `setsWork`, `roundedKilograms`, `WorkCandidate` de `work.ts`; `Diff`, `workDiff` de `comparison.ts`; `normalizeText` de `src/domain/text.ts`.
- Produces:

```ts
// comparison.ts — unchanged body, now exported
export function workDiff(deltaWork: number): Diff;

// weekVolume.ts
/** A done work set of a week, as `listWorkSetsBetween` reads it. */
export type WeekWorkSet = WorkCandidate & {
  workoutId: string;
  groupId: string;
  groupName: string;
  seconds: number | null;
};
export type GroupWork = {
  groupId: string;
  name: string;
  /** In gram-repetitions, by `setsWork`. */
  work: number;
  /** Done work sets of the group in the week, by reps and by time. */
  sets: number;
  /** `work` over the biggest work of the week; 0 when the biggest is 0. */
  fraction: number;
  /** Against the group's work the week before (0 if it had none); null when that week had no workout. */
  diff: Diff | null;
};
/** A group whose done work sets in the week were all by time: it has no work, only a count and a time. */
export type TimedGroup = { groupId: string; name: string; sets: number; seconds: number };
export type WeekVolume = {
  work: number;
  /** Workouts with at least one done work set in the week. */
  workoutCount: number;
  /** Done work sets, by reps and by time. */
  setCount: number;
  /** Biggest work first; a tie by the normalized name. */
  groups: GroupWork[];
  /** Longest time first; a tie by the normalized name. */
  timedGroups: TimedGroup[];
  /** Some done work set of the week is by time (a group of `groups` may have some too). */
  hasTimedSets: boolean;
  /** Against the week before; null when that week had no workout. */
  diff: Diff | null;
};
export function weekVolume(
  current: readonly WeekWorkSet[],
  previous: readonly WeekWorkSet[],
): WeekVolume;
/** `workDiff` between the rounded kilograms, so the arrow never contradicts the two numbers shown. */
export function weekWorkDiff(current: number, previous: number): Diff;
/** What follows the arrow in the work card: "que na semana anterior"; "igual à semana anterior" (no arrow); "nenhum treino na semana anterior" (null). */
export function previousWeekNote(diff: Diff | null): string;
/** "1.150 kg a mais que na semana anterior"; "igual à semana anterior". */
export function spokenAgainstPreviousWeek(diff: Diff): string;
/** "1 série", "15 séries". */
export function setCountText(count: number): string;
```

Regras:

- Conta só a série com `kind === 'work'` e `completedAt !== null` (a consulta já filtra; o domínio não confia nisso). O resto é ignorado em tudo: trabalho, séries, treinos e tempo.
- `work` de um grupo é `setsWork(séries do grupo)`; o total é `setsWork(todas as séries)`. Nenhuma outra multiplicação de carga por repetições neste arquivo.
- Grupo é `groupId`; o nome é o `groupName` da primeira série do grupo. Um grupo com pelo menos uma série por repetições vai para `groups` (com trabalho 0, se todas as cargas forem 0); um grupo só com séries por tempo vai para `timedGroups`, com `seconds` a soma dos `seconds` delas.
- A semana anterior "teve treino" quando tem alguma série que conta. Sem isso, `diff` é `null` no total e em todo grupo. Com isso, a diferença de um grupo é `weekWorkDiff(work, trabalho do mesmo groupId na anterior, ou 0)`. Grupo que só aparece na semana anterior não ganha linha.
- `weekWorkDiff(current, previous)` = `workDiff((roundedKilograms(current) - roundedKilograms(previous)) * 1000)`, a regra da visão em números ("toda diferença é tirada entre os números como aparecem na tela").

- [ ] **Step 1: Escrever os testes que falham**

```ts
// weekVolume.test.ts — helpers in the file: set(groupId, loadKg, reps, workoutId = 'w1') builds a done work set
// by reps (loadGrams loadKg * 1000, seconds null, completedAt 1); timed(groupId, seconds, workoutId = 'w1') one by
// time (loadGrams 0, reps null); the group names come from a map (quad 'Quadríceps', peito 'Peito', costas 'Costas',
// ombros 'Ombros', triceps 'Tríceps', biceps 'Bíceps', abdomen 'Abdômen').
//
// mockupWeek, four workouts (w1 to w4), the numbers of mockup 37:
//   quad    10 × set(100, 10) + 5 × set(80, 6)      12.400 kg, 15 sets
//   peito   12 × set(70, 10)  + 2 × set(60, 12)      9.840 kg, 14 sets
//   costas  10 × set(65, 10)  + 2 × set(82.5, 10)    8.150 kg, 12 sets
//   ombros   6 × set(50, 10)  + 3 × set(42, 10)      4.260 kg,  9 sets
//   triceps  4 × set(40, 10)  + 2 × set(44, 10)      2.480 kg,  6 sets
//   biceps   6 × set(35.5, 10)                       2.130 kg,  6 sets
//   abdomen  3 × timed(50)                           2 min 30 s
// mockupPreviousWeek, one set per group with these totals: quad 11.250, peito 9.220, costas 8.450, ombros 4.260,
// triceps 2.600, biceps 2.040 (37.820 kg)
it('sums the week of the mockup: work, workouts, sets, groups by work and the differences');
const volume = weekVolume(mockupWeek, mockupPreviousWeek);
expect(volume.work).toBe(39_260_000);
expect(volume.workoutCount).toBe(4);
expect(volume.setCount).toBe(65); // 62 by reps and the 3 timed ones, as "65 séries de trabalho"
expect(volume.diff).toEqual({ direction: 'up', text: '1.440 kg', spoken: '1.440 kg a mais' });
expect(volume.groups.map((group) => [group.name, group.work, group.sets])).toEqual([
  ['Quadríceps', 12_400_000, 15], ['Peito', 9_840_000, 14], ['Costas', 8_150_000, 12],
  ['Ombros', 4_260_000, 9], ['Tríceps', 2_480_000, 6], ['Bíceps', 2_130_000, 6],
]);
expect(volume.groups[0]?.fraction).toBe(1);
expect(volume.groups[1]?.fraction).toBeCloseTo(9840 / 12400);
expect(volume.groups.map((group) => [group.diff?.direction, group.diff?.text])).toEqual([
  ['up', '1.150 kg'], ['up', '620 kg'], ['down', '300 kg'], ['same', '='], ['down', '120 kg'], ['up', '90 kg'],
]);
expect(volume.timedGroups).toEqual([{ groupId: 'abdomen', name: 'Abdômen', sets: 3, seconds: 150 }]);
expect(volume.hasTimedSets).toBe(true);

it('leaves warm-ups and pending sets out of the work, the sets and the workouts');
// [set('quad', 100, 10, 'w1'), { ...set('quad', 40, 12, 'w2'), kind: 'warmup' },
//  { ...set('quad', 100, 10, 'w3'), completedAt: null }] → work 1_000_000, setCount 1, workoutCount 1
it('keeps a group with sets by reps and by time in the rows, counting both, and not in the line');
// [set('abdomen', 0, 20), timed('abdomen', 60)] → groups [{ name 'Abdômen', work 0, sets 2 }], timedGroups [],
// hasTimedSets true
it('gives every bar a share of 0 when every load is zero'); // two groups at 0 kg → fractions [0, 0], no NaN
it('compares a group that is new this week with nothing'); // previous only peito; quad 1.000 kg now → up '1.000 kg'
it('leaves a group done only the week before out of the rows'); // previous costas; current peito → ['Peito']
it('gives no difference at all when the week before had no workout');
// previous [] (or only a warm-up) → volume.diff null, every group.diff null
it('gives zeros for an empty week and the drop against the week before');
// weekVolume([], [set('quad', 100, 10)]) → work 0, workoutCount 0, setCount 0, groups [], timedGroups [],
// hasTimedSets false, diff { direction: 'down', text: '1.000 kg' }
it('breaks a tie of work by the group name, and orders the timed groups by time');
// costas and biceps at 1.000 kg → ['Bíceps', 'Costas']; timed abdomen 60 s and a 'Core' group 90 s → ['Core', 'Abdômen']

// weekWorkDiff compares the kilograms as shown
expect(weekWorkDiff(4_260_400, 4_259_600).direction).toBe('same'); // both "4.260 kg"
expect(weekWorkDiff(12_400_400, 11_249_600)).toEqual({ direction: 'up', text: '1.150 kg', spoken: '1.150 kg a mais' });
expect(weekWorkDiff(0, 300_000)).toEqual({ direction: 'down', text: '300 kg', spoken: '300 kg a menos' });

expect(previousWeekNote({ direction: 'up', text: '1.440 kg', spoken: '1.440 kg a mais' })).toBe('que na semana anterior');
expect(previousWeekNote({ direction: 'same', text: '=', spoken: 'igual' })).toBe('igual à semana anterior');
expect(previousWeekNote(null)).toBe('nenhum treino na semana anterior');
expect(spokenAgainstPreviousWeek({ direction: 'down', text: '300 kg', spoken: '300 kg a menos' }))
  .toBe('300 kg a menos que na semana anterior');
expect(spokenAgainstPreviousWeek({ direction: 'same', text: '=', spoken: 'igual' })).toBe('igual à semana anterior');
expect([setCountText(0), setCountText(1), setCountText(15)]).toEqual(['0 séries', '1 série', '15 séries']);
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/weekVolume.test.ts`. Expected: FAIL (o módulo não existe).

- [ ] **Step 3: Exportar `workDiff` e implementar `weekVolume.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis/weekVolume.ts src/domain/analysis/weekVolume.test.ts src/domain/analysis/comparison.ts
git commit -m "feat: add the work of the week by muscle group against the week before"
```

### Task 3: A leitura das séries de trabalho da semana

Desenho, seção 4, oitavo item ("entram os treinos encerrados, concluídos ou não; aquecimento não conta").

**Files:**

- Modify: `src/db/repositories/analysisQueries.ts`
- Test: `src/db/repositories/analysisQueries.test.ts`

**Interfaces:**

- Consumes: `WeekWorkSet` (tarefa 2); a constante local `ENDED` e as tabelas `workouts`, `workoutExercises`, `workoutSets`, `exercises`, `muscleGroups`; `gte`, `lte` de `drizzle-orm`.
- Produces:

```ts
// analysisQueries.ts
/**
 * The done work sets of the ended workouts (concluded or not) whose date is from `from` to `to`, both
 * included (yyyy-mm-dd), each with its workout and the muscle group its exercise is in now. One
 * statement; warm-ups, pending sets and the workout in progress stay out.
 */
export function listWorkSetsBetween(db: Db, from: string, to: string): WeekWorkSet[];
```

Regras:

- Uma consulta: `workoutSets` ⋈ `workoutExercises` ⋈ `workouts` ⋈ `exercises` ⋈ `muscleGroups`, onde `kind = 'work'`, `completedAt` não nulo, `status` em `ENDED`, `date >= from` e `date <= to`. Seleciona `workoutId`, `groupId` (`muscleGroups.id`), `groupName`, `kind`, `measure`, `loadGrams`, `reps`, `seconds`, `completedAt` (e o que mais `WorkCandidate` pedir no HEAD). A linha do `select` é atribuída a `WeekWorkSet[]` sem conversão, para o compilador acusar uma coluna que falte.
- O treino entra pela sua data (`workouts.date`, o dia do começo), como no histórico e no calendário. O grupo é o do exercício hoje, arquivado ou não, como na análise do treino.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// analysisQueries.test.ts, describe 'listWorkSetsBetween' — a routine with only Rosca [workSet, workSet]
// (saveTestRoutine(db, { variations: [{ exercises: [exerciseDraft(db, ROSCA, [workSet, workSet])] }] }))
it('gives the done work sets of the ended workouts dated in the days asked, both ends included');
// finishTestWorkout on Sun 29/11 (one set), Mon 30/11 (one set: not concluded), Sun 6/12 started at 23h59 (both
// sets: concluded; the second one is done after midnight, on Monday) and Mon 7/12 →
// listWorkSetsBetween(db, '2026-11-30', '2026-12-06'): the workout ids are those of 30/11 and 6/12 (three rows),
// every groupName 'Bíceps', groupId the id of the 'Bíceps' group
it('leaves warm-ups, pending sets and the workout in progress out');
// default "Ficha A": 30/11 Rosca done [{ kind: 'warmup', loadGrams: 20_000, reps: 12 }, work(30_000, 10)], its
// third set pending; then startTestWorkout on 2/12 (now: new Date(2026, 11, 2, 18).getTime()) with completeSet on
// a work set of it → one row, { kind: 'work', loadGrams: 30_000, reps: 10, seconds: null }
it('counts a workout launched afterwards for a past day by its date');
// launchPast(db, routineId, '2026-11-30'), completeSet on its first work set → in ('2026-11-30', '2026-12-06'),
// not in ('2026-11-23', '2026-11-29')
it('gives the group the exercise is in now, an archived exercise included');
// after the workout: saveExercise(db, { id: rosca, name: ROSCA, group: { newName: 'Braços' } }); archiveExercise
// → groupName 'Braços'
it('keeps a timed set with its seconds and no reps');
// done { kind: 'work', measure: 'time', loadGrams: 0, seconds: 45 } → { measure: 'time', seconds: 45, reps: null }
it('reads in one statement, however many workouts there are'); // statementsOf(...) === 1 with one and three workouts
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/analysisQueries.test.ts`. Expected: FAIL (`listWorkSetsBetween` não existe).

- [ ] **Step 3: Implementar `listWorkSetsBetween`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check` e `git status --short -- drizzle src/db/schema.ts`. Expected: PASS, e a saída vazia.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/analysisQueries.ts src/db/repositories/analysisQueries.test.ts
git commit -m "feat: read the done work sets of the ended workouts between two days"
```

### Task 4: As peças de tela: o cartão do alto, o rodapé da barra e o seletor denso

Tela 37, `.v37-fact` (o cartão), `.v37-g .l2` (a linha "15 séries" e a seta sob a barra) e `.v37-seg` (quatro escolhas). Nenhuma tela muda de aparência nesta tarefa.

**Files:**

- Create: `src/features/analysis/FactTile.tsx`
- Modify: `src/features/analysis/WorkoutAnalysisScreen.tsx`, `src/features/analysis/WorkBarRow.tsx`, `src/ui/Segmented.tsx`
- Test: `src/features/analysis/FactTile.test.tsx`, `src/features/analysis/WorkBarRow.test.tsx`, `src/ui/Segmented.test.tsx`

**Interfaces:**

- Consumes: `Diff` de `comparison.ts`; `DiffValue` de `src/features/analysis/DiffValue.tsx`.
- Produces:

```ts
// FactTile.tsx — the `Tile` of WorkoutAnalysisScreen, moved with its styles (tile, tileValue, tileNote)
/** A card of the pair at the top (mockup 09, ".tile2"; mockup 37, ".v37-fact"): a label, the figure and a line under it. */
export function FactTile(props: {
  label: string;
  value: string;
  note: string;
  /** Drawn before the note, on the same line, when it says up or down ("▲ 1.440 kg que na semana anterior"). */
  diff?: Diff;
}): ReactElement; // a type import from 'react' (there is no global JSX), or no return type, as the other components

// WorkBarRow.tsx — new optional prop
/** A second line under the bar (mockup 37, ".l2"): a note on the left, the difference on the right. */
footer?: { note: string; diff: Diff | null; spoken: string };

// Segmented.tsx — new optional prop
/** Four options in one row of a 360 dp screen (the analyses tab): 2 dp each side of a label instead of 8, and the label on one line. */
dense?: boolean;
```

Regras:

- `FactTile`: com `diff` de direção `'up'` ou `'down'`, a linha de baixo é uma fileira que quebra (`flexDirection: 'row'`, `flexWrap: 'wrap'`, `alignItems: 'center'`, `columnGap: spacing.xs`) com o `DiffValue` e o texto; com `'same'` ou sem `diff`, só o texto, como hoje. O cartão não vira um elemento só para o leitor de tela (a análise do treino continua lendo como hoje). `WorkoutAnalysisScreen` troca o `Tile` local por `FactTile`, sem mudar o que mostra.
- `WorkBarRow`: com `footer`, uma linha a 4 abaixo da barra (ou da linha do nome, sem barra), `paddingLeft: 8` como a do nome, `justifyContent: 'space-between'`: `footer.note` em `caption` `colors.textMuted` à esquerda e, com `footer.diff`, o `DiffValue` à direita. O `accessibilityLabel` da linha passa a ser `` `${label}, ${spokenValue}, ${footer.spoken}` ``. Sem `footer`, nada muda.
- `Segmented` com `dense` (e não `compact`): a escolha fica com `paddingHorizontal: DENSE_OPTION_PADDING` (2) no lugar de `spacing.sm`, e o texto ganha `numberOfLines={1}`. A conta, numa tela de 360 dp: 360 − 2 × 20 (a margem de `Screen`, `spacing.xl`) − 2 × 3 (o `padding` do seletor) = 314, ou 78,5 por escolha. Com 8 de cada lado sobram 62,5 para o texto, e "Exercícios" em Barlow SemiBold 13 mede 60,0 dp (pelas larguras de avanço do arquivo da fonte): cabe por 2,5 dp com a fonte do sistema em 100% e quebra a partir de uns 105%. Com 2 sobram 74,5: cabe até uns 124%; acima disso a linha única corta com "…" em vez de quebrar a palavra. A altura (44) e o texto (13) não mudam.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// FactTile.test.tsx
it('shows the label, the figure and the note'); // 'Treinos', '4', '65 séries de trabalho'
it('draws the difference before the note when it went up or down');
// diff { direction: 'up', text: '1.440 kg', spoken: '1.440 kg a mais' }, note 'que na semana anterior' →
// getByTestId('diff-up'), getByText('1.440 kg') with color colors.up, getByText('que na semana anterior')
it('draws only the note for no change'); // diff same, note 'igual à semana anterior' → no '=' and no diff-up/diff-down

// WorkBarRow.test.tsx (the existing tests stay as they are)
it('draws the footer under the bar: the note and the difference');
// footer { note: '15 séries', diff: up '1.150 kg', spoken: '15 séries, 1.150 kg a mais que na semana anterior' }
// → getByText('15 séries') with color colors.textMuted, getByText('1.150 kg') with color colors.up
it('adds the footer to what the row says, still as one element');
// getByLabelText('Quadríceps, 12.400 kg, 15 séries, 1.150 kg a mais que na semana anterior') toHaveProp('accessible', true)
it('draws a footer with no difference'); // diff null → '15 séries', no diff-up/diff-down, no '='

// Segmented.test.tsx
it('brings the labels closer to the edges and keeps them on one line in a dense control');
// four options (Treinos, Exercícios, Semana, Simulador) with dense → radio 'Exercícios' toHaveStyle({ paddingHorizontal: 2,
// minHeight: 44, flex: 1 }); getByText('Exercícios').props.numberOfLines === 1
// 'keeps the regular size when it is not compact' gains: paddingHorizontal 8 and numberOfLines undefined
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis/FactTile.test.tsx src/features/analysis/WorkBarRow.test.tsx src/ui/Segmented.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar `FactTile` (e usá-lo em `WorkoutAnalysisScreen`), o `footer` de `WorkBarRow` e o `dense` de `Segmented`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS (os testes de `WorkoutAnalysisScreen.test.tsx` sem mudança).

- [ ] **Step 5: Commit**

```bash
git add src/features/analysis/FactTile.tsx src/features/analysis/FactTile.test.tsx src/features/analysis/WorkoutAnalysisScreen.tsx src/features/analysis/WorkBarRow.tsx src/features/analysis/WorkBarRow.test.tsx src/ui/Segmented.tsx src/ui/Segmented.test.tsx
git commit -m "feat: add the fact card, the bar footer and the dense segmented control"
```

### Task 5: A seção "Semana"

Desenho, seção 4, itens 2 a 9; tela 37, quadro 1.

**Files:**

- Create: `src/features/analysis/useWeekVolume.ts`, `src/features/analysis/WeekSection.tsx`
- Test: `src/features/analysis/useWeekVolume.test.tsx`, `src/features/analysis/WeekSection.test.tsx`

**Interfaces:**

- Consumes: `listWorkSetsBetween` (tarefa 3); `weekVolume`, `previousWeekNote`, `spokenAgainstPreviousWeek`, `setCountText`, `WeekVolume` (tarefa 2); `shiftWeek`, `weekEnd`, `formatWeekRange`, `spokenWeekRange`, `weekCaption`, `hasNextWeek`, `nextWeekChoice` (tarefa 1); `FactTile`, `WorkBarRow` com `footer` (tarefa 4); `mondayOf` de `calendar.ts`; `todayIsoDate`; `formatWork`, `TIMED_SETS_NOTE`; `formatSetTime`; `spokenSeconds`; `IconButton` de `src/ui/IconButton.tsx` (ícones `back` e `chevron-right`, que já existem: `Icon.tsx` não muda); `useReloadOnWorkoutsChanged` de `../workout/useWorkout`; `reportError`.
- Produces:

```ts
// useWeekVolume.ts
export type WeekVolumeRead = {
  /** The Monday of the week shown: the one chosen, or the week of `today` when none is. */
  monday: string;
  /** Today, taken with the read: a focus after midnight on Sunday moves "esta semana" on. */
  today: string;
  /** Null when the read failed; it was reported. */
  volume: WeekVolume | null;
};
/**
 * The week and the one before it, read while rendering (no blank frame, no loading state), again
 * on focus and on `notifyWorkoutsChanged` while focused, but not right after the first render.
 */
export function useWeekVolume(chosenMonday: string | null): WeekVolumeRead;

// WeekSection.tsx
/** The "Semana" section of the analyses (mockup 37, option A). */
export function WeekSection(props: {
  /** The Monday chosen with the arrows; null follows the week of today. */
  week: string | null;
  onWeekChange: (week: string | null) => void;
}): ReactElement; // a type import from 'react' (there is no global JSX), or no return type, as the other components
```

Regras do gancho:

- O modelo é `useWorkoutAnalysis`/`useHistory`: um `useMemo` em `[db, chosenMonday, version]` que calcula `today = todayIsoDate()`, `monday = chosenMonday ?? mondayOf(today)` e chama `listWorkSetsBetween(db, monday, weekEnd(monday))` e `listWorkSetsBetween(db, shiftWeek(monday, -1), weekEnd(shiftWeek(monday, -1)))`, dentro de um `try`. Uma falha é reportada uma vez por leitura, `reportError(error, { screen: 'Análises', action: 'carregar semana' })`, e dá `volume: null`. O foco e o aviso de treino mudado leem de novo, como nos outros ganchos das Análises; também lê de novo quando o app volta para a frente (`AppState.addEventListener('change', …)` com `state === 'active'`, só com a aba em foco, e o `remove` na saída), como `useEvolution`, para "esta semana" seguir a meia-noite com o app aberto na aba.

Regras da tela (de cima para baixo, numa `ScrollView` com `testID` `week-scroll`, `paddingBottom` `spacing.xl`):

- **As setas e a semana** (`marginTop` `spacing.md`): `IconButton` `back`, `accessibilityLabel` "Semana anterior", que chama `onWeekChange(shiftWeek(monday, -1))`; no meio, `formatWeekRange(monday)` (`heading`) e embaixo `weekCaption(monday, today)` (`caption`, `colors.textMuted`), centrados, num elemento só com `accessibilityLabel` `` `Semana de ${spokenWeekRange(monday)}, ${weekCaption(monday, today)}` ``; à direita, com `hasNextWeek(monday, today)`, `IconButton` `chevron-right`, "Próxima semana", que chama `onWeekChange(nextWeekChoice(monday, today))`; sem ela, um espaço vazio de 44 × 44, para a semana continuar no meio. A seta da esquerda sempre aparece.
- Com `volume === null` (leitura falhou), só as setas e a semana: nada de números, para não mostrar zeros falsos. O erro já apareceu pelo toast.
- **Os dois cartões** (fileira com `gap` 10, `marginTop` `spacing.md`, como na análise do treino): `FactTile` "Trabalho da semana", `formatWork(volume.work)`, `note` `previousWeekNote(volume.diff)`, `diff` `volume.diff ?? undefined`; `FactTile` "Treinos", `String(volume.workoutCount)`, `` `${setCountText(volume.setCount)} de trabalho` ``.
- **Semana sem treino** (`workoutCount === 0`): os cartões em zero ("0 kg", "0", "0 séries de trabalho") e, embaixo, "Nenhum treino nesta semana." (`body`, `colors.textMuted`, centrado, `paddingVertical` `spacing.xxl`). Nada mais.
- **Por grupo muscular**: com `groups` não vazio, o rótulo "Por grupo muscular" (`label`, `colors.textMuted`, `marginTop` `spacing.lg`) e um `WorkBarRow` por grupo, na ordem de `groups`, com `label` o nome, `work`, `fraction` e `footer` `{ note: setCountText(sets), diff, spoken }`, onde `spoken` é `setCountText(sets)` mais, com `diff`, `` `, ${spokenAgainstPreviousWeek(diff)}` ``.
- **Os grupos só com tempo**: uma linha por `timedGroups` (`caption`, `colors.textMuted`, `marginTop` `spacing.sm`): `` `${name}: ${setCountText(sets)} por tempo, ${formatSetTime(seconds)}.` `` (a mesma regra do singular e do plural, sem repeti-la), com `accessibilityLabel` igual, mas com `spokenSeconds(seconds)` e sem o ponto final. Depois delas, com `hasTimedSets`, `TIMED_SETS_NOTE` no mesmo estilo.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useWeekVolume.test.tsx — expo-router mocked with useFocusEffect from '@/testing/screenFocus', as in
// useEvolution.test.tsx (the two AppState tests also spy AppState.addEventListener); a Probe that pushes every value the hook returns; clock Wed 2/12/2026 12:00
it('reads this week and the one before when no week is chosen');
// spy on analysisQueries.listWorkSetsBetween: two calls, (db, '2026-11-30', '2026-12-06') and
// (db, '2026-11-23', '2026-11-29'); latest().monday '2026-11-30', today '2026-12-02'
it('reads the chosen week and the one before it, across a year end');
// chosenMonday '2025-12-29' → (db, '2025-12-29', '2026-01-04') and (db, '2025-12-22', '2025-12-28')
it('reads again on later focus and on a change while focused, not while another screen is on top');
// 2 calls; setScreenFocused(false) + notifyWorkoutsChanged → 2; setScreenFocused(true) → 4; notify → 6
it('moves on to the new week on a focus after midnight on Sunday when no week is chosen');
// clock Sun 6/12 23:50 → monday '2026-11-30'; setScreenFocused(false); jest.setSystemTime(Mon 7/12 00:10);
// setScreenFocused(true) → monday '2026-12-07', today '2026-12-07'
it('keeps a chosen week after midnight'); // chosenMonday '2026-11-23', same steps → monday '2026-11-23'
it('moves on to the new week when the app comes back to the front after midnight on Sunday');
// as the AppState test of useEvolution.test.tsx (spyOn AppState.addEventListener, keep the 'change' listener): clock
// Sun 6/12 23:50, no week chosen → monday '2026-11-30'; jest.setSystemTime(Mon 7/12 00:10); listener('background') →
// still '2026-11-30'; listener('active') → monday '2026-12-07', today '2026-12-07'; unmount → remove called
it('does not read again on the app coming back to the front while another screen is on top');
// same setup; setScreenFocused(false); listener('active') → listWorkSetsBetween calls still 2; setScreenFocused(true) → 4
it('reports a failed read once and gives no volume');
// listWorkSetsBetween throws 'disk full' → volume null; listErrors(db) has one entry
// { message: 'disk full', screen: 'Análises', action: 'carregar semana' }

// WeekSection.test.tsx — expo-router mocked as in HistorySection.test.tsx; clock Wed 2/12/2026 12:00; a Harness
// that keeps `week` in useState and passes onWeekChange through a jest.fn(). The data, one routine with one
// variation [exerciseDraft(db, 'Leg press 45°'), exerciseDraft(db, 'Supino reto com halteres'),
// exerciseDraft(db, 'Abdominal supra')] (each [warmup, work, work]):
//   Tue 24/11: Leg press warm-up, 100 × 10, 100 × 10; Supino warm-up, 30 × 10, 30 × 10      (2.600 kg)
//   Mon 30/11: Leg press warm-up, 110 × 10, 110 × 10; Supino warm-up, 30 × 10, 25 × 10;
//              Abdominal supra { kind: 'warmup', loadGrams: 0, reps: 10 }, then two { kind: 'work',
//              measure: 'time', loadGrams: 0, seconds: 45 }
//   Tue 1/12:  Leg press warm-up, 120 × 10
// This week: Quadríceps 3.400 kg in 3 sets, Peito 550 kg in 2, Abdômen 2 sets by time (1 min 30 s); 3.950 kg,
// 2 workouts, 7 work sets.
it('shows this week with its range, "esta semana" and no arrow to the next week');
// '30 nov a 6 dez', 'esta semana', button 'Semana anterior', no button 'Próxima semana';
// getByLabelText('Semana de 30 de novembro a 6 de dezembro, esta semana')
it('shows the work of the week against the week before, and the workouts with their work sets');
// 'Trabalho da semana', '3.950 kg', diff-up with '1.350 kg', 'que na semana anterior'; 'Treinos', '2',
// '7 séries de trabalho'
it('lists the groups from the biggest work, each one element with its sets and its arrow');
// 'Por grupo muscular'; labels in order 'Quadríceps, 3.400 kg, 3 séries, 1.400 kg a mais que na semana anterior',
// 'Peito, 550 kg, 2 séries, 50 kg a menos que na semana anterior'; work-bar widths '100%' and one starting '16.17'
it('writes a group with only timed sets in a line under the bars, then the line about timed sets');
// 'Abdômen: 2 séries por tempo, 1 min 30 s.' (label 'Abdômen: 2 séries por tempo, 1 minuto e 30 segundos'),
// TIMED_SETS_NOTE after it; no label matching /^Abdômen,/
it('shows a group with only body-weight sets as "0 kg", with no bar, and counts its sets');
// its own data: one workout this week with Abdominal supra done by reps at 0 kg, twice → label 'Abdômen, 0 kg, 2 séries'
// in 'Por grupo muscular' (no 'por tempo' line), no work-bar for it
it('goes to the week before, with "semana passada", no arrows in it and the arrow back');
// press 'Semana anterior' → onWeekChange('2026-11-23'); '23 a 29 nov', 'semana passada', button 'Próxima semana';
// '2.600 kg', 'nenhum treino na semana anterior', no diff-up/diff-down anywhere; label 'Quadríceps, 2.000 kg, 2 séries';
// press 'Próxima semana' → onWeekChange(null), 'esta semana' again
it('says "Nenhum treino nesta semana." with both numbers at zero');
// two presses back → '16 a 22 nov', '2026', '0 kg', '0', '0 séries de trabalho', 'Nenhum treino nesta semana.',
// no 'Por grupo muscular'
it('reads again when a workout changes');
// finishTestWorkout on Wed 2/12 with Leg press 100 × 10, then act(notifyWorkoutsChanged) → '4.950 kg',
// '8 séries de trabalho', '3'
it('reports a failed read and keeps only the arrows and the week');
// listWorkSetsBetween throws → 'Aconteceu um erro'; listErrors(db)[0] { screen: 'Análises', action: 'carregar semana' };
// '30 nov a 6 dez' and 'Semana anterior' there; no 'Trabalho da semana', no 'Nenhum treino nesta semana.'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis/useWeekVolume.test.tsx src/features/analysis/WeekSection.test.tsx`. Expected: FAIL (os módulos não existem).

- [ ] **Step 3: Implementar `useWeekVolume` e `WeekSection`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/analysis/useWeekVolume.ts src/features/analysis/useWeekVolume.test.tsx src/features/analysis/WeekSection.tsx src/features/analysis/WeekSection.test.tsx
git commit -m "feat: add the week section with the work by muscle group"
```

### Task 6: "Semana" no seletor da aba Análises

Desenho, seção 4, primeiro item ("entre 'Exercícios' e 'Simulador'").

**Files:**

- Modify: `src/features/analysis/AnalysisScreen.tsx`
- Test: `src/features/analysis/AnalysisScreen.test.tsx`

**Interfaces:**

- Consumes: `WeekSection` (tarefa 5); `Segmented` com `dense` (tarefa 4).
- Produces: `AnalysisSection = 'workouts' | 'exercises' | 'week' | 'simulator'` (o tipo só é usado nesta tela).

Regras:

- `SECTION_OPTIONS`: Treinos, Exercícios, Semana (`'week'`), Simulador. O `Segmented` da tela ganha `dense`. O comentário da tela passa a dizer "Treinos / Exercícios / Semana / Simulador".
- A seção escolhida continua no estado da tela, como hoje: vive enquanto a aba vive e volta a "Treinos" quando o app reabre. A semana escolhida fica ao lado dela, `useState<string | null>(null)`, pela mesma razão do filtro do histórico (a seção é desmontada quando outra é escolhida): sair de "Semana" e voltar mostra a mesma semana; `null` é "esta semana", que acompanha o dia.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// AnalysisScreen.test.tsx
// 'opens on the workouts, with the selector of three options' becomes '... of four options': four radios,
// in the order Treinos, Exercícios, Semana, Simulador (screen.getAllByRole('radio') → the text inside each);
// only 'Treinos' checked
it('shows the week of today under "Semana"'); // press 'Semana' → checked; 'esta semana', 'Nenhum treino nesta semana.'
it('keeps the chosen week while the tab lives');
// 'Semana' → 'Semana anterior' → 'semana passada'; 'Treinos'; 'Semana' → 'semana passada' still
it('draws the four options of the selector dense');
// radio 'Exercícios' toHaveStyle({ paddingHorizontal: 2 }); getByText('Exercícios').props.numberOfLines === 1
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis/AnalysisScreen.test.tsx`. Expected: FAIL (três escolhas).

- [ ] **Step 3: Implementar a quarta escolha, o `dense` e a semana guardada**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check` e `git status --short -- drizzle src/db/schema.ts`. Expected: PASS, e a saída vazia.

- [ ] **Step 5: Commit**

```bash
git add src/features/analysis/AnalysisScreen.tsx src/features/analysis/AnalysisScreen.test.tsx
git commit -m "feat: add the week to the selector of the analyses tab"
```

### Task 7: O desenho registra o que o plano decidiu

Só texto. Leia o desenho no HEAD (ele pode ter mudado desde este plano, inclusive pelos planos das partes 1 e 2) e só acrescente linhas na seção 4 (e uma em "Para quem for construir"), marcadas "(proposta, do plano)", sem reescrever as que estão lá.

**Files:**

- Modify: `docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md`

- [ ] **Step 1: Atualizar o texto** — na seção 4: o rótulo da semana é "30 nov a 6 dez" ("7 a 13 dez" num mês só), com "esta semana", "semana passada" ou, mais para trás, o ano da semana embaixo; a seta da esquerda sempre aparece; a semana escolhida e a seção são lembradas enquanto a aba vive, e sem escolha a seção mostra a semana de hoje, também depois da meia-noite de domingo; "Treinos" conta os treinos com pelo menos uma série de trabalho feita, e as séries de trabalho contam também as séries por tempo (como os "65" da tela); numa linha de grupo, as séries contam as por repetições e as por tempo; um grupo só com peso do corpo aparece com "0 kg" e sem barra; empate de trabalho vai pela ordem do nome, e os grupos só com tempo vão do maior tempo para o menor, cada um numa frase, seguidos da frase de sempre sobre séries por tempo; as diferenças são tiradas entre os quilos como aparecem na tela; um grupo que não existia na semana anterior ganha a seta com o valor inteiro, e um que só existiu nela não ganha linha; sem treino na semana anterior não há seta, e o cartão diz "nenhum treino na semana anterior"; trabalho igual diz "igual à semana anterior"; o grupo é o do exercício hoje, e o treino entra pela sua data (o dia do começo); se a leitura falha, ficam só as setas e a semana. Em "Para quem for construir": o trabalho da semana passa por `setsWork`, e o dobro da parte 2 chega a ele sem mudança na conta.

- [ ] **Step 2: Conferir** — Run: `pnpm format:check`. Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md
git commit -m "docs: record what the plan of part 3 settled in the design after 1.0.0"
```

---

## O que conferir à mão quando esta parte for liberada

Para o orquestrador, no emulador e depois no aparelho, cada linha OK / PROBLEMA / NÃO DEU PARA CONFERIR, com o nome da captura:

- Seletor numa tela de 360 dp e na do S23: as quatro escolhas numa linha, "Exercícios" inteiro; com a fonte do sistema em 115% e em 130%.
- "Semana" com os dados reais: o total igual à soma dos treinos da semana no histórico (a coluna "trabalho" de cada um); as barras do maior para o menor; as setas contra a semana anterior; um grupo só com prancha na frase do fim.
- As setas: a da direita some na semana de hoje; voltar várias semanas até uma sem treino mostra "Nenhum treino nesta semana." e os zeros; sair para "Treinos" e voltar mantém a semana.
- Com o TalkBack: a semana dita por extenso e cada grupo lido numa frase só.

---

## Perguntas em aberto para o usuário

Cada linha: o que este plano decidiu, e o que mudaria se a resposta fosse outra.

- **O dobro dos exercícios "cada lado" (parte 2, ainda não construída):** o trabalho da semana passa só por `setsWork`, e as séries da semana são do tipo `WorkCandidate`; quando a parte 2 ensinar `setsWork` a dobrar, a semana dobra junto, e só a consulta lê a coluna nova (o compilador avisa). Se a parte 2 fizer o dobro fora de `setsWork`, `weekVolume` precisa da mesma mudança.
- **"65 séries de trabalho":** contam todas as séries de trabalho feitas, por repetições e por tempo (a tela soma assim: 62 nas barras e 3 de abdômen). Se as por tempo não devessem entrar, `setCount` e o `sets` de cada grupo filtram a medida.
- **"Treinos":** contam os treinos encerrados com pelo menos uma série de trabalho feita na semana; um treino encerrado sem nada feito, ou só com aquecimento, não conta. Se devesse contar todo treino encerrado, a contagem vira uma segunda leitura (a consulta de séries não vê esses treinos).
- **Semana anterior sem treino:** nenhuma seta, no total nem nos grupos, e o cartão diz "nenhum treino na semana anterior" (senão a primeira semana de uso mostraria "▲ 39.260 kg"). Se quiser a seta mesmo assim, `weekVolume` compara com zero.
- **Grupo novo na semana:** a seta mostra o valor inteiro ("▲ 2.130 kg"). Se preferir uma marca como "novo", `GroupWork.diff` ganha esse caso.
- **Grupo que só foi treinado na semana anterior:** não ganha linha (a lista é do que foi feito nesta semana); a queda aparece só no total. Se quiser a linha com "0 kg" e a seta vermelha, `weekVolume` junta os grupos das duas semanas.
- **Seta da esquerda:** sempre aparece, mesmo antes do primeiro treino (semanas vazias). Se devesse sumir na semana do primeiro treino, o gancho lê também a data do treino mais antigo.
- **Legenda das semanas antigas:** "esta semana", "semana passada" e, mais para trás, o ano da semana ("2026"; a semana de 29 dez a 4 jan é de 2026, o ano da quinta-feira). Se preferir "há 3 semanas", muda só `weekCaption`.
- **Rótulo da semana:** "30 nov a 6 dez", como a tela 37; o calendário escreve a mesma semana "30 de nov. a 6 de dez.". Se quiser as duas iguais, `WeekSection` usa `formatWeekTitle` e `formatWeekRange` sai.
- **Semana lembrada:** a semana escolhida (e a seção) ficam enquanto a aba vive, como o filtro do histórico; ao reabrir o app, "Treinos" e a semana de hoje. Se "Semana" devesse abrir sempre na semana de hoje, o estado desce de `AnalysisScreen` para `WeekSection`.
- **Seletor de quatro escolhas:** os textos ficam a 2 dp das bordas de cada escolha e numa linha só; com a fonte do sistema acima de uns 124%, "Exercícios" vira "Exercíci…". Se preferir uma fonte menor no seletor (a tela usa 12,5), o `dense` também reduz o texto.
- **Ordem:** grupos do maior trabalho para o menor, empate pelo nome; grupos só com tempo do maior tempo para o menor. Se quiser os grupos na ordem da aba Exercícios, muda a ordenação em `weekVolume`.
- **Grupo de um exercício que mudou de grupo:** as séries antigas contam no grupo de hoje, como na análise do treino. Guardar o grupo de cada treino pediria banco.
- **Treino que passa da meia-noite de domingo:** conta na semana do dia em que começou (a data do treino). Se devesse contar pelo horário de cada série, a consulta filtra por `completedAt`.
- **Leitura que falha:** ficam as setas e a semana, sem números, e o toast de erro. Se preferir os zeros, a tela usa um `weekVolume([], [])` no lugar.

## Contradições e lacunas encontradas nos desenhos

- Tela 37, quadro 1: a seta da direita aparece apagada (`.ar.off`) na semana atual; o texto diz que ela "some". Vale o texto: ela não aparece, e um espaço do mesmo tamanho segura a semana no meio.
- Tela 37, `.v37-note`: "Séries por tempo não entram no trabalho."; o app já tem a frase `TIMED_SETS_NOTE`, "Séries por tempo não entram no trabalho (carga × repetições).", usada na análise do treino e na evolução. O plano usa a do app, numa linha depois das frases dos grupos.
- Tela 37: "65 séries de trabalho" soma as séries das barras (62) e as 3 por tempo do abdômen; o texto não diz se as por tempo contam. O plano segue a tela.
- Desenho, seção 4: "o número de treinos" não diz se um treino encerrado sem série de trabalho feita conta. Decidido acima.
- Desenho, seção 4: não diz o que mostrar quando a semana anterior não teve treino, nem o que acontece com um grupo que existe só numa das duas semanas. Decidido acima.
- Desenho, seção 4: "Duas setas trocam de semana; a da direita some na semana atual" não diz até onde a da esquerda vai. Decidido acima.
- Tela 37: só mostra a legenda "esta semana"; as outras semanas não têm legenda desenhada. Decidido acima.
- Tela 37, `.v37-week .ar`: setas de 38 × 38 com borda e sem fundo; o app usa o `IconButton` (44 × 44, fundo `surface1`), o tamanho de toque de todo o app.
- Tela 37, `.v37-g .barw`: barra de 7 de altura; o app usa a de `WorkBarRow` (10), a mesma da análise do treino, que é a aparência a seguir.
- Tela 37, `.v37-seg span`: texto de 12,5 sem recuo lateral; o app mantém o texto de 13 (`label`) e usa 2 de recuo (`dense`). A conta está na tarefa 4.
- Desenho, seção 4, item 5: "com o dobro nos exercícios 'cada lado'"; o tipo de carga é da parte 2, que ainda não existe. A semana passa por `setsWork` e acompanha a parte 2 sem mudança na conta.
- O calendário e a tela 37 escrevem a mesma semana de dois jeitos ("30 de nov. a 6 de dez." e "30 nov a 6 dez"). Decidido acima, pela tela 37.
