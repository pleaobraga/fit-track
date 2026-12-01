# fit-track, entrega 4: análises — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Encher a aba Análises: o seletor Treinos | Exercícios | Simulador, o histórico de treinos com o trabalho (carga × repetições), a análise de cada treino, a evolução de cada exercício levando em conta a ordem em que ele foi feito (gráficos e números, com setas), o exportar em CSV pelo painel de compartilhar do Android e o simulador de trabalho, e entregar isso como a versão 1.0.0 por cima dos dados que já estão no celular.

**Architecture:** As mesmas três camadas. Nenhuma tabela, coluna ou migração nova: tudo é calculado na leitura a partir dos treinos gravados. As regras ficam em `src/domain/analysis/` (trabalho, posição, evolução, comparações, escalas, CSV, simulador), as consultas em `src/db/repositories/analysisQueries.ts` (mais o histórico em `workoutQueries.ts`), e as telas em `src/features/analysis/`. Os dois gráficos são desenhados com `react-native-svg` (já instalado, versão 15.16, o mesmo que desenha os ícones do lucide), sem biblioteca de gráficos; o toque em cada ponto ou barra é uma faixa `Pressable` por cima do desenho. O CSV é gravado no cache por `expo-file-system` e entregue por `expo-sharing`, os dois atrás de um único módulo pequeno (`shareCsv.ts`).

**Tech Stack:** O da entrega 3b: Expo SDK 58, React Native 0.88 (nova arquitetura), Expo Router, TypeScript estrito, expo-sqlite, Drizzle ORM `1.0.0-rc.6`, `react-native-svg` 15.16, Jest com better-sqlite3 e `@testing-library/react-native` 14. Dependências novas: `expo-file-system` e `expo-sharing` (tarefa 17); `expo-keep-awake` só na tarefa 19, e só se o usuário aprovar.

**Spec:** desenhos que mandam no comportamento ("decidido" foi dito pelo usuário; "proposta" é construída como está escrita):

- [docs/superpowers/specs/2026-12-01-analises-design.md](../specs/2026-12-01-analises-design.md), o desenho desta entrega, que vence onde divergir do desenho geral. Telas aprovadas em conjunto em 01/12/2026: `telas/32-onde-ficam-as-analises` (estrutura; segunda fileira "Jeito 2"; terceira fileira "Proposta B", o cabeçalho escolhido), `telas/29-evolucao-pela-ordem` (segunda fileira, "Opção A completa", sem a pequena troca "linha | barras" que aparece nela), `telas/30-evolucao-em-numeros` (visão dos números, sem a chave larga), `telas/31-exportar-csv` (só a fileira de cima);
- do [desenho geral](../specs/2026-11-30-fit-track-design.md), as seções 5.6 (trabalho), 5.7 (acompanhamento) e 5.9 (aparência, toasts, erros), com `telas/09-analises-e-configuracoes` e `telas/15-analises-estados-complementares` (desenhadas antes do visual atual: valem os títulos por `workoutTitle`, o seletor de três opções e o resto da lista "O que já estava desenhado e muda" do desenho das análises) e `telas/21-exercicio-por-tempo`, quadro 11 (só texto).

Cada tarefa de interface cita a tela e o quadro: abra o `.html` para tirar medidas, cores e textos. Este plano substitui o anterior com o mesmo nome, escrito antes das entregas 3 e 3b.

## Global Constraints

- Plataforma: só Android (Samsung Galaxy S23). Tudo local: nenhuma chamada de rede. O exportar entrega o arquivo ao painel de compartilhar do Android; quem escolhe o destino é o usuário.
- **O celular tem dados reais e esta entrega não mexe no banco.** Nenhum arquivo novo ou alterado em `drizzle/`, nenhuma mudança em `src/db/schema.ts`, nenhuma migração. `git diff --stat v0.4.0 -- drizzle src/db/schema.ts` sai vazio no fim de cada tarefa. O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando.
- As análises só leem: nenhuma tela desta entrega grava nada, e nada do simulador é gravado. Leitura que falha passa por `reportError` com a tela (`'Análises'`, `'Análise do treino'`, `'Evolução'`) e a ação (`'carregar histórico'`, `'carregar exercícios'` e `'carregar última sessão'` na aba; `'carregar análise'`; `'carregar evolução'`, `'exportar CSV'`).
- Só treinos encerrados (`completed` e `incomplete`) entram nas análises; o treino em andamento nunca. O histórico de um exercício pertence ao exercício que foi feito de verdade (`workout_exercises.exercise_id`, que já é o trocado), aparece com o nome atual, e continua aparecendo depois de arquivado.
- **Trabalho** = carga × repetições, somando só as séries de **trabalho**, **feitas** e medidas por **repetições**. Aquecimento, séries pendentes e séries por tempo nunca entram. Carga 0 vale 0. A conta é feita em gramas × repetições e só arredondada ao mostrar: quilos inteiros com ponto de milhar, `"5.634 kg"`. O trabalho não aparece nas telas de registro do treino nem no resumo do treino em andamento. Toda tela que avisa que as séries por tempo ficam de fora usa esta frase, sem variação: `"Séries por tempo não entram no trabalho (carga × repetições)."`
- **Posição** de um exercício num treino = a ordem em que ele foi de fato feito: pela hora (`completedAt`) da primeira série feita de cada exercício, empate pela ordem da lista; num treino lançado em data passada (`Workout.pastEntry`), a ordem da lista. Exercício sem série feita não tem posição. Calculada na leitura, por `exercisePositions` (tarefa 2); nenhuma tela calcula por conta própria. **Posição de sempre** = a mais frequente no período mostrado; empate, a do treino mais recente entre as empatadas (`usualPosition`).
- Gráficos: dois, nunca a maior carga e o trabalho no mesmo desenho; **linha** para a maior carga (ou o maior tempo) e **barras** para o trabalho (ou o tempo total), sem troca de formato. Desenhados com `react-native-svg`; nenhuma biblioteca de gráficos.
- Tema escuro único; nenhuma cor escrita à mão fora de `src/theme/tokens.ts`. Barras em `colors.accent`, linha e pontos em `colors.text`, grades em `colors.line1`, base das barras em `colors.line2`, textos de eixo em `colors.textMuted`. O verde (`colors.up`) aparece só nos triângulos de comparação: o do cartão da série e, a partir desta entrega, os da visão dos números e do resumo por posição. Os nomes `Plate`, `PlateBar` e `MiniPlates` ficam, embora desenhem halteres deitados.
- Ícones só por `src/ui/Icon.tsx`. Fontes Barlow e Barlow Condensed.
- Interface em português do Brasil, com vírgula decimal; código inteiro em inglês (identificadores, comentários, nomes de testes, mensagens de commit).
- Títulos de treino só por `workoutTitle`, `workoutShortTitle` e `variationMention` (`src/domain/workouts/titles.ts`); nenhuma tela monta "variação X" por conta própria.
- Tempo de série em segundos inteiros: valores por `formatSetTime` (`"45 s"`, `"1 min 10 s"`), eixos de gráfico por `formatTableTime` (`"1:30"`), ambos de `src/domain/measure.ts`. Carga por `formatLoad` (`src/domain/load.ts`).
- Todo erro passa por `reportError`; nenhum `catch` vazio. Toasts: sucesso `toast.show`, aviso `toast.warn` (azul), erro por `reportError`. O exportar não mostra toast de sucesso: o painel do Android já é o retorno. Gravações (não há nesta entrega) passariam por `useAttempt` de `src/errors/useAttempt.ts`.
- Dependências novas: só `expo-file-system` e `expo-sharing`, instaladas com `pnpm exec expo install expo-file-system expo-sharing` (versões do SDK 58); `expo-keep-awake` só na tarefa 19, com aprovação do usuário. Exigem um APK novo (a tarefa 20 compila de qualquer jeito).
- TypeScript estrito, sem `any`. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit; nunca `--no-verify`.
- Telas em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha, sem testes; testes ao lado do arquivo testado; repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()` e releem no foco (`useFocusEffect`) e a cada `notifyWorkoutsChanged` (`useReloadOnWorkoutsChanged`).
- Datas em testes por componentes locais (`new Date(2026, 10, 26, 18, 20)`), nunca por texto ISO em UTC. Um treino por dia: testes que fazem vários treinos usam dias diferentes.
- Os trechos de teste são esboços: cada teste listado precisa de asserções reais que correspondam ao nome (`await render(...)` / `await renderWithProviders(...)` no `@testing-library/react-native` 14). O `tsconfig` liga `noUncheckedIndexedAccess`: num teste, `points[7]` é `EvolutionPoint | undefined` e precisa de `?.` ou de uma checagem antes de ler um campo.
- Exercícios dos testes: os de `seededDb()` (`src/testing/routineFixtures.ts`) têm os nomes de `src/db/seedData.ts`; "Supino reto" e "Prancha" não estão lá e são criados no teste com `saveExercise` (a "Prancha" com `measure: 'time'`). Uma tela que depende do dia de hoje (período, nome do arquivo) é testada com o relógio fixo, `jest.useFakeTimers()` e `jest.setSystemTime(new Date(2026, 11, 1, 12, 0))`, como em `useCalendar.test.tsx`.

## Review Focus

1. **Exercício com um treino só, ou sem treino no período.** Um treino: um ponto e uma barra no centro, sem linha, "primeiro registro" no lugar da diferença, "primeiro treino do período" nos números, nenhum resumo por posição, nada dividido por zero. Período vazio com treinos mais antigos: "Nenhum treino neste período", e o exportar ainda oferece "Todo o histórico". Testes nas tarefas 3, 4, 5, 11, 15 e 17.
2. **Treino sem horários reais.** Lançado em data passada, todas as séries têm a mesma hora: a posição sai da ordem da lista, a análise mostra "–" e "horário não informado", o histórico não inventa duração. Testes nas tarefas 2, 8, 12 e 13.
3. **Exercício feito em muitas posições, ou duas vezes no mesmo treino.** Empate na posição de sempre vai para a mais recente; três posições dão três cartões de resumo; "mesma posição" pula os treinos de outra posição e diz "primeira vez nesta posição"; o mesmo exercício duas vezes num treino vira um treino só, na primeira posição. Testes nas tarefas 2, 3, 4 e 9.
4. **Séries das duas medidas, carga 0 e trabalho 0.** Séries por tempo nunca entram no trabalho; um exercício com as duas medidas mostra a escolha "Repetições | Tempo"; peso do corpo (carga 0) dá `"0 kg"`, barras sem altura, escalas válidas e nenhuma média `NaN`. Testes nas tarefas 1, 2, 3, 4, 5, 11 e 15.
5. **Texto livre no CSV e nomes compridos.** Ficha, variação ou exercício com ponto e vírgula, aspas, quebra de linha ou acento sai certo na planilha (campo entre aspas, aspas dobradas, UTF-8 com BOM); o nome do arquivo sai sem acento nem símbolo; o nome comprido quebra em duas linhas com reticências, e a etiqueta do grupo desce quando não cabe ao lado. Testes nas tarefas 6, 14, 15 e 17.

---

## File Structure

```text
src/domain/analysis/
  work.ts               trabalho de séries, formato, frase de comparação com a vez anterior
  position.ts           posição de cada exercício no treino, posição de sempre, textos ("1º", "mudou de 3º para 1º")
  workoutBreakdown.ts   trabalho de um treino: total, por exercício (na ordem feita) e por grupo
  history.ts            histórico agrupado por mês
  period.ts             1 mês, 3 meses, 6 meses, tudo
  evolution.ts          sessões de um exercício, pontos por medida, marcas dos gráficos, textos
  comparison.ts         visão dos números: diferenças nos dois modos, resumo por posição
  chartScale.ts         marcas dos eixos, posições, rótulos dos meses
  csv.ts                linhas, texto do arquivo, nome do arquivo
  simulator.ts          combinações e frase da diferença
src/domain/dates.ts               + formatIsoDayMonth
src/domain/planning/calendar.ts   + addMonths (sai de useCalendar.ts), MONTH_ABBREVIATIONS exportado
src/db/repositories/workoutQueries.ts   + listWorkoutHistory
src/db/repositories/analysisQueries.ts  getWorkoutAnalysis, listExerciseSessions, listAnalysisExercises, getLastRepsSession
src/domain/analysis/testing/benchSessions.ts   `bench`: as oito sessões de Supino reto da tela 30 (só testes)
src/testing/analysisFixtures.ts   finishTestWorkout: um treino feito e encerrado, série a série
src/features/workout/WorkoutTopBar.tsx   TopBarIconButton + disabled
src/features/exercises/HighlightedName.tsx   + numberOfLines
src/features/exercises/pickerResult.ts, ExercisePickerScreen.tsx   + title opcional do seletor
src/ui/PlaceholderScreen.tsx (+ teste)   apagado: a aba Análises era o último uso
src/theme/tokens.ts       + accentSurface
src/ui/Icon.tsx           + chart-line, list, download
src/ui/DiffTriangle.tsx   o triângulo de LastTimeRow, compartilhado
src/ui/AppText.tsx        + onTextLayout
src/ui/Segmented.tsx      + compact
src/features/workout/StatusMark.tsx    a marca "concluído" / "não concluído", saída de DayView
src/features/analysis/
  AnalysisScreen.tsx                           a aba, com o seletor Treinos | Exercícios | Simulador
  HistorySection.tsx, HistoryRow.tsx, useHistory.ts
  ExercisesSection.tsx, AnalysisExerciseRow.tsx, tagPlacement.ts, useAnalysisExercises.ts
  SimulatorSection.tsx, CombinationCard.tsx, useSimulator.ts
  WorkoutAnalysisScreen.tsx, WorkBarRow.tsx
  ExerciseEvolutionScreen.tsx, useEvolution.ts, ChartsView.tsx, NumbersView.tsx,
  NumberBlock.tsx, PositionSummary.tsx, ViewSwitch.tsx, PositionChip.tsx, DiffValue.tsx
  charts/LineChart.tsx, charts/BarChart.tsx, charts/chartFrame.ts
  ExportSheet.tsx, shareCsv.ts
  EmptyState.tsx
app/analysis/workout/[id].tsx     análise de um treino
app/analysis/exercise/[id].tsx    evolução de um exercício
```

`app/analysis/...` convive com a aba `app/(tabs)/analysis.tsx` como `app/exercises/[id].tsx` já convive com `app/(tabs)/exercises.tsx`. A lista separada de treinos não concluídos (`IncompleteWorkoutsScreen`, aberta pelo aviso da tela Hoje) fica como está.

---

## Parte A: regras puras

### Task 1: Trabalho

Desenho geral, 5.6 ("Trabalho"); tela `09`, quadro 2, e `15`, quadro 5 (as frases de comparação).

**Files:**

- Create: `src/domain/analysis/work.ts`
- Test: `src/domain/analysis/work.test.ts`

**Interfaces:**

- Consumes: `SetKind` de `src/domain/workouts/types.ts`; `Measure` de `src/domain/measure.ts`; `TitleSource`, `hasCustomVariationName` de `src/domain/workouts/titles.ts`; `SHORT_LABEL_PATTERN` de `src/domain/routines/recurrence.ts`.
- Produces:

```ts
/** Work is kept in gram-reps (load in grams × reps) and only rounded when shown. */
export type WorkCandidate = {
  kind: SetKind;
  measure: Measure;
  loadGrams: number | null;
  reps: number | null;
  completedAt: number | null;
};
export function setWork(loadGrams: number, reps: number): number;
/** Done work sets measured by reps; warm-up, pending and timed sets give 0. */
export function setsWork(sets: readonly WorkCandidate[]): number;
export function formatWorkNumber(work: number): string; // "1.840" (axis labels)
export function formatWork(work: number): string; // "1.840 kg"
export function compareWorkText(current: number, previous: number | null, source: TitleSource): string;
```

Regras:

- `formatWorkNumber`: quilos arredondados ao inteiro mais próximo (`Math.round(work / 1000)`), ponto a cada três algarismos, sem `Intl`.
- `compareWorkText` compara os quilos já arredondados. Quando o rótulo é o automático, a ficha se chama "Ficha X" (`SHORT_LABEL_PATTERN`) e tem mais de uma variação, fala do rótulo, como a tela 09: `"214 kg a mais que na A1 anterior"`, `"214 kg a menos que na A1 anterior"`, `"igual à A1 anterior"`, `"primeira vez da B2"`. Nos outros casos (nome próprio, ficha de uma variação, ficha com outro nome, cujo rótulo é só um número), fala da vez anterior: `"214 kg a mais que na vez anterior"`, `"… a menos que na vez anterior"`, `"igual à vez anterior"`, e `"primeira vez desta variação"` (ou `"primeira vez desta ficha"` com uma variação só).

- [ ] **Step 1: Escrever os testes que falham**

```ts
const a1 = { routineName: 'Ficha A', variationIndex: 0, variationLabel: 'A1', variationCount: 2 };
const b2 = { routineName: 'Ficha B', variationIndex: 1, variationLabel: 'B2', variationCount: 2 };
const named = { routineName: 'Ficha A', variationIndex: 0, variationLabel: 'Foco peito', variationCount: 2 };
const single = { routineName: 'Ficha C', variationIndex: 0, variationLabel: 'C', variationCount: 1 };
const other = { routineName: 'Peito e costas', variationIndex: 0, variationLabel: '1', variationCount: 2 };
const done = (kind: SetKind, loadGrams: number, reps: number) =>
  ({ kind, measure: 'reps', loadGrams, reps, completedAt: 1 }) as const;

// the spec's example: 80 × 8, 80 × 8, 80 × 7 → 1.840 kg
expect(formatWork(setsWork([done('work', 80000, 8), done('work', 80000, 8), done('work', 80000, 7)]))).toBe('1.840 kg');
expect(setWork(62500, 7)).toBe(437500);
expect(formatWork(437500)).toBe('438 kg');
expect(formatWork(0)).toBe('0 kg'); // Review Focus 4
expect(formatWork(12345000)).toBe('12.345 kg');
expect(formatWork(1234567000)).toBe('1.234.567 kg');
expect(formatWorkNumber(1400000)).toBe('1.400');
it('leaves warm-up, pending and timed sets out of the work'); // warm-up 40×12, pending work, time 10 kg × 50 s → 0
it('gives zero for a bodyweight set'); // done('work', 0, 15) → 0
expect(compareWorkText(5634000, 5420000, a1)).toBe('214 kg a mais que na A1 anterior');
expect(compareWorkText(5420000, 5634000, a1)).toBe('214 kg a menos que na A1 anterior');
expect(compareWorkText(5634000, 5634400, a1)).toBe('igual à A1 anterior'); // same after rounding
expect(compareWorkText(1960000, null, b2)).toBe('primeira vez da B2');
expect(compareWorkText(5634000, 5420000, named)).toBe('214 kg a mais que na vez anterior');
expect(compareWorkText(5634000, null, named)).toBe('primeira vez desta variação');
expect(compareWorkText(5634000, 5634000, other)).toBe('igual à vez anterior');
expect(compareWorkText(5634000, null, other)).toBe('primeira vez desta variação');
expect(compareWorkText(5634000, null, single)).toBe('primeira vez desta ficha');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/work.test.ts`. Expected: FAIL, módulo não encontrado.

- [ ] **Step 3: Implementar `work.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis
git commit -m "feat: add the work calculation and its comparison wording"
```

### Task 2: Posição no treino e trabalho de um treino

Desenho das análises, "A posição" e "O que já estava desenhado e muda" (a análise de um treino na ordem feita; séries por tempo fora da soma, com uma linha que diz isso).

**Files:**

- Create: `src/domain/analysis/position.ts`, `src/domain/analysis/workoutBreakdown.ts`
- Test: `src/domain/analysis/position.test.ts`, `src/domain/analysis/workoutBreakdown.test.ts`

**Interfaces:**

- Consumes: `setsWork` (tarefa 1); `Workout`, `WorkoutExercise` de `src/domain/workouts/types.ts`; `isDone` de `src/domain/workouts/progress.ts`.
- Produces:

```ts
// position.ts
export type PositionInput = { key: string; listPosition: number; firstDoneAt: number | null };
/** 1-based order the exercises were done in; items with no done set get none. */
export function exercisePositions(items: readonly PositionInput[], pastEntry: boolean): Map<string, number>;
export function firstDoneAt(sets: readonly { completedAt: number | null }[]): number | null;
export function ordinal(position: number): string; // "1º"
export function positionChangeText(from: number, to: number): string; // "mudou de 3º para 1º"
/** The most frequent position; a tie goes to the one of the most recent item. Input oldest first. */
export function usualPosition(positions: readonly number[]): number | null;
export function outsideLegend(usual: number): string; // "fora do 1º, a posição de sempre"

// workoutBreakdown.ts
export type ExerciseWork = {
  id: string; // workout exercise id
  name: string;
  groupName: string;
  work: number;
  /** Total seconds of its done work sets by time; null when it has none. */
  timedSeconds: number | null;
};
export type WorkoutBreakdown = {
  work: number;
  byExercise: ExerciseWork[];
  byGroup: { group: string; work: number }[];
  hasTimedSets: boolean; // some done set by time
};
export function workoutBreakdown(workout: Pick<Workout, 'pastEntry' | 'exercises'>): WorkoutBreakdown;
```

Regras:

- `exercisePositions`: só os itens com `firstDoneAt !== null`; ordem por `firstDoneAt` e, no empate, por `listPosition`; com `pastEntry`, só por `listPosition`. Um exercício pulado que tem série feita conta (ver perguntas em aberto).
- `firstDoneAt`: o menor `completedAt` não nulo; `null` sem série feita.
- `workoutBreakdown.byExercise`: primeiro os exercícios com série feita, na ordem de `exercisePositions`; depois os sem série feita, na ordem da lista (aparecem com 0 kg, como a tela 15, quadro 5). `byGroup`: um item por grupo, na ordem em que aparece em `byExercise`, somando o trabalho; um grupo em que todos os exercícios só têm séries por tempo (feitas ou não) fica de fora.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// position.test.ts
const item = (key: string, listPosition: number, firstDoneAt: number | null) => ({ key, listPosition, firstDoneAt });
expect(exercisePositions([item('a', 0, 1000), item('b', 1, 500), item('c', 2, null), item('d', 3, 2000)], false))
  .toEqual(new Map([['b', 1], ['a', 2], ['d', 3]]));
expect(exercisePositions([item('a', 0, 900), item('b', 1, 900)], false)).toEqual(new Map([['a', 1], ['b', 2]]));
// Review Focus 2: a past-day workout stamps every set alike, and its list order wins
expect(exercisePositions([item('a', 0, 9000), item('b', 1, 1000)], true)).toEqual(new Map([['a', 1], ['b', 2]]));
expect(firstDoneAt([{ completedAt: null }, { completedAt: 700 }, { completedAt: 300 }])).toBe(300);
expect(firstDoneAt([{ completedAt: null }])).toBeNull();
expect(ordinal(3)).toBe('3º');
expect(positionChangeText(3, 1)).toBe('mudou de 3º para 1º');
expect(usualPosition([1, 1, 3, 1, 3])).toBe(1);
expect(usualPosition([3, 1])).toBe(1); // Review Focus 3: tie → most recent
expect(usualPosition([1, 3])).toBe(3);
expect(usualPosition([1, 3, 3, 1])).toBe(1);
expect(usualPosition([])).toBeNull();
expect(outsideLegend(1)).toBe('fora do 1º, a posição de sempre');

// workoutBreakdown.test.ts — exercises built with a local helper over WorkoutExercise
it('lists the exercises in the order they were done, then the ones with nothing done');
// list: Leg press (first set at 18:30), Remada (18:20), Rosca (nothing done) → Remada, Leg press, Rosca
it('keeps the list order for a workout launched for a past day'); // Review Focus 2
it('sums the work per exercise and per group, in order of first appearance');
// Remada 1.250 kg + Puxada 1.150 kg → Costas 2.400 kg, the mockup 09 numbers
it('shows the total time of a timed exercise, keeps it out of the work and leaves a timed-only group out');
// Prancha (Abdômen) 50 s + 45 s → timedSeconds 95, work 0, no "Abdômen" in byGroup, hasTimedSets true
it('counts the reps sets of an exercise that also has timed sets'); // Review Focus 4
it('gives zero work, and no NaN anywhere, when every load is zero'); // Review Focus 4
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar `position.ts` e `workoutBreakdown.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis
git commit -m "feat: add the order exercises were done in and the work of a workout"
```

### Task 3: Período e evolução de um exercício

Desenho das análises, "Evolução de um exercício", "Visão dos gráficos" e "Exercício por tempo"; tela `32`, terceira fileira, quadro 3; tela `15`, quadro 4 ("primeiro registro").

**Files:**

- Create: `src/domain/analysis/period.ts`, `src/domain/analysis/evolution.ts`, `src/domain/analysis/history.ts`, `src/domain/analysis/testing/benchSessions.ts` (a sequência `bench` dos testes abaixo, reaproveitada nas tarefas 4 e 6)
- Modify: `src/domain/planning/calendar.ts` (recebe `addMonths`, exporta `MONTH_ABBREVIATIONS`), `src/features/calendar/useCalendar.ts` (passa a importar `addMonths`), `src/domain/dates.ts` (+ `formatIsoDayMonth`)
- Test: `src/domain/analysis/period.test.ts`, `evolution.test.ts`, `history.test.ts`, `src/domain/planning/calendar.test.ts`, `src/domain/dates.test.ts`

**Interfaces:**

- Consumes: `ordinal`, `outsideLegend` (tarefa 2); `setWork`, `setsWork`, `formatWork` (tarefa 1); `formatLoad`; `formatSetTime`; `formatMonthTitle`.
- Produces:

```ts
// calendar.ts — moved from useCalendar.ts, unchanged
export function addMonths(iso: string, delta: number): string;
export const MONTH_ABBREVIATIONS: readonly string[]; // 'jan.' … 'dez.'
// dates.ts
export function formatIsoDayMonth(iso: string): string; // "26/11"

// period.ts
export type Period = '1m' | '3m' | '6m' | 'all';
export const PERIOD_OPTIONS: { value: Period; label: string }[]; // "1 mês", "3 meses", "6 meses", "Tudo"
export function periodStart(period: Period, today: string): string | null; // null for 'all'
export function inPeriod(date: string, period: Period, today: string): boolean;

// history.ts
export function groupHistoryByMonth<T extends { date: string }>(items: readonly T[]): { title: string; items: T[] }[];

// evolution.ts
export type SessionSet = {
  kind: SetKind; measure: Measure; loadGrams: number; reps: number | null; seconds: number | null; completedAt: number;
};
/** One ended workout with at least one done set of the exercise. */
export type ExerciseSession = {
  workoutId: string;
  date: string; // yyyy-mm-dd
  startedAt: number;
  title: string; // workoutTitle: "Ficha A, Foco peito"
  routineName: string;
  variationLabel: string;
  position: number; // 1-based, the order it was done in
  sets: SessionSet[]; // its done sets, warm-up included, in list order
};
/** A session seen through one measure: reps (load and work) or time. */
export type EvolutionPoint = {
  workoutId: string; date: string; title: string; position: number;
  maxValue: number; // reps: heaviest load in grams; time: longest set in seconds
  companion: number; // reps: reps of that heaviest set; time: load in grams of that longest set
  total: number; // reps: work in gram-reps; time: total seconds
  workSets: SessionSet[]; // its done work sets of that measure, in order
};
export function heaviestSet<T extends { loadGrams: number; reps: number | null }>(sets: readonly T[]): T | null;
export function longestSet<T extends { loadGrams: number; seconds: number | null }>(sets: readonly T[]): T | null;
export function measuresIn(sessions: readonly ExerciseSession[]): Measure[]; // 'reps' before 'time'
export function evolutionPoints(sessions: readonly ExerciseSession[], measure: Measure): EvolutionPoint[];
export function positionChanges(points: readonly EvolutionPoint[]): (number | null)[]; // the previous position when it changed
export function describeChange(points: readonly EvolutionPoint[], period: Period, measure: Measure): string;
export function formatMax(value: number, measure: Measure): string; // "75 kg" | "50 s"
export function formatTotal(value: number, measure: Measure): string; // "1.300 kg" | "1 min 35 s"
export function setsLine(sets: readonly SessionSet[]): string; // "70 × 10, 75 × 8" | "50 s, 10 kg × 45 s"
export const CHART_TITLES: Record<Measure, { max: string; total: string; totalPrefix: string }>;
// reps: "Maior carga por treino", "Trabalho por treino", "trabalho"; time: "Maior tempo por treino", "Tempo total por treino", "total"
export type ChartMark = { value: number; hollow: boolean; label: string; spoken: string };
export function chartMarks(points: readonly EvolutionPoint[], measure: Measure, chart: 'max' | 'total', usual: number | null): ChartMark[];
```

Regras:

- `periodStart`: o mesmo dia 1, 3 ou 6 meses antes de `today`, pelo `addMonths` do calendário (dia que não existe cai no último do mês). `inPeriod`: `date >= periodStart`; sempre verdadeiro com `'all'`.
- `heaviestSet`: maior carga; empate, mais repetições; empate, a primeira. `longestSet`: mais segundos; empate, mais carga; empate, a primeira. Sem séries, `null`.
- `evolutionPoints`: do mais antigo para o mais novo, um ponto por sessão que tem pelo menos uma série de **trabalho** feita naquela medida; uma sessão só de aquecimento fica de fora dos gráficos e dos números (mas entra no CSV e em "N treinos").
- `positionChanges[i]`: a posição do ponto `i − 1` quando ela é diferente da do ponto `i`; `null` no primeiro ponto e quando é igual. Só dentro dos pontos dados (o período).
- `describeChange`, último contra primeiro ponto: `"5 kg a mais em 3 meses"`, `"2,5 kg a menos em 1 mês"`, `"mesma carga em 6 meses"`, `"5 kg a mais desde o início"` com `'all'`; por tempo `"5 s a mais em 3 meses"`, `"mesmo tempo em 3 meses"`; um ponto, `"primeiro registro"`; nenhum, `""`.
- `setsLine`: série por repetições `"70 × 10"` (carga sem unidade, como as telas); por tempo `"50 s"`, ou `"10 kg × 50 s"` com carga.
- `chartMarks`: `value` = `maxValue` ou `total`; `hollow` quando `usual !== null` e a posição é outra; `label` = `"26/11: 75 kg"` (ou `"26/11: 1.300 kg"`, `"26/11: 50 s"`, `"26/11: 1 min 35 s"`); `spoken` = `label`, mais `", feito em 3º, fora da posição de sempre"` quando vazado.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// period.test.ts
expect(periodStart('3m', '2026-12-01')).toBe('2026-09-01');
expect(periodStart('1m', '2026-03-31')).toBe('2026-02-28');
expect(periodStart('all', '2026-12-01')).toBeNull();
expect(inPeriod('2026-09-01', '3m', '2026-12-01')).toBe(true);
expect(inPeriod('2026-08-31', '3m', '2026-12-01')).toBe(false);
// calendar.test.ts and dates.test.ts
expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
expect(formatIsoDayMonth('2026-11-26')).toBe('26/11');
// history.test.ts
expect(groupHistoryByMonth([{ date: '2026-11-28' }, { date: '2026-11-02' }, { date: '2026-10-30' }]).map((m) => m.title))
  .toEqual(['novembro de 2026', 'outubro de 2026']);

// evolution.test.ts — `bench` (testing/benchSessions.ts) is mockup 30's eight Supino reto sessions of
// "Ficha A", variation label "Foco peito", oldest first:
// 29/09 1º 65×10, 70×8 · 06/10 1º 65×10, 70×9 · 13/10 1º 70×10, 72,5×6 · 20/10 3º 62,5×10, 67,5×6 ·
// 03/11 1º 70×10, 72,5×8 · 11/11 1º 70×10, 75×7 · 18/11 3º 65×10, 70×6 · 26/11 1º 70×10, 75×8,
// each with a warm-up 40×12 first
const points = evolutionPoints(bench, 'reps');
expect(points.map((p) => p.total / 1000)).toEqual([1210, 1280, 1135, 1030, 1280, 1225, 1070, 1300]);
expect(points[7]).toMatchObject({ maxValue: 75000, companion: 8, position: 1, title: 'Ficha A, Foco peito' });
expect(positionChanges(points)).toEqual([null, null, null, 1, 3, null, 1, 3]);
expect(describeChange(points, '3m', 'reps')).toBe('5 kg a mais em 3 meses');
expect(describeChange(points.slice(0, 1), '3m', 'reps')).toBe('primeiro registro'); // Review Focus 1
expect(describeChange([], '3m', 'reps')).toBe('');
it('says less, the same and since the beginning'); // '2,5 kg a menos em 1 mês', 'mesma carga em 6 meses', '… desde o início'
expect(heaviestSet([{ loadGrams: 65000, reps: 8 }, { loadGrams: 65000, reps: 10 }])).toEqual({ loadGrams: 65000, reps: 10 });
expect(longestSet([{ loadGrams: 0, seconds: 50 }, { loadGrams: 5000, seconds: 50 }])).toEqual({ loadGrams: 5000, seconds: 50 });
expect(setsLine(points[7].workSets)).toBe('70 × 10, 75 × 8');
it('leaves a warm-up-only session out of the points');
// Review Focus 4: a session with reps sets and timed sets appears in both measures
it('gives the time points of a plank: longest set, its load and the total time');
// 50 s, 45 s and 10 kg × 40 s → maxValue 50, companion 0, total 135; after an earlier plank session
// whose longest set was 45 s, describeChange of the two points → '5 s a mais em 3 meses'
expect(measuresIn(mixed)).toEqual(['reps', 'time']);
it('keeps a bodyweight session at 0 kg and 0 work'); // Review Focus 4
expect(chartMarks(points, 'reps', 'max', 1)[6]).toEqual({
  value: 70000, hollow: true, label: '18/11: 70 kg', spoken: '18/11: 70 kg, feito em 3º, fora da posição de sempre',
});
expect(chartMarks(points, 'reps', 'total', 1)[7]).toMatchObject({ hollow: false, label: '26/11: 1.300 kg' });
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain`. Expected: FAIL.

- [ ] **Step 3: Implementar**, movendo `addMonths` de `useCalendar.ts` para `calendar.ts` sem mudar o corpo.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain src/features/calendar && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add periods and the evolution of an exercise"
```

### Task 4: Visão dos números: diferenças e resumo por posição

Desenho das análises, "Visão dos números"; tela `30`, quadros 2, 3 e 4.

**Files:**

- Create: `src/domain/analysis/comparison.ts`
- Test: `src/domain/analysis/comparison.test.ts`

**Interfaces:**

- Consumes: `EvolutionPoint`, `positionChanges`, `formatMax`, `formatTotal`, `bench` (tarefa 3); `usualPosition`, `ordinal` (tarefa 2); `formatWork`, `formatWorkNumber` (tarefa 1); `formatLoad`; `formatSetTime`.
- Produces:

```ts
export type CompareMode = 'previous' | 'samePosition';
export type Diff = { direction: 'up' | 'down' | 'same'; text: string; spoken: string }; // same: text "="
export type Value = { text: string; unit: string | null }; // { "75", "kg" }, { "8", null }, { "1 min 35 s", null }
export type NumberRow = {
  workoutId: string;
  date: string;
  position: number;
  changedFrom: number | null;
  values: [Value, Value, Value];
  diffs: [Diff, Diff, Diff] | null;
  note: string | null; // "primeiro treino do período" | "primeira vez nesta posição"
};
export const NUMBER_HEADERS: Record<Measure, [string, string, string]>;
// reps: ['maior carga', 'reps', 'trabalho']; time: ['maior tempo', 'carga', 'tempo total']
export const SUMMARY_HEADERS: Record<Measure, [string, string, string]>;
// reps: ['carga média', 'reps médias', 'trabalho médio']; time: ['tempo médio', 'carga média', 'total médio']
/** Newest first; `points` oldest first, already in the period. */
export function numberRows(points: readonly EvolutionPoint[], measure: Measure, mode: CompareMode): NumberRow[];
export type PositionCard = {
  position: number; title: string; countText: string; // "1º do treino", "6 treinos" | "1 treino"
  usual: boolean; values: [Value, Value, Value]; diffs: [Diff, Diff, Diff] | null;
};
/** Null when the period has a single position. */
export function positionSummary(points: readonly EvolutionPoint[], measure: Measure): { cards: PositionCard[]; caption: string } | null;
```

Regras:

- Comparação: `'previous'`, o ponto anterior do período; `'samePosition'`, o último ponto anterior do período com a mesma posição. O ponto mais antigo do período: `diffs: null`, `note: "primeiro treino do período"` nos dois modos. Sem anterior na mesma posição: `diffs: null`, `note: "primeira vez nesta posição"`.
- Diferenças: carga `"5 kg"` (por `formatLoad`), repetições `"1 rep"` / `"2 reps"`, trabalho `"230 kg"` (por `formatWork`), tempo `"5 s"` (por `formatSetTime`); iguais (depois de arredondar ao que se mostra), `{ direction: 'same', text: '=', spoken: 'igual' }`. `spoken`: `"5 kg a mais"`, `"1 repetição a menos"`, `"230 kg a mais"`, `"5 segundos a mais"`.
- `values` por repetições: `{ formatLoad(max), 'kg' }`, `{ String(reps), null }`, `{ formatWorkNumber(total), 'kg' }`; por tempo: `{ formatSetTime(max), null }`, `{ formatLoad(carga), 'kg' }`, `{ formatSetTime(total), null }`.
- Resumo: um cartão por posição do período, a de sempre primeiro e as outras em ordem crescente. Médias: carga em gramas arredondada a 100 g; repetições com uma casa, sem ",0" (`"7,7"`, `"6"`); trabalho por `formatWorkNumber`, com a unidade à parte como em `values` (`{ "1.238", "kg" }`); tempos em segundos inteiros. Diferenças dos cartões que não são a de sempre: entre as médias sem arredondar, arredondadas só ao mostrar (repetições com uma casa: `"1,7 reps"`). Legenda: com uma outra posição, `"Diferenças do 3º em relação ao 1º, a posição de sempre."`; com mais, `"Diferenças em relação ao 1º, a posição de sempre."`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// `bench` from src/domain/analysis/testing/benchSessions.ts (Task 3)
const points = evolutionPoints(bench, 'reps');
const previous = numberRows(points, 'reps', 'previous');
expect(previous[0]).toMatchObject({
  date: '2026-11-26', position: 1, changedFrom: 3, note: null,
  values: [{ text: '75', unit: 'kg' }, { text: '8', unit: null }, { text: '1.300', unit: 'kg' }],
});
expect(previous[0].diffs?.map((d) => [d.direction, d.text])).toEqual([['up', '5 kg'], ['up', '2 reps'], ['up', '230 kg']]);
expect(previous[1].diffs?.map((d) => d.text)).toEqual(['5 kg', '1 rep', '155 kg']); // 18/11, all down
expect(previous[4].diffs?.map((d) => d.text)).toEqual(['5 kg', '=', '105 kg']); // 20/10
expect(previous[7]).toMatchObject({ diffs: null, note: 'primeiro treino do período' });
const same = numberRows(points, 'reps', 'samePosition');
expect(same[0].diffs?.map((d) => [d.direction, d.text])).toEqual([['same', '='], ['up', '1 rep'], ['up', '75 kg']]);
expect(same[1].diffs?.map((d) => d.text)).toEqual(['2,5 kg', '=', '40 kg']); // 18/11 against 20/10
expect(same[4]).toMatchObject({ diffs: null, note: 'primeira vez nesta posição' }); // Review Focus 3
expect(same[7]).toMatchObject({ diffs: null, note: 'primeiro treino do período' });
expect(numberRows(points.slice(0, 1), 'reps', 'previous')).toHaveLength(1); // Review Focus 1
const summary = positionSummary(points, 'reps');
expect(summary?.cards.map((c) => [c.title, c.countText, c.values.map((v) => v.text)])).toEqual([
  ['1º do treino', '6 treinos', ['72,5', '7,7', '1.238']],
  ['3º do treino', '2 treinos', ['68,8', '6', '1.050']],
]);
expect(summary?.cards[1].diffs?.map((d) => [d.direction, d.text])).toEqual([['down', '3,7 kg'], ['down', '1,7 reps'], ['down', '188 kg']]);
expect(summary?.caption).toBe('Diferenças do 3º em relação ao 1º, a posição de sempre.');
expect(positionSummary(points.filter((p) => p.position === 1), 'reps')).toBeNull();
it('makes one card per position, the usual one first, for three positions'); // Review Focus 3
it('averages zero loads without NaN'); // Review Focus 4
it('compares timed points by longest time, load and total time');
// values '50 s', '0 kg', '2 min 15 s'; a 5-second gain is '5 s', spoken '5 segundos a mais'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/comparison.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar `comparison.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis
git commit -m "feat: add the differences and the summary per position of the numbers view"
```

### Task 5: Escalas dos gráficos

Tela `32`, terceira fileira, quadro 3 (eixos 60 / 70 / 80 e 0 / 700 / 1.400; meses "set", "out", "nov").

**Files:**

- Create: `src/domain/analysis/chartScale.ts`
- Test: `src/domain/analysis/chartScale.test.ts`

**Interfaces:**

- Consumes: `MONTH_ABBREVIATIONS` (tarefa 3).
- Produces:

```ts
export function loadTicks(valuesGrams: readonly number[]): number[]; // three, in grams
export function secondsTicks(values: readonly number[]): number[]; // three, in seconds (time line)
export function workTicks(values: readonly number[]): number[]; // [0, half, top], in gram-reps
export function totalSecondsTicks(values: readonly number[]): number[]; // [0, half, top], in seconds
export function xPositions(count: number, left: number, right: number): number[];
export function yPosition(value: number, ticks: readonly number[], top: number, bottom: number): number;
export function monthLabels(dates: readonly string[]): (string | null)[];
```

Regras:

- Linha (`loadTicks`, `secondsTicks`): o menor passo da lista (`[2500, 5000, 10000, 20000, 50000, 100000, 200000, 500000]` g; `[5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600]` s) em que, com `base` = o maior múltiplo do passo **abaixo** do menor valor, estritamente menor que ele (0 quando o menor valor é 0 ou não passa do passo; 60 kg com passo de 2,5 kg dá 57,5), o topo `base + 2 × passo` fica **acima** do maior valor, estritamente maior; devolve `[base, base + passo, base + 2 × passo]`. Assim o ponto mais alto nunca encosta na linha de cima, onde fica a etiqueta. Nenhum passo serve: o último. Sem valores, `[]`.
- Barras (`workTicks`, `totalSecondsTicks`): o topo é o maior valor arredondado para cima num múltiplo de `max(2 × 10^(algarismos − 2), mínimo)` da unidade (quilos para o trabalho, segundos para o tempo; "algarismos" da parte inteira), com o múltiplo mínimo de 2 kg ou 10 s (5 kg → topo 6 kg; 25 s → topo 30 s); devolve `[0, topo / 2, topo]` na unidade de entrada. Todos zero: `[0]`. Sem valores, `[]`.
- `xPositions`: espaçados por igual de `left` a `right`; um só, no meio; nenhum, `[]`.
- `yPosition`: proporcional entre a primeira marca (`bottom`) e a última (`top`); com uma marca só, `bottom`.
- `monthLabels`: a abreviação sem ponto (`"set"`) no primeiro ponto de cada mês, `null` nos outros; com mais de 6 rótulos, fica um a cada `Math.ceil(n / 6)`, a partir do primeiro.

- [ ] **Step 1: Escrever os testes que falham**

```ts
expect(loadTicks([70000, 70000, 72500, 67500, 72500, 75000, 70000, 75000])).toEqual([60000, 70000, 80000]); // mockup 32
expect(loadTicks([55000, 57500, 60000, 65000])).toEqual([50000, 60000, 70000]);
expect(loadTicks([60000])).toEqual([57500, 60000, 62500]); // Review Focus 1
expect(loadTicks([0, 0])).toEqual([0, 2500, 5000]); // Review Focus 4
expect(loadTicks([])).toEqual([]);
expect(secondsTicks([45, 50, 60])).toEqual([30, 60, 90]);
expect(workTicks([1300000, 1070000])).toEqual([0, 700000, 1400000]); // mockup 32
expect(workTicks([885000])).toEqual([0, 450000, 900000]);
expect(workTicks([5000])).toEqual([0, 3000, 6000]);
expect(workTicks([0, 0])).toEqual([0]); // Review Focus 4
expect(totalSecondsTicks([95, 165])).toEqual([0, 90, 180]);
expect(totalSecondsTicks([25])).toEqual([0, 15, 30]);
expect(xPositions(3, 40, 268)).toEqual([40, 154, 268]);
expect(xPositions(1, 40, 268)).toEqual([154]);
expect(yPosition(75000, [60000, 70000, 80000], 10, 88)).toBe(29.5); // mockup 32's 26/11 point
expect(yPosition(0, [0], 10, 76)).toBe(76);
expect(monthLabels(['2026-09-29', '2026-10-06', '2026-10-13', '2026-11-03', '2026-11-26'])).toEqual(['set', 'out', null, 'nov', null]);
it('keeps at most six month labels'); // one date per month from Jan to Dec → 'jan', null, 'mar', null, 'mai', …
it('keeps every point inside the ticks, for any set of values');
// loop over 200 generated lists: loads from 0 to 999,9 kg, set times from 1 to 5999 s, totals and work
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/chartScale.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar `chartScale.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis
git commit -m "feat: add the chart scales"
```

### Task 6: O arquivo CSV

Desenho das análises, "Exportar em CSV"; tela `31`, quadro 4.

**Files:**

- Create: `src/domain/analysis/csv.ts`
- Test: `src/domain/analysis/csv.test.ts`

**Interfaces:**

- Consumes: `ExerciseSession`, `bench` (tarefa 3); `formatIsoDate` de `src/domain/dates.ts`; `formatLoad`; `normalizeText` de `src/domain/text.ts`.
- Produces:

```ts
export const CSV_HEADER: readonly string[];
// ['data', 'ficha', 'variacao', 'posicao_no_treino', 'exercicio', 'serie', 'tipo', 'carga_kg', 'repeticoes', 'tempo_s']
/** Header plus one row per done set, newest workout first, sets in list order. */
export function csvTable(sessions: readonly ExerciseSession[], exerciseName: string): string[][];
/** UTF-8 BOM, ";" between fields, CRLF after every row; fields quoted when needed. */
export function toCsv(table: readonly (readonly string[])[]): string;
export function csvFileName(exerciseName: string, today: string): string; // "supino-reto-2026-12-01.csv"
```

Regras:

- Cada linha: `data` `"26/11/2026"`; `ficha` = `routineName`; `variacao` = `variationLabel` gravado no treino (`"Foco peito"`, `"A1"`, `"C"`); `posicao_no_treino` = `position`; `exercicio` = o nome atual; `serie` = 1, 2, 3… entre as séries feitas daquele exercício naquele treino, na ordem da lista; `tipo` `"aquecimento"` ou `"trabalho"`; `carga_kg` por `formatLoad` (`"72,5"`); `repeticoes` e `tempo_s` com o número da medida da série e vazio na outra. Séries não feitas não entram.
- `toCsv`: um campo vai entre aspas quando tem `;`, `"`, `\r` ou `\n`, com as aspas de dentro dobradas. Começa com o BOM, `'\uFEFF'` (as planilhas em português abrem os acentos certo) e termina cada linha com `\r\n`.
- `csvFileName`: `normalizeText` do nome, cada sequência de caracteres fora de `[a-z0-9]` vira um hífen, sem hífen nas pontas; vazio, `"exercicio"`; mais `-<today>.csv`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
const table = csvTable(bench.slice(-1), 'Supino reto'); // the 26/11 session of Task 3's fixture
expect(table[0]).toEqual(['data', 'ficha', 'variacao', 'posicao_no_treino', 'exercicio', 'serie', 'tipo', 'carga_kg', 'repeticoes', 'tempo_s']);
expect(table.slice(1)).toEqual([
  ['26/11/2026', 'Ficha A', 'Foco peito', '1', 'Supino reto', '1', 'aquecimento', '40', '12', ''],
  ['26/11/2026', 'Ficha A', 'Foco peito', '1', 'Supino reto', '2', 'trabalho', '70', '10', ''],
  ['26/11/2026', 'Ficha A', 'Foco peito', '1', 'Supino reto', '3', 'trabalho', '75', '8', ''],
]);
it('lists the newest workout first');
it('writes a timed set with its seconds and no reps'); // ['…', '1', 'trabalho', '0', '', '50']
it('writes 72,5 with a decimal comma');
// Review Focus 5
expect(toCsv([['a;b', 'diz "oi"', 'x'], ['linha\nnova', 'Ação', '']])).toBe(
  '\uFEFF"a;b";"diz ""oi""";x\r\n"linha\nnova";Ação;\r\n',
);
expect(csvFileName('Supino reto', '2026-12-01')).toBe('supino-reto-2026-12-01.csv');
expect(csvFileName('Elevação lateral (máquina) 45°', '2026-12-01')).toBe('elevacao-lateral-maquina-45-2026-12-01.csv');
expect(csvFileName('***', '2026-12-01')).toBe('exercicio-2026-12-01.csv');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/csv.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar `csv.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis
git commit -m "feat: build the CSV of an exercise"
```

### Task 7: Simulador de trabalho

Desenho geral, 5.7 ("Simulador de trabalho"); tela `09`, quadro 3; tela `15`, quadros 1 e 2.

**Files:**

- Create: `src/domain/analysis/simulator.ts`
- Test: `src/domain/analysis/simulator.test.ts`

**Interfaces:**

- Consumes: `setWork`, `formatWork` (tarefa 1); `heaviestSet` (tarefa 3).
- Produces:

```ts
export type Combination = { sets: number; reps: number; loadGrams: number };
export const MIN_COMBINATIONS = 2;
export const MAX_COMBINATIONS = 6;
export const DEFAULT_COMBINATION: Combination; // 1 set, 10 reps, 50 kg
export function combinationLetter(index: number): string; // "A", "B", …
export function combinationWork(c: Combination): number; // sets × reps × load
export function barFraction(list: readonly Combination[], index: number): number; // 0 to 1
export function describeDifference(list: readonly Combination[]): string | null;
export function fromLastSession(sets: readonly { loadGrams: number; reps: number }[]): Combination | null;
```

Regras:

- `barFraction`: o trabalho da combinação sobre o maior da lista; 0 quando o maior é zero.
- `describeDifference` compara a de maior trabalho com a de menor (empate, a de letra mais baixa): `"A combinação A gera 325 kg a mais de trabalho que a B, 58% a mais."`; a porcentagem é sobre a menor, arredondada ao inteiro; menor igual a zero, a frase acaba em `"que a B."`; todas iguais, `"As combinações geram o mesmo trabalho."`; menos de duas, `null`.
- `fromLastSession`: séries = quantas séries de trabalho vieram; carga e repetições da série de `heaviestSet`. Sem séries, `null`.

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
expect(describeDifference([a, { sets: 1, reps: 10, loadGrams: 0 }])).toBe('A combinação A gera 885 kg a mais de trabalho que a B.'); // Review Focus 4
expect(describeDifference([a])).toBeNull();
expect(barFraction([a, b], 1)).toBeCloseTo(560 / 885);
expect(barFraction([{ sets: 1, reps: 10, loadGrams: 0 }, { sets: 1, reps: 5, loadGrams: 0 }], 0)).toBe(0);
expect(fromLastSession([{ loadGrams: 60000, reps: 10 }, { loadGrams: 65000, reps: 8 }, { loadGrams: 65000, reps: 10 }]))
  .toEqual({ sets: 3, reps: 10, loadGrams: 65000 });
expect(fromLastSession([])).toBeNull();
expect(combinationLetter(2)).toBe('C');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/simulator.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar `simulator.ts`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/domain && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis
git commit -m "feat: add the work simulator rules"
```

## Parte B: consultas

### Task 8: Repositório: histórico e análise de um treino

**Files:**

- Create: `src/db/repositories/analysisQueries.ts`, `src/testing/analysisFixtures.ts`
- Modify: `src/db/repositories/workoutQueries.ts` (+ `listWorkoutHistory`, ao lado de `listIncompleteWorkouts`, reaproveitando `toListItems`)
- Test: `src/db/repositories/analysisQueries.test.ts`, `src/db/repositories/workoutQueries.test.ts`

**Interfaces:**

- Consumes: `setsWork` (tarefa 1); `workoutBreakdown`, `WorkoutBreakdown` (tarefa 2); `getWorkout`, `completeSet`, `addCompletedSet`, `SetValues` de `workouts.ts`; `finishWorkout` de `workoutLifecycle.ts`; `WorkoutPlace` de `workoutQueries.ts`; `startTestWorkout`, `launchTestPastWorkout` de `src/testing/workoutFixtures.ts`; `saveTestRoutine`, `seededDb` de `src/testing/routineFixtures.ts`.
- Produces:

```ts
// workoutQueries.ts
export type HistoryFilter = 'all' | 'completed' | 'incomplete';
export type HistoryItem = WorkoutListItem & { work: number };
/** Ended workouts, newest first (by date, then start). The one in progress never appears. */
export function listWorkoutHistory(db: Db, filter: HistoryFilter): HistoryItem[];

// analysisQueries.ts
export type WorkoutAnalysis = WorkoutBreakdown & { workout: Workout; previousWork: number | null };
/** Null for a missing workout and for the one in progress. */
export function getWorkoutAnalysis(db: Db, id: string): WorkoutAnalysis | null;

// analysisFixtures.ts — for tests only
export type DoneExercise = { exercise: string; sets: SetValues[] };
/**
 * Starts a workout of the variation at `start`, does the listed exercises in the listed order
 * (the n-th values go to the n-th set of that exercise, extra values become extra sets), the
 * first set at `start` and each next one a minute after the previous, and ends it. Gives its id.
 * Without `routineId` it saves "Ficha A" first, like `startTestWorkout`: a test with several
 * workouts of one routine passes the same `routineId` to every call.
 */
export function finishTestWorkout(
  db: Db,
  opts: { routineId?: string; variationIndex?: number; start: Date; done: DoneExercise[] },
): string;
```

Regras:

- `listWorkoutHistory`: o trabalho de cada treino por `setsWork` sobre as séries lidas numa consulta só (id do treino, tipo, medida, carga, repetições, `completedAt`) de todos os treinos da lista, sem uma consulta por treino.
- `getWorkoutAnalysis.previousWork`: o trabalho do treino encerrado mais recente da mesma ficha (`routineId`) e mesmo `variationIndex` que fica antes deste no tempo (`date`, depois `startedAt`, a mesma ordem de `WorkoutPlace`); `null` se não há.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// workoutQueries.test.ts
it('lists ended workouts newest first with their work, and leaves the one in progress out');
it('filters completed and incomplete workouts');
it('orders a workout launched for a past day by its date, with timesKnown false'); // Review Focus 2
it('gives zero work to a workout with only timed or bodyweight sets'); // Review Focus 4
// analysisQueries.test.ts
it('analyses a workout: the total, per exercise in the order done and per group');
// done Rosca then Leg press → byExercise names ['Rosca direta com barra', 'Leg press 45°', 'Remada curvada com barra', 'Puxada alta pela frente']
it('compares with the previous workout of the same routine and variation only');
it('has no previous work the first time a variation is done');
it('keeps the list order for a past-day workout whose sets were done afterwards'); // Review Focus 2
it('returns null for a missing workout and for the one in progress');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the workout history and the analysis of a workout"
```

### Task 9: Repositório: sessões de um exercício e lista das análises

**Files:**

- Modify: `src/db/repositories/analysisQueries.ts`
- Test: `src/db/repositories/analysisQueries.test.ts`

**Interfaces:**

- Consumes: `ExerciseSession`, `SessionSet`, `heaviestSet` (tarefa 3); `exercisePositions`, `firstDoneAt` (tarefa 2); `workoutTitle`; `isPastEntry` de `src/domain/workouts/pastEntry.ts`; `finishTestWorkout` (tarefa 8).
- Produces:

```ts
/** Oldest first: every ended workout with at least one done set of the exercise. */
export function listExerciseSessions(db: Db, exerciseId: string): ExerciseSession[];
export type AnalysisExerciseItem = {
  id: string; name: string; groupName: string;
  workoutCount: number; // ended workouts with a done set of it
  lastDate: string; // yyyy-mm-dd of the latest of them
};
/** Exercises with at least one such workout, archived ones too, by normalized name. */
export function listAnalysisExercises(db: Db): AnalysisExerciseItem[];
/** The done work sets by reps of the latest session that has any; null when there is none. */
export function getLastRepsSession(
  db: Db,
  exerciseId: string,
): { date: string; sets: { loadGrams: number; reps: number }[] } | null;
```

Regras:

- `listExerciseSessions` lê em três consultas, sem laço de consultas por treino: os treinos encerrados que têm o exercício; todas as linhas de `workout_exercises` desses treinos (para a posição, que depende dos outros exercícios); as séries feitas delas. A posição vem de `exercisePositions` com `firstDoneAt` de cada linha e `isPastEntry` do treino.
- O mesmo exercício duas vezes num treino (acrescentado de novo no meio do treino) vira uma sessão só: a menor das duas posições e as séries das duas linhas, na ordem das linhas.
- `listAnalysisExercises`: uma consulta agregada (contagem de treinos distintos e maior data) sobre as séries feitas de treinos encerrados.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('gives one session per ended workout, oldest first, with the position it was done in');
it('counts a replaced exercise for the exercise that was really done');
it('keeps the sessions of an archived exercise, under its current name');
it('takes the list order as the position in a past-day workout'); // Review Focus 2
it('merges the same exercise added twice to a workout, at its first position'); // Review Focus 3
it('leaves the workout in progress and exercises with nothing done out');
it('lists the exercises with workouts, with the count and the last date, archived ones included');
// "Rosca direta com barra": workoutCount 2, lastDate '2026-11-26'; an exercise never done is absent
it('gives the work sets of the last session by reps, skipping a timed-only one, or null'); // Review Focus 4
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/analysisQueries.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db
git commit -m "feat: add the sessions of an exercise and the exercise list of the analyses"
```

## Parte C: peças de interface

### Task 10: Peças compartilhadas

Telas `30` (triângulos, chip de posição), `32` terceira fileira quadro 3 (chave de dois ícones, exportar), `09` quadro 2 (barras de trabalho), `15` quadros 3 e 4 (estado vazio).

**Files:**

- Create: `src/ui/DiffTriangle.tsx`, `src/features/workout/StatusMark.tsx`, `src/features/analysis/EmptyState.tsx`, `PositionChip.tsx`, `DiffValue.tsx`, `WorkBarRow.tsx`, `ViewSwitch.tsx`
- Modify: `src/theme/tokens.ts`, `src/ui/Icon.tsx`, `src/ui/AppText.tsx`, `src/ui/Segmented.tsx`, `src/features/workout/LastTimeRow.tsx` (usa `DiffTriangle`), `src/features/calendar/DayView.tsx` (usa `StatusMark`)
- Test: `src/theme/tokens.test.ts`, `src/ui/Icon.test.tsx`, `src/ui/Segmented.test.tsx`, `src/features/analysis/EmptyState.test.tsx`, `PositionChip.test.tsx`, `DiffValue.test.tsx`, `WorkBarRow.test.tsx`, `ViewSwitch.test.tsx`

**Interfaces:**

- Consumes: `Diff` (tarefa 4); `formatWork` (tarefa 1); `formatSetTime`; `ordinal` (tarefa 2).
- Produces:

```ts
// tokens.ts — the tint of a row whose position changed (rgba(242,184,36,.07) over black)
colors.accentSurface // '#110D03'
// Icon.tsx (lucide)
'chart-line': ChartLine, list: List, download: Download
// AppText gains: onTextLayout?: (event: NativeSyntheticEvent<TextLayoutEventData>) => void
// Segmented gains: compact?: boolean  // 11.5 pt text, 5 × 9 padding, sized to its content (mockup 30 "Comparar com")
export function DiffTriangle(props: { direction: 'up' | 'down' }): JSX.Element; // testID diff-up / diff-down, as today
export function StatusMark(props: { tone: 'done' | 'incomplete' | 'planned' | 'absence'; label: string }): JSX.Element;
export function EmptyState(props: { icon: IconName; title: string; message?: string }): JSX.Element;
export function PositionChip(props: { position: number; changed?: boolean }): JSX.Element; // "1º"
export function DiffValue(props: { diff: Diff }): JSX.Element;
export function WorkBarRow(props: { label: string; work: number; fraction: number; timedSeconds?: number | null }): JSX.Element;
export type EvolutionView = 'charts' | 'numbers';
export function ViewSwitch(props: { value: EvolutionView; onChange: (view: EvolutionView) => void }): JSX.Element;
```

Regras:

- `DiffTriangle` e `StatusMark` saem como estão de `LastTimeRow` e `DayView`; os testes de hoje dessas duas telas continuam passando sem mudança.
- `PositionChip`: `ordinal`, 12 pt semibold, altura 24, raio 8, fundo `surface2` (`surface3` quando `changed`), como `.v29-row .p` da tela 29.
- `DiffValue`: `up` e `down` com `DiffTriangle` e o texto na cor do triângulo (`colors.up`, `colors.danger`), 11 pt semibold; `same`, só `"="` em `colors.textFaint`, sem triângulo; `accessibilityLabel` = `diff.spoken`.
- `WorkBarRow`: o rótulo à esquerda e `formatWork(work)` à direita, a barra embaixo com largura proporcional a `fraction`, em `colors.accent`; trabalho zero, o valor em `colors.textFaint` e nenhuma barra. Com `timedSeconds` não nulo e trabalho zero, mostra `formatSetTime(timedSeconds)` no lugar do trabalho, em `colors.textMuted`, sem barra.
- `ViewSwitch`: duas casas de 38 × 38, raio 13, fundo `surface1`; a ligada em `surface3` com o ícone em `colors.text`, a outra com o ícone em `colors.textMuted`; ícones `chart-line` e `list`, tamanho 18; `accessibilityRole="radiogroup"`, cada casa `radio` com `"Gráficos"` e `"Números"`.
- `EmptyState`: ícone de 28 em `colors.textFaint`, título em `heading`, mensagem em `body` `colors.textSecondary`, centralizados.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('adds the tint of a changed row'); // colors.accentSurface === '#110D03'
it('has the chart-line, list and download icons');
it('draws a compact segmented control');
it('shows the title and the message'); // EmptyState
it('writes 3º and darkens the chip of a changed row'); // PositionChip
it('draws an up triangle in green, a down one in red, and a faint "=" for no change, read aloud'); // DiffValue
it('shows the label, the work and a proportional bar'); // WorkBarRow
it('shows "0 kg" and no bar for zero work'); // Review Focus 4
it('shows the total time of a timed exercise and no bar');
it('switches between charts and numbers, with the selected one marked'); // ViewSwitch
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/ui src/theme src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar e mover `DiffTriangle` e `StatusMark`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS (incluindo `LastTimeRow`, `LogSetScreen` e `DayView`).

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the shared pieces of the analysis screens"
```

### Task 11: Os dois gráficos

Tela `32`, terceira fileira, quadro 3 (o SVG de cada gráfico: `viewBox` 280 × 112 da linha, 280 × 94 das barras), e `29`, "Opção A completa" (vazados).

**Files:**

- Create: `src/features/analysis/charts/chartFrame.ts`, `charts/LineChart.tsx`, `charts/BarChart.tsx`
- Test: `charts/LineChart.test.tsx`, `charts/BarChart.test.tsx`

**Interfaces:**

- Consumes: `ChartMark` (tarefa 3); `xPositions`, `yPosition` (tarefa 5); `Svg`, `Line`, `Polyline`, `Circle`, `Path`, `Rect`, `Text as SvgText` de `react-native-svg`.
- Produces:

```ts
// chartFrame.ts — the mockup's geometry, in points
export const AXIS_WIDTH = 28; // the tick labels
export const EDGE = 12; // first and last point from the plot edges
export const LINE_FRAME = { height: 112, top: 10, bottom: 88, monthsY: 106 };
export const BAR_FRAME = { height: 94, top: 10, bottom: 76, monthsY: 90 };
export const DEFAULT_CHART_WIDTH = 320; // until onLayout gives the real one
export type ChartProps = {
  marks: ChartMark[];
  ticks: number[];
  formatTick: (value: number) => string;
  months: (string | null)[];
  selected: number | null;
  onSelect: (index: number | null) => void;
};
// LineChart.tsx
export function LineChart(props: ChartProps): JSX.Element | null;
// BarChart.tsx
export function BarChart(props: ChartProps): JSX.Element | null;
```

Regras:

- A largura vem de `onLayout` do contêiner (`DEFAULT_CHART_WIDTH` até lá). Pontos e barras em `xPositions(n, AXIS_WIDTH + EDGE, width − EDGE)`, as mesmas nos dois gráficos, para os pontos de um ficarem acima das barras do outro.
- Grade: uma linha horizontal `colors.line1` por marca, com o valor de `formatTick` à esquerda (10 pt, `colors.textMuted`); nas barras, a linha de base em `colors.line2`. Meses embaixo, centralizados no ponto.
- **Linha:** `Polyline` de 2 em `colors.text`; pontos de raio 4, cheios em `colors.text` com contorno `colors.background` de 2, vazados (`hollow`) com fundo `colors.background` e contorno `colors.text` de 2; o selecionado com raio 5,5, uma linha vertical tracejada (3 3) em `colors.line3` e, acima, a etiqueta (`Rect` `colors.surface2`, raio 6, altura 21, texto 11 pt `colors.text`) com `mark.label`, mantida dentro da largura.
- **Barras:** largura `min(18, 0,6 × espaço entre pontos)`, cantos de cima com raio 4; cheias em `colors.accent`, vazadas só com contorno `colors.accent` de 1,8; valor zero sem barra. A selecionada leva a mesma etiqueta acima.
- **Toque:** sobre o desenho, um `Pressable` transparente por marca, da altura do gráfico e da largura do espaço entre pontos, com `accessibilityRole="button"`, `accessibilityLabel={mark.spoken}`, `accessibilityState={{ selected }}` e `testID` `line-mark-<i>` / `bar-mark-<i>`. Tocar seleciona; tocar no selecionado tira a seleção (`onSelect(null)`).
- Um ponto: no meio, sem linha. Nenhum: o componente devolve `null`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('gives every mark a touch target labelled with its value, and reports the press'); // "26/11: 75 kg" → onSelect(7)
it('clears the selection on a second press');
it('shows the label of the selected mark only');
it('reads a hollow mark as done outside the usual position');
it('draws one point without a polyline, and nothing without marks'); // Review Focus 1
it('draws a zero bar with no height and keeps its touch target'); // Review Focus 4
it('places the points of both charts at the same x'); // same marks → same left of line-mark-i and bar-mark-i
it('uses the width given by the layout');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis/charts`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/analysis
git commit -m "feat: draw the line and bar charts with react-native-svg"
```

## Parte D: telas

### Task 12: A aba Análises: seletor e histórico de treinos

Tela `32`, primeira fileira, quadro 4 (o histórico com o seletor de três opções); `09`, quadro 1; `15`, quadro 3.

**Files:**

- Create: `src/features/analysis/HistorySection.tsx`, `HistoryRow.tsx`, `useHistory.ts`
- Modify: `src/features/analysis/AnalysisScreen.tsx` (deixa de ser a tela provisória), `src/ui/Screen.test.tsx` (sai o caso `'is what the placeholder tab screens use'`, que renderiza `PlaceholderScreen`; o que ele provava passa para `AnalysisScreen.test.tsx`)
- Delete: `src/ui/PlaceholderScreen.tsx`, `src/ui/PlaceholderScreen.test.tsx` (a aba Análises era o último uso; conferir com `grep -rn PlaceholderScreen src app` antes de apagar)
- Test: `src/features/analysis/AnalysisScreen.test.tsx` (substitui o de hoje), `HistorySection.test.tsx`

**Interfaces:**

- Consumes: `listWorkoutHistory`, `HistoryFilter`, `HistoryItem` (tarefa 8); `groupHistoryByMonth` (tarefa 3); `formatWork` (tarefa 1); `EmptyState` (tarefa 10); `formatMinutes`; `shortWeekday`; `Segmented`, `Chip`, `Screen`; `useReloadOnWorkoutsChanged`.
- Produces:

```ts
export type AnalysisSection = 'workouts' | 'exercises' | 'simulator';
export default function AnalysisScreen(): JSX.Element; // the tab
export function HistorySection(): JSX.Element;
```

Regras:

- `Screen` com `inTab`, como as outras abas. Topo: `"Análises"` (variante `title`) e o `Segmented` `"Treinos" | "Exercícios" | "Simulador"`, abrindo em `"Treinos"`. A escolha fica enquanto a aba vive. As seções `exercises` e `simulator` chegam nas tarefas 14 e 18; até lá, mostram só o nome, e nenhum teste desta tarefa depende desse texto provisório (as tarefas 14 e 18 o trocam sem mexer em `AnalysisScreen.test.tsx`).
- Histórico: os `Chip` `"Todos"`, `"Concluídos"`, `"Não concluídos"`; os treinos agrupados por mês com o título do mês; cada linha (`HistoryRow`): o dia do mês (`number`) e o dia da semana abreviado embaixo; o título (`workoutTitle`, até duas linhas); o relógio com `formatMinutes(durationMs / 1000)`, nada quando `timesKnown` é falso; o aviso `"não concluído"` com o ícone `alert` em `colors.accent` quando for o caso; à direita, o trabalho e a palavra `"trabalho"` embaixo.
- Tocar numa linha abre `/analysis/workout/<id>`.
- Sem treinos: `EmptyState` com o ícone `chart`, `"Nenhum treino por aqui ainda"` e `"Os treinos aparecem aqui depois de encerrados."`. Filtro sem resultado: `"Nenhum treino concluído"` ou `"Nenhum treino não concluído"`, sem a segunda linha.
- Relê no foco e a cada `notifyWorkoutsChanged`; erro de leitura vai para `reportError` (`'Análises'`, `'carregar histórico'`) e a lista fica vazia.
- Com a aba pronta, nenhuma tela usa mais `PlaceholderScreen`: apagar o componente e o seu teste, e tirar de `Screen.test.tsx` o caso que o renderiza (o `inTab` continua coberto pelos casos `'leaves the bottom to the tab bar for a tab screen'` de lá e pelo caso novo de `AnalysisScreen.test.tsx`).

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('opens on the workouts, with the selector of three options');
it('is a tab screen and leaves the bottom to the tab bar'); // screen-safe-area edges bottom 'off', the case moved from Screen.test.tsx
it('groups the workouts by month, newest first, with day, title, duration and work');
it('marks an incomplete workout and shows no duration for one without times'); // Review Focus 2
it('filters completed and incomplete workouts');
it('opens the analysis of the pressed workout'); // router.push('/analysis/workout/<id>')
it('shows the empty state without workouts, and its own text for an empty filter');
it('reads again when a workout changes');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the analysis tab with the workout history"
```

### Task 13: Análise de um treino, e o caminho até ela

Tela `09`, quadro 2; `15`, quadro 5; `04`, visão de dia ("O ícone de gráfico, ao lado do nome da ficha, abre a análise deste treino").

**Files:**

- Create: `src/features/analysis/WorkoutAnalysisScreen.tsx`, `app/analysis/workout/[id].tsx`
- Modify: `src/features/calendar/DayView.tsx` (botão de gráfico ao lado do título de um treino encerrado), `src/features/workout/WorkoutDetailScreen.tsx` (o mesmo botão na barra de cima)
- Test: `src/features/analysis/WorkoutAnalysisScreen.test.tsx`, `src/features/calendar/DayView.test.tsx`, `src/features/workout/WorkoutDetailScreen.test.tsx`

**Interfaces:**

- Consumes: `getWorkoutAnalysis` (tarefa 8); `formatWork`, `compareWorkText` (tarefa 1); `WorkBarRow`, `StatusMark` (tarefa 10); `workoutTitle`; `formatDayTitle`; `formatTime`; `formatMinutes`; `TopBar`, `IconButton`; `TopBarIconButton` de `WorkoutTopBar.tsx`; `reportError`; `useReloadOnWorkoutsChanged`.
- Produces: rota `/analysis/workout/[id]`.

Regras:

- Barra com voltar e `"Análise do treino"`. Título por `workoutTitle` (até duas linhas); `StatusMark` `done` `"concluído"` ou `incomplete` `"não concluído"`; a data por `formatDayTitle(workout.date)` (`"quinta, 26 de novembro"`).
- Cartão "Duração": com `timesKnown`, `formatMinutes(elapsedMs / 1000)` e embaixo `"18:20 a 19:02, previsto 44 min"`; sem, `"–"` e `"horário não informado, previsto 44 min"`.
- Cartão "Trabalho total": `formatWork(work)` e embaixo `compareWorkText(work, previousWork, workout)`.
- "Trabalho por exercício": uma `WorkBarRow` por item de `byExercise` (já na ordem feita), `fraction` = trabalho / maior trabalho da lista (0 quando o maior é 0), `timedSeconds` do item. Com `hasTimedSets`, uma linha embaixo com a frase das Global Constraints: `"Séries por tempo não entram no trabalho (carga × repetições)."`
- "Trabalho por grupo muscular": uma `WorkBarRow` por item de `byGroup`.
- No fim, `"Ver as séries deste treino"`, que abre `router.push({ pathname: '/calendar', params: { view: 'day', date: workout.date } })`.
- Treino inexistente ou em andamento (`getWorkoutAnalysis` devolve `null`): `router.back()`. Erro de leitura: `reportError` (`'Análise do treino'`, `'carregar análise'`). Relê no foco e a cada `notifyWorkoutsChanged`.
- Visão de dia: num treino encerrado, à direita do título, um `IconButton` com o ícone `chart` e o rótulo `"Ver análise deste treino"`, que abre `/analysis/workout/<id>`. O treino em andamento não tem o botão. Treino encerrado (`WorkoutDetailScreen`): o mesmo destino por um `TopBarIconButton` `chart` na barra de cima.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('shows the duration against the estimate and the total work against the previous time');
// the numbers follow from the fixture: Ficha A's A1 done whole by finishTestWorkout from 18:20 (12 sets,
// one a minute; estimate 12 × 60 s + 11 × 60 s of rest) → "11 min", "18:20 a 18:31, previsto 23 min";
// after an earlier A1 with less work → "<n> kg a mais que na A1 anterior"
it('says "primeira vez da B2" with no earlier workout of the variation');
it('lists the work per exercise in the order done and per group, with proportional bars');
it('shows an exercise with nothing done as "0 kg" without a bar');
it('shows a timed exercise with its time and the line about timed sets');
it('handles a workout where every load is zero'); // Review Focus 4
it('shows the incomplete mark and no invented duration for a workout without times'); // Review Focus 2
it('opens the day of the workout in the calendar');
it('goes back for a missing workout');
it('opens the analysis from the chart button of an ended workout, and has none for the one in progress'); // DayView
it('opens the analysis from the top bar of an ended workout'); // WorkoutDetailScreen
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis src/features/calendar src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app src
git commit -m "feat: add the analysis of a workout and open it from the calendar"
```

### Task 14: A aba Análises: lista de exercícios

Tela `32`, primeira fileira, quadro 2, e terceira fileira, quadro 4 (nomes compridos), com a correção do desenho das análises (subitem de "Exercícios:"): a etiqueta do grupo fica ao lado do nome quando cabe; quando não cabe, desce para a linha de "N treinos · última vez em dd/mm", à esquerda do texto; o nome quebra em até duas linhas.

**Files:**

- Create: `src/features/analysis/ExercisesSection.tsx`, `AnalysisExerciseRow.tsx`, `tagPlacement.ts`, `useAnalysisExercises.ts`
- Modify: `src/features/analysis/AnalysisScreen.tsx`, `src/features/exercises/HighlightedName.tsx` (+ `numberOfLines`)
- Test: `src/features/analysis/tagPlacement.test.ts`, `AnalysisExerciseRow.test.tsx`, `ExercisesSection.test.tsx`

**Interfaces:**

- Consumes: `listAnalysisExercises`, `AnalysisExerciseItem` (tarefa 9); `matchesQuery`; `formatIsoDayMonth` (tarefa 3); `SearchField`, `Tag`; `HighlightedName`; `AppText.onTextLayout` (tarefa 10); `EmptyState` (tarefa 10); `reportError`; `useReloadOnWorkoutsChanged`; nos testes, `layoutEvent` de `src/testing/scrollViewProbe.ts`.
- Produces:

```ts
// tagPlacement.ts
export const TAG_GAP = 8; // spacing.sm
/** The tag goes beside the name when the name fits on one line with the gap and the tag after it. */
export function tagFitsBeside(m: { rowWidth: number; nameLineWidths: readonly number[]; tagWidth: number }): boolean;
// AnalysisExerciseRow.tsx
export function AnalysisExerciseRow(props: { item: AnalysisExerciseItem; query: string; onPress: () => void }): JSX.Element;
export function metaText(item: AnalysisExerciseItem): string; // "14 treinos · última vez em 28/11"
// ExercisesSection.tsx
export function ExercisesSection(): JSX.Element;
```

Regras:

- `tagFitsBeside`: `nameLineWidths.length === 1 && nameLineWidths[0] + TAG_GAP + tagWidth <= rowWidth`.
- A decisão é por medida, não por contagem de letras. A linha tem três medidas, todas independentes de onde a etiqueta está: a largura da coluna de texto (`onLayout` do `View` com `testID` `analysis-exercise-text-<id>`), a largura da etiqueta (`onLayout` do `View` em volta da `Tag`, `analysis-exercise-tag-<id>`) e as linhas do nome numa cópia invisível do nome com a largura toda da coluna (`AppText` com `onTextLayout`, posição absoluta, `opacity: 0`, `importantForAccessibility="no-hide-descendants"`, `testID` `analysis-exercise-measure-<id>`). Como a cópia nunca divide a linha com a etiqueta, a medida não muda com a decisão, e a etiqueta não fica pulando. Até as três medidas chegarem, a etiqueta fica ao lado do nome.
- O nome visível: `HighlightedName` com `numberOfLines={2}` (reticências depois disso), na linha `analysis-exercise-title-<id>`; a etiqueta ao lado dele ou no começo da linha `analysis-exercise-meta-<id>`, antes de `metaText` (`"1 treino · última vez em 28/11"` no singular). Seta à direita centralizada; linhas separadas por `colors.line1`, como `ExerciseRow`.
- `ExercisesSection`: `SearchField` `"Buscar exercício"` e a lista filtrada por `matchesQuery([name, groupName], query)`. Tocar abre `/analysis/exercise/<id>`. Sem exercício feito: `EmptyState` `chart`, `"Nenhum exercício feito ainda"` e `"Os exercícios aparecem aqui depois do primeiro treino."`; busca sem resultado: `"Nenhum exercício encontrado"`. Relê no foco e a cada `notifyWorkoutsChanged`; erro de leitura vai para `reportError` (`'Análises'`, `'carregar exercícios'`) e a lista fica vazia.

- [ ] **Step 1: Escrever os testes que falham**

```ts
expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [120], tagWidth: 70 })).toBe(true);
expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [230], tagWidth: 70 })).toBe(false);
expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [300, 40], tagWidth: 70 })).toBe(false);
// Review Focus 5 — fireEvent(getByTestId('analysis-exercise-text-<id>'), 'layout', layoutEvent(0, 300)),
// the same on the tag (70) and fireEvent(measure, 'textLayout', { nativeEvent: { lines: [{ width }] } })
it('puts the group tag beside a name that fits and on the meta line when it does not');
// width 120 → tag within analysis-exercise-title-<id>; width 230 → within analysis-exercise-meta-<id>, before "5 treinos"
it('keeps the name to two lines');
it('writes "14 treinos · última vez em 28/11" and the singular');
it('filters by name or group, ignoring accents, and opens the evolution of the pressed exercise');
it('shows the empty state with no exercise done, and its own text for a search with no match');
it('lists an archived exercise that has workouts');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the exercise list of the analysis tab"
```

### Task 15: Evolução de um exercício: tela e visão dos gráficos

Tela `32`, terceira fileira, quadro 3 ("Proposta B": barra de cima com a chave de dois ícones e o exportar; nome em até duas linhas; etiqueta embaixo), segunda fileira, quadro 6 (corpo da visão dos gráficos); `29`, "Opção A completa"; `15`, quadro 4.

**Files:**

- Create: `src/features/analysis/ExerciseEvolutionScreen.tsx`, `useEvolution.ts`, `ChartsView.tsx`, `app/analysis/exercise/[id].tsx`
- Modify: `src/features/workout/WorkoutTopBar.tsx` (`TopBarIconButton` ganha `disabled?: boolean`: sem toque, ícone em `colors.textFaint`, `accessibilityState={{ selected: active, disabled }}`; os usos de hoje não passam o campo e ficam como estão)
- Test: `src/features/analysis/useEvolution.test.tsx`, `ExerciseEvolutionScreen.test.tsx`

**Interfaces:**

- Consumes: `listExerciseSessions` (tarefa 9); `getExercise` de `exercises.ts`; `Period`, `PERIOD_OPTIONS`, `inPeriod` (tarefa 3); `evolutionPoints`, `measuresIn`, `positionChanges`, `describeChange`, `formatMax`, `formatTotal`, `setsLine`, `chartMarks`, `CHART_TITLES` (tarefa 3); `usualPosition`, `outsideLegend`, `positionChangeText` (tarefa 2); `loadTicks`, `secondsTicks`, `workTicks`, `totalSecondsTicks`, `monthLabels` (tarefa 5); `LineChart`, `BarChart` (tarefa 11); `ViewSwitch`, `EvolutionView`, `PositionChip`, `EmptyState` (tarefa 10); `formatIsoDayMonth` (tarefa 3); `TopBar`, `TopBarIconButton`, `Segmented`, `Tag`; `formatLoad`, `formatWorkNumber`, `formatTableTime`, `todayIsoDate`; `reportError`; `useReloadOnWorkoutsChanged`.
- Produces:

```ts
export type Evolution = {
  exercise: { id: string; name: string; groupName: string; measure: Measure } | null; // null: missing
  sessions: ExerciseSession[]; // all of them, oldest first
  today: string; // yyyy-mm-dd the period counts back from (the `today` argument, else todayIsoDate())
  period: Period; setPeriod(period: Period): void;
  measures: Measure[]; // with work sets in the period; two shows the measure choice
  measure: Measure; setMeasure(measure: Measure): void;
  points: EvolutionPoint[]; // in the period, for the measure, oldest first
  usual: number | null;
  selectedId: string | null; select(workoutId: string | null): void;
  view: EvolutionView; setView(view: EvolutionView): void;
};
export function useEvolution(exerciseId: string, today?: string): Evolution;
export function ChartsView(props: { evolution: Evolution }): JSX.Element;
```

Regras:

- Barra de cima: voltar, `"Evolução"` e, à direita, `ViewSwitch` e o botão de exportar (`TopBarIconButton` `download`, rótulo `"Exportar dados"`; a tarefa 17 liga o toque). Sem lápis.
- O nome na largura toda (`title`, `numberOfLines={2}`, reticências depois); embaixo, a `Tag` do grupo.
- Período (`Segmented` com `PERIOD_OPTIONS`), abrindo em `'3m'`; vale para as duas visões e para o exportar. Logo abaixo, só quando `measures` tem as duas, o `Segmented` `"Repetições" | "Tempo"`. A medida abre na do cadastro (`exercise.measure`) e, se ela não tem pontos no período, na outra.
- Abre na visão dos gráficos (`view` `'charts'`). Até a tarefa 16, a visão `'numbers'` não desenha nada abaixo do período. A seleção começa no treino mais recente do período e volta a ele quando o período ou a medida mudam; selecionar num gráfico seleciona o mesmo treino no outro.
- `ChartsView`, para cada gráfico: o título de `CHART_TITLES` à esquerda e, à direita, o valor do treino mais recente (`formatMax` / `formatTotal`, 24 pt condensado); sob o da linha, `describeChange`; o gráfico com as marcas de `chartMarks(points, measure, 'max' | 'total', usual)` e as escalas (`loadTicks` + `formatLoad`, ou `secondsTicks` + `formatTableTime`; `workTicks` + `formatWorkNumber`, ou `totalSecondsTicks` + `formatTableTime`); embaixo de cada gráfico, só quando há marca vazada, a legenda de `outsideLegend(usual)` com o ponto vazado (linha) ou a barra contornada (barras). Por tempo, embaixo dos gráficos: `"Séries por tempo não entram no trabalho (carga × repetições)."`
- "Treinos com este exercício", do mais novo para o mais antigo, cada um num bloco próprio com 10 de folga para o seguinte: `PositionChip` à esquerda; a data (`formatIsoDayMonth`), o título e, se a posição mudou, `positionChangeText` em `colors.accent`; à direita, `setsLine(workSets)` e `"trabalho 1.300 kg"` (ou `"total 1 min 35 s"`). Bloco com posição mudada: fundo `colors.accentSurface`, raio 10, chip em `changed`. Tocar abre `/analysis/workout/<id>`.
- Exercício sem sessão: período apagado (sem toque), sem gráficos nem lista, `EmptyState` `chart` com `"Este exercício ainda não foi feito"` e `"Os gráficos aparecem depois do primeiro treino com ele."`; o exportar fica desligado. Período sem pontos, com sessões fora dele: `EmptyState` com `"Nenhum treino neste período"`.
- Exercício inexistente: `router.back()`. Relê no foco e a cada `notifyWorkoutsChanged`; erro vai para `reportError` (`'Evolução'`, `'carregar evolução'`).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useEvolution.test.tsx
it('opens on three months, the charts view, the measure of the register and the latest workout selected');
it('changes the period and selects the latest workout again');
it('offers both measures for an exercise with reps and timed sets, and falls back to the one with points'); // Review Focus 4
// ExerciseEvolutionScreen.test.tsx — data from finishTestWorkout on days in November 2026, the clock fixed
// on 2026-12-01 (Global Constraints); "Supino reto" and "Prancha" created with saveExercise
it('shows the name, the group tag, the view switch and the export button, and no pencil');
it('shows the heaviest load and the work of the latest workout, and how the load changed');
it('draws a hollow mark and the legend for a workout outside the usual position'); // "fora do 1º, a posição de sempre"
it('has no legend when every workout was in the same position');
it('selects the same workout in both charts');
it('lists the workouts newest first with position chip, sets and work, and says when the position changed');
// "mudou de 3º para 1º", "70 × 10, 75 × 8", "trabalho 1.300 kg"
it('opens the analysis of a workout from the list');
it('shows the time charts and the line about timed sets for a plank');
it('shows one point and "primeiro registro" for an exercise done once'); // Review Focus 1
it('says there is no workout in the period when there are older ones'); // Review Focus 1
it('shows the empty state and a disabled export for an exercise never done');
it('keeps a long name to two lines'); // Review Focus 5: "Elevação lateral na máquina articulada", numberOfLines 2
it('shows "0 kg" and empty bars for a bodyweight exercise'); // Review Focus 4
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar** (a lista da tarefa 14 já empurra `/analysis/exercise/<id>`; aqui nasce a rota).

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app src
git commit -m "feat: add the evolution of an exercise with its two charts"
```

### Task 16: Evolução: visão dos números

Tela `30`, quadros 2, 3 e 4 (sem a chave larga "Gráfico | Números", que virou a `ViewSwitch` da barra de cima); `32`, segunda fileira, quadro 6 (a chave ligada em "números").

**Files:**

- Create: `src/features/analysis/NumbersView.tsx`, `NumberBlock.tsx`, `PositionSummary.tsx`
- Modify: `src/features/analysis/ExerciseEvolutionScreen.tsx`
- Test: `src/features/analysis/NumbersView.test.tsx`, `ExerciseEvolutionScreen.test.tsx` (a troca de visão)

**Interfaces:**

- Consumes: `numberRows`, `positionSummary`, `NUMBER_HEADERS`, `SUMMARY_HEADERS`, `CompareMode`, `NumberRow`, `PositionCard` (tarefa 4); `Evolution` (tarefa 15); `DiffValue`, `PositionChip` (tarefa 10); `Segmented` (`compact`, tarefa 10); `positionChangeText` (tarefa 2); `formatIsoDayMonth` (tarefa 3).
- Produces:

```ts
export function NumbersView(props: { evolution: Evolution }): JSX.Element;
export function NumberBlock(props: { row: NumberRow }): JSX.Element;
export function PositionSummary(props: { cards: PositionCard[]; caption: string; headers: [string, string, string] }): JSX.Element;
```

Regras:

- Ordem: o resumo por posição (só quando `positionSummary` não é `null`), a linha `"Comparar com"` com o `Segmented` compacto `"vez anterior" | "mesma posição"` (abre em `'previous'`; a escolha vale enquanto a tela vive), o cabeçalho das colunas (`NUMBER_HEADERS[measure]`, 10,5 pt `colors.textFaint`) e um `NumberBlock` por linha.
- `NumberBlock` (grade de 70 + três colunas iguais, como `.v30-r`): a data e o `PositionChip` à esquerda; cada valor à direita (14 pt semibold, a unidade 10,5 pt `colors.textMuted`); sob cada valor, `DiffValue`; sem `diffs`, a `note` ocupando as três colunas, em `colors.textMuted`; posição mudada: fundo `colors.accentSurface` e, embaixo, `positionChangeText` em `colors.accent`. Cada bloco é separado do seguinte por 10, com raio 12.
- `PositionSummary`: um cartão `surface1`, raio 14, por posição: `"1º do treino"` (18 pt condensado) e `"6 treinos"` à direita; os três cabeçalhos de `SUMMARY_HEADERS`; as médias; nos que não são a de sempre, `DiffValue` sob cada média. Depois dos cartões, a `caption`.
- Por tempo, as colunas e os cabeçalhos são os de `time`, e a linha sobre séries por tempo da tarefa 15 aparece também aqui.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('opens comparing with the previous time, newest first, with values and arrows'); // 26/11: "75" "kg", "▲ 5 kg"-like DiffValues
it('compares with the last workout in the same position'); // 18/11 against 20/10: "2,5 kg", "=", "40 kg"
it('says "primeira vez nesta posição" and "primeiro treino do período"'); // Review Focus 1 and 3
it('highlights a block whose position changed and says from where');
it('shows the summary per position only when there is more than one'); // 6 treinos 72,5 / 7,7 / 1.238; 3,7 kg ▼
it('shows the timed columns for a plank');
it('switches from the charts view to the numbers view and back'); // ExerciseEvolutionScreen with ViewSwitch
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/analysis
git commit -m "feat: add the numbers view of the evolution"
```

### Task 17: Exportar em CSV

Desenho das análises, "Exportar em CSV"; tela `31`, primeira fileira, quadros 1 a 3.

**Files:**

- Modify: `package.json`, `pnpm-lock.yaml` (`pnpm exec expo install expo-file-system expo-sharing`), `app.json` (só se o `expo install` acrescentar plugin), `src/features/analysis/ExerciseEvolutionScreen.tsx`
- Create: `src/features/analysis/shareCsv.ts`, `src/features/analysis/ExportSheet.tsx`
- Test: `src/features/analysis/shareCsv.test.ts`, `ExportSheet.test.tsx`, `ExerciseEvolutionScreen.test.tsx`

**Interfaces:**

- Consumes: `csvTable`, `toCsv`, `csvFileName` (tarefa 6); `Evolution` (tarefa 15); `inPeriod`, `PERIOD_OPTIONS` (tarefa 3); `Button`; `reportError`; de `expo-file-system` (SDK 58), `File` e `Paths` (`new File(Paths.cache, name)`, `file.create({ overwrite: true })`, `await file.write(text)`, `file.uri`); de `expo-sharing`, `isAvailableAsync()` e `shareAsync(url, { mimeType, dialogTitle })`.
- Produces:

```ts
// shareCsv.ts — the only module that knows the two libraries
export async function shareCsv(fileName: string, content: string): Promise<void>;
// ExportSheet.tsx
export type ExportScope = 'period' | 'all';
export function ExportSheet(props: {
  visible: boolean;
  exerciseName: string;
  period: Period;
  periodHasSets: boolean;
  onExport: (scope: ExportScope) => void;
  onClose: () => void;
}): JSX.Element;
```

Regras:

- `shareCsv`: grava `content` num arquivo `fileName` no cache (sobrescrevendo), confere `isAvailableAsync()` (falso: lança `Error('Sharing is not available')`) e chama `shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Exportar dados' })`. Fechar o painel sem escolher destino não é erro.
- `ExportSheet` (um `Modal` como `ConfirmDialog`, folha de baixo): título `"Exportar <exercício>"`; duas escolhas de rádio (`accessibilityRole="radio"`, ponto amarelo na escolhida, como `.v31-radio`): `"O período da tela (3 meses)"` (o rótulo de `PERIOD_OPTIONS`: `"1 mês"`, `"6 meses"`) e `"Todo o histórico"`; a linha `"Um arquivo .csv com uma linha por série."`; `"Exportar"` (primário, ícone `download`) e, separado, `"Cancelar"`. Abre na escolha do período. Com o período `'all'`, só aparece `"Todo o histórico"`. Com `periodHasSets` falso, a escolha do período fica apagada e sem toque, e abre em `"Todo o histórico"`.
- Na tela: o botão de exportar abre a folha; `"Exportar"` fecha a folha, monta `toCsv(csvTable(sessões escolhidas, nome))` com `csvFileName(nome, evolution.today)` e chama `shareCsv`. As sessões do período são as de `evolution.sessions` com `inPeriod(date, evolution.period, evolution.today)`; `periodHasSets` é haver pelo menos uma. Um segundo toque enquanto a primeira exportação não terminou não faz nada. Sem toast de sucesso; uma falha passa por `reportError` (`'Evolução'`, `'exportar CSV'`), que mostra o toast de erro.
- Nos testes, `shareCsv.test.ts` simula `expo-file-system` e `expo-sharing` com `jest.mock` no próprio arquivo; os testes de tela simulam `./shareCsv`.

- [ ] **Step 1: Instalar e ler as tipagens** — Run: `pnpm exec expo install expo-file-system expo-sharing`, depois ler `node_modules/expo-file-system/build/index.d.ts` e `node_modules/expo-sharing/build/*.d.ts`. Expected: `package.json` com as duas em versões `~58.x`; `File`, `Paths`, `create`, `write`, `uri`, `isAvailableAsync` e `shareAsync` existem com as formas acima. Se algum nome for outro, só `shareCsv.ts` (e o seu teste) muda; anotar no relatório da tarefa.

- [ ] **Step 2: Escrever os testes que falham**

```ts
// shareCsv.test.ts
it('writes the file in the cache and opens the share panel with the CSV type');
it('throws when sharing is not available');
// ExportSheet.test.tsx
it('offers the period of the screen and the whole history, with the period chosen'); // "O período da tela (3 meses)"
it('offers only the whole history when the screen shows everything');
it('disables the period when it has no sets and starts on the whole history'); // Review Focus 1
it('reports the chosen scope, and closes on "Cancelar"');
// ExerciseEvolutionScreen.test.tsx
it('exports the sets of the period of the screen, named after the exercise and the day');
// clock fixed on 2026-12-01 and "Supino reto" created with saveExercise (Global Constraints); shareCsv
// called with 'supino-reto-2026-12-01.csv' and a content that starts with the BOM and the header
it('exports the whole history when chosen');
it('exports a name with a semicolon and quotes as quoted fields'); // Review Focus 5: routine 'Ficha "A"; nova'
it('exports once for a double press, with no success toast');
it('shows the error toast when the export fails');
```

- [ ] **Step 3: Rodar e ver falhar** — Run: `pnpm test src/features/analysis`. Expected: FAIL.

- [ ] **Step 4: Implementar**

- [ ] **Step 5: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json pnpm-lock.yaml app.json src
git commit -m "feat: export the data of an exercise as CSV through the share panel"
```

### Task 18: Simulador de trabalho

Tela `09`, quadro 3; `15`, quadros 1 e 2.

**Files:**

- Create: `src/features/analysis/useSimulator.ts`, `CombinationCard.tsx`, `SimulatorSection.tsx`
- Modify: `src/features/analysis/AnalysisScreen.tsx`, `src/features/exercises/pickerResult.ts` (`open` aceita `title?: string`), `src/features/exercises/ExercisePickerScreen.tsx` (usa o `title` da rota quando vem)
- Test: `src/features/analysis/useSimulator.test.ts`, `SimulatorSection.test.tsx`, `src/features/exercises/pickerResult.test.tsx`, `src/features/exercises/ExercisePickerScreen.test.tsx`

**Interfaces:**

- Consumes: a tarefa 7 inteira; `getLastRepsSession` (tarefa 9); `listExercises` (para os por tempo); `usePickerResult` de `src/features/exercises/pickerResult.ts` (com o `title` novo desta tarefa); `NumberPad`, `pressKey`, `parsePadValue` de `src/features/workout/`; `formatLoad`, `formatWork`, `formatIsoDayMonth`; `toast.warn`; `reportError`.
- Produces:

```ts
// the list lives in the module, so it survives leaving and returning to the tab
export type SimulatorItem = Combination & { source: string | null }; // "Remada curvada com barra, 26/11"
export function useSimulator(): {
  items: SimulatorItem[];
  update(index: number, patch: Partial<Combination>): void;
  add(): void;
  remove(index: number): void;
  fill(index: number, combination: Combination, source: string): void;
};
export function resetSimulatorForTests(): void;
export function SimulatorSection(): JSX.Element;
// pickerResult.ts — `title` is new and optional; without it the route params stay as today
export function usePickerResult(onPick: (ids: string[]) => void): {
  open(params: { mode: PickerMode; exclude: string[]; title?: string }): void;
};
```

Regras:

- Começa com duas `DEFAULT_COMBINATION`. Nada é gravado; a lista dura enquanto o app está aberto.
- Topo: `"Compare combinações de séries, repetições e carga pelo trabalho."` e o botão `"Usar a última sessão de um exercício"`.
- Cada `CombinationCard`: `"Combinação A"`, o trabalho (`"885 kg"` e `"de trabalho"`), a barra proporcional (`barFraction`), e os campos "Séries", "Repetições" e "Carga" (com `"kg"`); a legenda `source` sob o título, quando há; com mais de duas combinações, o botão de remover (`close`, rótulo `"Remover combinação C"`).
- Tocar num campo abre o `NumberPad` (modo `reps` para séries e repetições, `load` para a carga); `"OK"` grava e fecha. Limites: séries de 1 a 99, repetições de 1 a 999, carga de 0 a 999,9; fora disso, `"OK"` fica desligado. Mudar um campo à mão apaga a `source`.
- Embaixo dos cartões, o quadro com `describeDifference`. `"Adicionar combinação"` acrescenta uma `DEFAULT_COMBINATION` e some em `MAX_COMBINATIONS`.
- `"Usar a última sessão de um exercício"` abre o seletor em modo `single`, com o título `"Escolher exercício"` e `exclude` = os exercícios por tempo (aparecem apagados e não se escolhem: o simulador não é oferecido para exercício por tempo). Escolhido um: `getLastRepsSession` e `fromLastSession` preenchem a combinação A, com `source` = `"<nome>, <dd/mm>"`. Sem sessão por repetições: `toast.warn({ message: 'Este exercício ainda não foi feito.' })` e nada muda. Erro de leitura: `reportError` (`'Análises'`, `'carregar última sessão'`) e nada muda.
- O título do seletor: `usePickerResult.open` aceita `title` opcional e, quando vem, o põe nos parâmetros da rota (`params: { mode, title, exclude? }`); `ExercisePickerScreen` mostra esse `title` na barra de cima e, sem ele, o texto de hoje (`"Trocar exercício"` em `single`, `"Adicionar exercício"` em `multiple`). Os usos de hoje (`ReviewWorkoutScreen`, duas vezes; `LogSetScreen`; `RoutineEditorScreen`; `PlannedSetsScreen`) não passam `title` e ficam como estão, com os mesmos parâmetros de rota.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('starts with two combinations and the sentence saying they are equal');
it('recalculates the work, the bars and the sentence when a field changes');
// A = 1 × 15 × 59, B = 1 × 8 × 70 → "885 kg", "560 kg", the spec's sentence
it('types a load with a comma on the number pad');
it('refuses zero sets and zero reps, and accepts zero load'); // Review Focus 4
it('adds combinations up to six and then hides the button');
it('removes a combination only when there are more than two');
it('fills combination A from the last session of the chosen exercise, with its caption');
// "Remada curvada com barra, 26/11", 3 × 10 × 67,5 → "2.025 kg"
it('excludes timed exercises from the picker'); // and opens it titled "Escolher exercício"
// pickerResult.test.tsx
it('passes the title to the picker only when given'); // params { mode, title }; the two cases of today stay exact
// ExercisePickerScreen.test.tsx
it('shows the given title, and "Trocar exercício" / "Adicionar exercício" without one'); // every caller today
it('warns and changes nothing when the exercise was never done by reps');
it('keeps the combinations after the section is mounted again');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/analysis src/features/exercises`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the work simulator"
```

### Task 19: Tela acesa enquanto o cronômetro roda (só se o usuário aprovar a biblioteca)

Pendência da 0.4.0 (tarefa 26 do plano da entrega 3b), fora das análises. **Só se o usuário aprovar `expo-keep-awake` vendo a tabela de idade, uso e risco** (preferência registrada: partir da mais consolidada e decidir vendo a comparação). `expo-keep-awake` 58.0.4 já vem com o `expo` como dependência indireta, mas precisa entrar no `package.json`. **Sem a aprovação quando esta tarefa chegar, pule-a: a pendência continua no README.** Nada das outras tarefas depende desta.

**Files:**

- Modify: `package.json`, `pnpm-lock.yaml` (`pnpm exec expo install expo-keep-awake`), `jest.setup.ts` (simular o módulo), `src/features/workout/LogSetScreen.tsx`
- Create: `src/features/workout/useKeepAwakeWhile.ts`
- Test: `src/features/workout/useKeepAwakeWhile.test.tsx`

**Interfaces:**

- Consumes: `LogSet.stopwatch.running` de `useLogSet.ts`; `activateKeepAwakeAsync(tag)` e `deactivateKeepAwake(tag)` de `expo-keep-awake`.
- Produces: `export function useKeepAwakeWhile(active: boolean): void` — `activateKeepAwakeAsync('stopwatch')` ao ligar, `deactivateKeepAwake('stopwatch')` ao desligar e ao desmontar; uma falha passa por `reportError` com a tela `'Registrar série'` e a ação `'manter a tela acesa'`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('keeps the screen on while active and lets it go when inactive or unmounted');
it('reports a failure to keep the screen on without breaking the stopwatch');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/useKeepAwakeWhile.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Instalar e implementar**, e chamar `useKeepAwakeWhile(logSet.stopwatch.running)` em `LogSetScreen`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-lock.yaml jest.setup.ts src
git commit -m "feat: keep the screen on while the stopwatch runs"
```

### Task 20: Versão 1.0.0 no celular (feita pelo orquestrador)

**Files:**

- Modify: `app.json` (`version` `1.0.0`, `android.versionCode` `5`), `package.json` (`version` `1.0.0`), `README.md`

- [ ] **Step 1: Subir a versão e rodar todas as verificações** — `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`, e `git diff --stat v0.4.0 -- drizzle src/db/schema.ts`. Expected: PASS, e o `diff` vazio (nenhuma migração).

- [ ] **Step 2: Provar a atualização no emulador** — instalar a `v0.4.0` num emulador limpo (`FITTRACK_ARCHS=x86_64`); cadastrar "Prancha" por tempo; fazer, em dias diferentes, pelo menos quatro treinos da Ficha A com o Supino (ou o primeiro exercício da A1) em posições diferentes (mudar a ordem na "Conferir o treino" num deles), um não concluído, um só com peso do corpo, um com a prancha, e lançar um treino em data passada com séries feitas depois; instalar esta versão com `adb install -r`. Expected: os dados continuam; o histórico lista os treinos com o trabalho; a análise de um treino compara com a vez anterior e põe os exercícios na ordem feita; a evolução marca vazado o treino fora da posição de sempre; o simulador reproduz o exemplo da spec (885 kg contra 560 kg, 58% a mais).

- [ ] **Step 3: Percorrer à mão no emulador** — Análises abre em "Treinos", com os filtros; tocar num treino abre a análise (duração, trabalho total e a frase da vez anterior, barras por exercício e por grupo, a linha das séries por tempo, "Ver as séries deste treino" leva ao dia no calendário); o ícone de gráfico na visão de dia e no treino encerrado abre a análise; "Exercícios" lista só os feitos, com "N treinos · última vez em dd/mm", e a etiqueta ao lado do nome curto e na linha de baixo do nome comprido (cadastrar um exercício de nome bem comprido para ver), numa tela de 360 dp; a evolução tem a chave de dois ícones e o exportar na barra de cima, o nome comprido em duas linhas, o período, a linha da maior carga e as barras do trabalho com os vazados e a legenda, tocar num ponto mostra "dd/mm: valor" nos dois gráficos, a lista com os chips de posição e "mudou de 3º para 1º"; a visão dos números com as setas verdes e vermelhas, "vez anterior" e "mesma posição", "primeira vez nesta posição", "primeiro treino do período" e o resumo por posição; a prancha mostra maior tempo e tempo total; exportar o período e todo o histórico, abrir o arquivo numa planilha (acentos, vírgula decimal, colunas certas) e cancelar o painel sem erro; a aba Exercícios continua abrindo o cadastro; o trabalho não aparece em nenhuma tela de registro do treino.

- [ ] **Step 4: Compilar e instalar** — `bash scripts/build-apk.sh` (arm64, mesma assinatura das versões anteriores) e, com o usuário presente, `bash scripts/install-apk.sh <ip:porta>`. Nunca desinstalar. É preciso um APK novo: `expo-file-system` e `expo-sharing` (e, se entrou, `expo-keep-awake`) são módulos nativos.

- [ ] **Step 5: Conferência no aparelho, com o usuário** — a mesma lista do passo 3, com os dados reais dele: os treinos antigos aparecem no histórico e nas evoluções, e exportar um exercício chega ao destino que ele escolher.

- [ ] **Step 6: Documentar e publicar** — README: as cinco entregas feitas, a 5 em `v1.0.0`; "Under construction" sai; a pendência da tela acesa fica se a tarefa 19 foi pulada. Juntar na `main`, etiquetar `v1.0.0` e enviar (o usuário autorizou ao fim de cada entrega).

- [ ] **Step 7: Lembrar o usuário do que ficou de fora** — sem esperar ele pedir: o que o desenho das análises deixa de fora (exportar tudo de uma vez, importar, filtro e linha por posição), a falta de backup (aviso das configurações) e, se pulada, a tela acesa com o cronômetro.

---

## Perguntas em aberto para o usuário

Cada linha: o que este plano decidiu, e o que mudaria se a resposta fosse outra.

- **Repetições na visão dos números:** as da série mais pesada; empate de carga, a série com mais repetições. Se o empate devesse ficar com a primeira série, muda só `heaviestSet` (e o simulador acompanha).
- **Exercício pulado que tem série feita:** conta na posição, pela hora da primeira série feita (o desenho diz "pulado ou sem série feita não conta"). Se pulado nunca devesse contar, `exercisePositions` recebe também `skipped`.
- **Sessão só de aquecimento:** fica fora dos gráficos e dos números, mas entra no CSV e no "N treinos" da lista. Se não devesse contar em "N treinos", muda a consulta de `listAnalysisExercises`.
- **"Mudou de 3º para 1º" e "primeira vez nesta posição":** contados só dentro do período mostrado (o treino mais antigo do período nunca diz "mudou"). Se devessem olhar o histórico todo, `positionChanges` e `numberRows` recebem também os pontos anteriores ao período.
- **Exercício com as duas medidas:** um seletor "Repetições | Tempo" sob o período escolhe a medida das duas visões, abrindo na do cadastro. Se as duas devessem aparecer juntas, uma embaixo da outra, a tela empilha dois pares de gráficos e duas listas.
- **Colunas de um exercício por tempo:** "maior tempo", "carga" (a da série mais longa) e "tempo total"; no resumo, "tempo médio", "carga média" e "total médio". Troca de texto, ou de qual carga, numa linha de `comparison.ts`.
- **Frase da vez anterior com variação de nome próprio:** "214 kg a mais que na vez anterior" e "primeira vez desta variação" (ou "desta ficha"); o formato da tela 09, "que na A1 anterior", fica para rótulos automáticos de fichas "Ficha X" com várias variações. Se preferir citar o nome ("que na Foco peito anterior"), muda só `compareWorkText`.
- **Etiqueta do valor no gráfico:** os dois gráficos mostram "dd/mm: valor" do treino selecionado, que abre no mais recente. Se só a linha devesse ter a etiqueta, ou nada devesse abrir selecionado, muda só a evolução.
- **Escala da linha:** com folga em cima e embaixo (o 75 kg fica entre 60 e 80, como a tela 32). Se preferir o eixo justo nos valores, muda uma comparação em `loadTicks`.
- **Exportar com o período "Tudo":** a folha mostra só "Todo o histórico". Com o período sem séries, a escolha do período fica apagada. Se preferir as duas escolhas sempre, muda só `ExportSheet`.
- **Arquivo CSV:** UTF-8 com BOM, quebra de linha CRLF, data "26/11/2026", a variação pelo rótulo gravado no treino ("A1" quando não tem nome), série numerada entre as séries feitas. Se a planilha dele abrir diferente, muda só `toCsv`. Um nome de ficha, variação ou exercício que comece com `=`, `+`, `-` ou `@` sai com um apóstrofo na frente, para a planilha mostrar o nome em vez de tentar calcular uma fórmula; se ele preferir o nome puro, sai `textCell` de `csv.ts`.
- **Análise a partir do treino encerrado:** além do ícone de gráfico na visão de dia (tela 04), o mesmo ícone na barra de cima do treino encerrado, que não tem desenho. Se não quiser, sai uma linha de `WorkoutDetailScreen`.
- **Grupo só de exercícios por tempo na análise de um treino:** fica fora de "Trabalho por grupo muscular"; o exercício aparece em "Trabalho por exercício" com o tempo total, sem barra. Se o grupo devesse aparecer com 0 kg, muda só `workoutBreakdown`.
- **Lista de exercícios das análises:** inclui os arquivados que têm treinos, sem filtro por grupo (a tela 32 só tem a busca). Se os arquivados devessem sair, ou os filtros por grupo entrar, muda `listAnalysisExercises` ou `ExercisesSection`.
- **Escolha da seção da aba Análises:** abre em "Treinos" e fica enquanto o app está aberto; não volta a "Treinos" a cada visita. Se devesse voltar, a aba relê a escolha no foco.
- **Tela acesa com o cronômetro (`expo-keep-awake`):** só entra se você aprovar a biblioteca; sem isso, a pendência continua no README.

## Contradições e lacunas encontradas nos desenhos

- Tela 30, quadro 4: a média de carga do 3º é 68,75 kg (mostrada "68,8") e a do 1º, 72,5 kg; a diferença exata é 3,75 kg, e a tela escreve "3,7 kg", a diferença entre os dois números mostrados (72,5 e 68,8). Decidido na execução: toda diferença, nas linhas e no resumo, é tirada entre os números como aparecem na tela, para a conta fechar com o que se vê; o app mostra "3,7 kg", como a tela.
- Tela 32, terceira fileira, quadro 4: a etiqueta do grupo sempre na linha de baixo; o desenho das análises foi corrigido depois (ao lado do nome quando cabe, na linha de "N treinos" quando não cabe) e a tela está sendo redesenhada. O plano segue o texto corrigido, decidido por medida.
- Telas 29, 30 e 31: barra "Exercício" com lápis e a chave larga "Gráfico | Números"; tela 29 "Opção A completa": a pequena troca "linha | barras" em cada gráfico. Valem a "Proposta B" da tela 32 (título "Evolução", chave de dois ícones, exportar, sem lápis) e o "sem troca de formato" do desenho.
- Telas 09 e 15: seletor "Histórico | Simulador" e títulos "Ficha A, variação A1"; valem o seletor de três opções e os títulos por `workoutTitle`.
- Tela 09: "214 kg a mais que na A1 anterior" não funciona com nome próprio de variação, ficha de uma variação ou ficha de outro nome (rótulo "1"); o desenho não diz o que escrever. Decidido acima.
- Tela 21, quadro 11: só texto; nenhuma tela desenha a evolução de um exercício por tempo, nem como "mostrar as duas medidas separadas". Decidido acima.
- Desenho geral 5.7, "Tocar num ponto ou numa barra mostra o valor": as telas só desenham a etiqueta no gráfico de linha. Decidido acima.
- Desenho geral 5.7 fala em "Ver análise deste treino" no calendário; a tela 04 desenha um ícone de gráfico ao lado do nome da ficha. O plano usa o ícone com esse rótulo de acessibilidade.
- Desenho geral 5.7, histórico: "hora de início e de fim" em cada linha; a tela 09 mostra só a duração. O plano segue a tela.
- Desenho geral 5.6: o trabalho "por série" nas análises; nenhuma tela mostra o trabalho de uma série. O plano não mostra.
- Desenho geral 5.9: "a cor das repetições nos gráficos ainda precisa ser confirmada antes da entrega 4". Os gráficos escolhidos não desenham repetições (só carga e trabalho), e nos números elas vão na cor do texto; a pergunta perdeu o objeto.
- Desenho das análises, "A posição": "Exercício pulado ou sem série feita não conta" não diz o que fazer com um pulado que teve série feita. Decidido acima.
- Desenho das análises: período "Tudo" deixa as duas escolhas da folha de exportar iguais; o desenho não trata. Decidido acima.
- Desenho das análises, CSV: não define a numeração de `serie`, a codificação, nem a quebra de linha. Decidido acima.
- Tela 32: a linha tracejada da seleção usa `#55595F` e o fundo da linha destacada `rgba(242,184,36,.07)`, que não estão em `tokens.ts`. O plano usa `colors.line3` para a linha e cria `colors.accentSurface` (`#110D03`) para o fundo.
- Telas 09 e 15, simulador: o desenho não diz o que acontece com um exercício por tempo em "Usar a última sessão de um exercício" (o desenho do tempo só diz que o simulador não é oferecido). O plano mostra os por tempo apagados no seletor.
- A tela 15, quadro 4, desenha o estado "exercício nunca feito", que a lista de exercícios das análises não abre mais (ela só tem os feitos). Fica para o caso de o último treino com ele ser excluído com a tela aberta.
