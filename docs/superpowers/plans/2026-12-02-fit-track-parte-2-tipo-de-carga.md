# fit-track, parte 2 dos ajustes depois da 1.0.0 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Uma migração, a primeira desde a 0.4.0.** Duas colunas novas, só acrescentadas: `exercises.load_type` (o tipo de carga do exercício, o que uma série nova usa) e `workout_sets.load_type` (como a carga anotada daquela linha está escrita). As duas nascem `'total'` em toda linha que já existe, que é o comportamento de hoje: nenhum número gravado é recalculado, nem agora nem quando o usuário trocar o tipo de um exercício. As séries previstas das fichas não ganham coluna: elas seguem o tipo do exercício, e trocar o tipo não converte nada nas fichas (decidido pelo usuário): o número fica como está e passa a valer no tipo novo.

**Goal:** Construir a parte 2 dos ajustes pedidos depois da 1.0.0 (seção 3 do desenho, "Tipo de carga: peso total ou cada lado", e o que "O que muda no banco" diz dela) e liberá-la como `v1.2.0`.

**Architecture:** As mesmas três camadas. As regras ficam em funções puras com tabela de teste: `convertLoad` e `workLoadGrams` (`src/domain/loadType.ts`) são as únicas contas entre os dois tipos; o dobro do trabalho mora dentro de `setWork` (`src/domain/analysis/work.ts`), que `setsWork`, a evolução e o simulador já chamam, então a análise do treino, o histórico, a evolução, o simulador e o volume da semana da parte 3 contam o dobro sem que nenhuma tela saiba. A "última vez", o número preenchido e as setas são escritos no tipo do cartão por `lastTimeIn`, `setsIn` e `valuesIn` (`prefill.ts`) e por `lastTimeLine`. Os repositórios gravam o tipo em cada série (`completeSet`, `addCompletedSet`, `correctSet`) e guardam o tipo do exercício sem converter nada (`setExerciseLoadType` só grava o tipo: nenhuma ficha, série ou versão é tocada). As peças novas de interface são `LoadTypeLine` (a frase sob a carga) e a folha "Tipo de carga", uma `OptionSheet` com subtítulo e uma linha sob cada escolha.

**Tech Stack:** O da 1.0.0: Expo SDK 58, React Native 0.88, Expo Router, TypeScript estrito (`noUncheckedIndexedAccess`), pnpm, expo-sqlite, Drizzle ORM `1.0.0-rc.6` e drizzle-kit `1.0.0-rc.6`, Jest com better-sqlite3 e `@testing-library/react-native` 14, ícones `lucide-react-native`. Nenhuma dependência nova.

**Spec:** [docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md](../specs/2026-12-02-ajustes-depois-da-1.0-design.md), seção 3 e "O que muda no banco" ("decidido" foi dito pelo usuário; "proposta" é construída como está escrita). Tela: `telas/38-carga-por-lado` (quadro 1, o cadastro; 2, o treino com "Cada lado"; 3, a folha "Tipo de carga"; 4, o treino com "Peso total"). A 38 ainda mostra o lápis no alto e não tem o botão de menu: vale a tela da parte 1 (telas 36 e 39). Onde a tela discorda do texto, vale o texto. As respostas do usuário às perguntas deste plano (seção "Respondido pelo usuário em 02/12/2026", no fim) já estão na seção 3 do desenho e valem sobre o que o plano propunha antes delas.

As outras seções do desenho são de outras partes. Três consequências para esta, decididas pelo orquestrador:

- "Última vez aqui" e o local são da parte 4. Esta parte escreve a "última vez" no tipo do cartão; a parte 4 troca de onde vem a última vez, não como ela é convertida.
- O volume da semana é da parte 3 e soma o trabalho por `setsWork`: o dobro que esta parte põe em `setWork` chega lá sem mais nada.
- O cartão da série é o da parte 1 (pé de uma ação, setas no alto, menu, valores alinhados, respiro antes do pé). Esta parte só acrescenta a frase sob a carga e a folha.

## Global Constraints

- Plataforma: só Android (Samsung Galaxy S23 e Redmi Note 15 Pro 5G). Tudo local: nenhuma chamada de rede.
- **Os celulares têm dados reais e esta parte muda o banco, pela primeira vez desde a 0.4.0.** Nenhuma migração existente (`drizzle/20261130185123_great_puff_adder`, `20261201015513_workouts`, `20261201105230_planning`, `20261201141032_variation_names`, `20261201151152_timed_sets`) é editada ou renomeada. A tarefa 1 gera UMA migração nova com `pnpm exec drizzle-kit generate --name load_type`, e o SQL gerado só pode ter `ALTER TABLE ... ADD ...`. As colunas novas não têm `check()`: o SQLite não acrescenta CHECK por `ALTER TABLE`, e o drizzle-kit recriaria a tabela. O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando. Os testes de atualização semeiam o banco antigo só com SQL cru (`src/db/testing/legacySeed.ts`): o Drizzle escreve todas as colunas do `schema.ts` em cada INSERT, então `seedDatabase`, `saveTestRoutine` e os repositórios só rodam depois da migração completa. Nenhum número gravado é recalculado, nunca: todo exercício e toda série que já existem ficam `'total'`, e trocar o tipo de um exercício (no cadastro ou no cartão) só grava o tipo, sem reescrever a carga prevista de nenhuma ficha nem de nenhuma série (decidido pelo usuário). Depois da tarefa 1, nenhuma outra tarefa toca em `drizzle/` nem em `src/db/schema.ts`.
- Repositório público: nenhum dado pessoal, chave ou dado real de treino no git. `.superpowers/`, `android/` e `dist/` ficam fora.
- Interface em português do Brasil, com vírgula decimal; código inteiro em inglês (identificadores, comentários, nomes de testes, mensagens de commit).
- Tema escuro único; nenhuma cor escrita à mão fora de `src/theme/tokens.ts`. Os nomes `Plate`, `PlateBar` e `MiniPlates` ficam, embora desenhem halteres deitados.
- Ícones só por `src/ui/Icon.tsx`. Fontes Barlow e Barlow Condensed.
- Todo erro passa por `reportError`; nenhum `catch` vazio. Toasts: sucesso `toast.show`, aviso `toast.warn` (azul), erro por `reportError`. Toda gravação disparada por uma tela passa por `useAttempt(SCREEN)` de `src/errors/useAttempt.ts`. Leitura que falha passa por `reportError` com a tela e a ação.
- Títulos de treino só por `workoutTitle`, `workoutShortTitle` e `variationMention` (`src/domain/workouts/titles.ts`); o rótulo de uma variação só por `variationLabel` / `automaticVariationLabel` / `draftVariationLabels` (`src/domain/routines/recurrence.ts`). Nenhuma tela monta "variação X" por conta própria.
- **Só série de trabalho conta**: a regra de exercício feito existe numa só função, `isExerciseDone` (`src/domain/workouts/progress.ts`), e não muda; nenhuma tela decide isso por conta própria.
- **O tipo de carga tem um lugar só.** `LoadType` é `'total' | 'per_side'` (`src/domain/loadType.ts`). Converter uma carga de um tipo para o outro só por `convertLoad`; o dobro do trabalho só por `setWork` (que usa `workLoadGrams`). Nenhuma tela, consulta ou função multiplica ou divide uma carga por 2 por conta própria.
- **`workout_sets.load_type` diz só como a carga anotada (`load_grams`) foi escrita; a carga prevista não tem tipo próprio.** `planned_load_grams`, nas fichas e em toda linha de `workout_sets`, é um número que ninguém converte nunca: vale no tipo que o exercício tem na hora em que é lido (decidido pelo usuário: trocar o tipo não mexe nas fichas, e a regra vale igual para a linha por fazer de um treino em andamento, que copiou o número da ficha). Uma série feita guarda o tipo em que foi anotada, e a carga anotada nunca é convertida; uma série por fazer guarda o tipo do exercício de quando a linha nasceu, e ninguém lê esse valor até a série ser feita (a tela usa o tipo atual do exercício).
- **Só `saveExercise` e `setExerciseLoadType` mudam o tipo de um exercício, e as duas só gravam o tipo.** Nenhuma delas toca em `planned_sets`, `routine_versions`, `workout_sets` ou `workouts`.
- Campos novos nos tipos: obrigatórios onde o repositório preenche (`WorkoutSet.loadType`, `WorkoutExercise.defaultLoadType`, `PastSet.loadType`, `SessionSet.loadType`, `WorkCandidate.loadType`, `ExerciseListItem.loadType`); opcionais onde uma tela, um rascunho gravado ou um teste monta à mão (`SetValues.loadType?`, `SaveExerciseInput.loadType?`, `RoutineExerciseDraft.loadType?`, `Combination.loadType?`, `LastValues.loadType?` e o `current` de `lastTimeLine`), com a ausência dita no comentário de cada um. Os retratos de versão de ficha já gravados não têm `loadType` e são lidos como `'total'`.
- TypeScript estrito, sem `any`. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit: o gancho `.husky/pre-commit` roda os quatro; nunca `--no-verify`.
- Escreva o teste primeiro e veja falhar antes de implementar.
- Outros agentes trabalham nesta mesma cópia: **commit só pelos caminhos da tarefa** (`git add <arquivo> <arquivo> ...`), nunca `git add -A`, `git add .` ou uma pasta inteira; nada de `git stash`, `git reset` ou troca de ramo.
- Telas em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha, sem testes; testes ao lado do arquivo testado; repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()`.
- Datas em testes por componentes locais (`new Date(2026, 10, 26, 18, 20)`), nunca por texto ISO em UTC. Um treino por dia: testes que fazem vários treinos usam dias diferentes.
- Os trechos de teste são esboços: cada teste listado precisa de asserções reais que correspondam ao nome (`await render(...)` / `await renderWithProviders(...)` / `await renderHook(...)` no `@testing-library/react-native` 14). Com `noUncheckedIndexedAccess`, `exercises[2]` é `WorkoutExercise | undefined` e precisa de `?.` ou de uma checagem.
- Fixtures: `seededDb()`, `saveTestRoutine(db, overrides)` (por padrão "Ficha A", descanso 60 s, duas variações, A1 e A2), `exerciseDraft`, `exerciseId`, `warmupSet` (20 kg × 12), `workSet` (80 kg × 10) de `src/testing/routineFixtures.ts`; `startTestWorkout` de `src/testing/workoutFixtures.ts`; `finishTestWorkout` de `src/testing/analysisFixtures.ts`; `evolutionDb`, `doExercise`, `repSets`, `timeSets` de `src/testing/evolutionFixtures.ts`; `bench`, `repsSet` de `src/domain/analysis/testing/benchSessions.ts`; `legacySeed` de `src/db/testing/legacySeed.ts` e `rowCounts` de `src/db/testing/tables.ts`; `completeSet`, `correctSet`, `addCompletedSet`, `getWorkout` de `src/db/repositories/workouts.ts`; `finishWorkout` de `src/db/repositories/workoutLifecycle.ts`; `expectWarning` de `src/testing/toastAssertions.ts`; `listErrors` de `src/errors/errorLog.ts`. Antes da tarefa 3, um teste faz uma série ou um exercício "cada lado" escrevendo a coluna direto (`db.update(workoutSets).set({ loadType: 'per_side' })`, como `workouts.sets.test.ts` e `workouts.start.test.ts` já fazem com `workoutSets`); da tarefa 3 em diante, por `setExerciseLoadType` e pelo `loadType` de `SetValues`.
- Nenhuma dependência nova.
- **Leia cada arquivo no HEAD antes de mudar** e não confie nos números de linha: a tela de registrar série acabou de ser refeita pela parte 1, e a tarefa 8 (`useLogSet.ts`) vem antes da 9 (`SetCard.tsx`, `LogSetScreen.tsx`), que consome o que ela produz; cada uma com os seus testes.
- **Esta parte parte da `main` com a 1.1.0 (as partes 1 e 3), já etiquetada `v1.1.0` antes da tarefa 1 começar** (o ramo de trabalho desta parte sai desse ponto). Onde uma linha deste plano diz "(da parte 1, tarefa N)", o nome vem do plano da parte 1 (`2026-12-02-fit-track-parte-1-tela-de-execucao.md`); confira no código antes de usar.

## Review Focus

1. **A atualização por cima dos dados reais.** Um banco da 0.4.0 / 1.0.0 / 1.1.0 abre com todo exercício e toda série `'total'`, as mesmas contagens, as mesmas cargas, o mesmo trabalho em cada treino do histórico e nenhuma ficha com carga prevista mexida (nem agora, nem depois de trocar o tipo de um exercício: ver o foco 3); uma série por tempo com carga também. Um banco da 0.4.0 é coberto pelos testes da migração, que partem das cinco pastas antigas, e pela prova no emulador. Testes na tarefa 1 (`loadTypeSchema.test.ts`) e na tarefa 2 (o trabalho de um treino antigo não muda); prova no emulador na tarefa 11.
2. **Metade de uma carga ímpar, e a seta que não devia aparecer.** 17,5 kg no total vira 8,8 de cada lado (metade arredondada aos 100 g, o meio para cima: respondido pelo usuário); a "última vez" de 17,5 no total, comparada com 8,8 de cada lado no cartão, não mostra seta; 600 kg de cada lado vira 999,9 no total (o limite do app). Testes nas tarefas 2 (`convertLoad`) e 7 (`lastTimeLine`, `prefillSet`).
3. **Trocar o tipo numa série por fazer.** O número no campo vira o mesmo peso no outro tipo (20 de cada lado → 40 no total → 20), um campo vazio continua vazio, o cadastro muda, **nenhuma ficha é reescrita** (o número previsto fica como está e passa a valer no tipo novo, também na linha por fazer do treino em andamento), e as séries já feitas do mesmo treino ficam como foram anotadas e continuam contando cada uma do seu jeito. Uma gravação que falha não muda nem o número nem o tipo. Testes nas tarefas 3, 8 e 9.
4. **Trocar o tipo na correção de uma série feita.** Muda só aquela série, sem converter o número e sem mexer no cadastro; "Salvar correção" acende com a troca sozinha; o trabalho daquele treino dobra na análise depois de salvar. Testes nas tarefas 3, 8 e 9.
5. **Um exercício com o histórico misturado.** Na evolução de um exercício que virou "cada lado", a maior carga dos treinos antigos (anotados no total) aparece pela metade, as setas e a frase do período comparam igual com igual, e a lista mostra os números dos treinos antigos convertidos também, sem marca; o trabalho de cada treino continua contando cada série do seu jeito, e o CSV leva a carga anotada e a coluna `tipo_carga`. Testes na tarefa 4.

---

## File Structure

```text
drizzle/<timestamp>_load_type/               migração gerada: exercises.load_type, workout_sets.load_type (tarefa 1)
drizzle/migrations.js                        regenerado (tarefa 1)
src/db/schema.ts                             + exercises.loadType, workoutSets.loadType (tarefa 1)
src/db/loadTypeSchema.test.ts                a prova da atualização (tarefa 1, novo)
src/domain/loadType.ts                       LoadType, MAX_LOAD_GRAMS, LOAD_TYPE_WORDS, convertLoad, workLoadGrams (tarefa 2, novo, puro)
src/domain/analysis/work.ts                  setWork com o tipo; WorkCandidate.loadType (tarefa 2)
src/domain/workouts/types.ts                 WorkoutSet.loadType, WorkoutExercise.defaultLoadType (tarefa 2)
src/db/repositories/workouts.ts              readWorkout lê os tipos (tarefa 2); grava o tipo das séries (tarefa 3)
src/db/repositories/workoutQueries.ts        findLastTime e workOfWorkouts leem o tipo (tarefa 2)
src/db/repositories/analysisQueries.ts       listExerciseSessions, getLastRepsSession e listWorkSetsBetween (a semana) leem o tipo (tarefa 2)
src/db/repositories/exercises.ts             loadType no cadastro; setExerciseLoadType, que só grava o tipo (tarefa 3)
src/db/repositories/routines.ts              o rascunho e o retrato levam o loadType do exercício (tarefa 3)
src/features/workout/ValueStepper.tsx        MAX_LOAD vira o MAX_LOAD_GRAMS de loadType.ts (tarefa 3)
src/domain/routines/types.ts                 RoutineExerciseDraft.loadType? (tarefa 3)
src/domain/analysis/evolution.ts             SessionSet.loadType (tarefa 2); evolutionPoints e as listas de séries no tipo do exercício (tarefa 4)
src/domain/analysis/csv.ts                   a coluna tipo_carga (tarefa 4)
src/features/analysis/useEvolution.ts        exercise.loadType (tarefa 4)
src/features/analysis/ChartsView.tsx         a linha de séries no tipo do exercício (tarefa 4)
src/features/analysis/ExerciseEvolutionScreen.tsx  a linha "carga de cada lado" sob o nome (tarefa 4)
src/domain/analysis/simulator.ts             Combination.loadType?, fromLastSession no tipo do exercício (tarefa 5)
src/features/analysis/useSimulator.ts        SimulatorField sem o tipo (tarefa 5)
src/features/analysis/SimulatorSection.tsx   "Usar a última sessão" com o tipo (tarefa 5)
src/features/analysis/CombinationCard.tsx    "Cada lado" no campo da carga (tarefa 5)
src/features/exercises/ExerciseForm.tsx      o campo "Tipo de carga" (tarefa 6)
src/features/routines/PlannedSetRow.tsx      a coluna "Cada lado" das séries previstas (tarefa 6)
src/features/routines/PlannedSetsScreen.tsx  passa o tipo à coluna (tarefa 6)
src/features/routines/routineDraftOps.ts     newRoutineExercise leva o tipo (tarefa 6)
src/features/routines/useRoutineEditor.ts    passa o tipo do cadastro (tarefa 6)
src/domain/workouts/prefill.ts               PastSet.loadType (tarefa 2); lastTimeIn, setsIn, valuesIn (tarefa 7)
src/domain/workouts/lastTimeLine.ts          a última vez escrita e comparada no tipo do cartão (tarefa 7)
src/features/workout/useLogSet.ts            + loadType, setLoadType; o número preenchido e a tabela de comparação no tipo (tarefa 8)
src/features/workout/LoadTypeLine.tsx        a frase sob a carga (tarefa 9, novo)
src/features/workout/SetCard.tsx             a frase sob a carga (tarefa 9)
src/ui/OptionSheet.tsx                       + subtitle, + Option.description (tarefa 9)
src/features/workout/LogSetScreen.tsx        a folha "Tipo de carga" (tarefa 9)
```

Ordem e grupos. Cada grupo roda em sequência, na ordem numérica, cada tarefa partindo do commit da anterior; grupos diferentes não tocam os mesmos arquivos e podem rodar em cópias de trabalho paralelas (fora da pasta do repositório, como em 02/12/2026), juntadas no ramo antes da tarefa 10. A `PlateBar` e o `WorkoutExerciseBlock` não mudam nesta parte (a tabela sob os halteres segue com "carga", decidido pelo usuário).

- **Grupo A, o banco, as regras e os repositórios:** tarefas 1, 2 e 3, em sequência. Todos os outros grupos começam depois da 3.
- **Grupo B, a evolução e o CSV:** tarefa 4, sozinha.
- **Grupo C, o simulador:** tarefa 5, sozinha.
- **Grupo D, o cadastro e a ficha:** tarefa 6, sozinha.
- **Grupo E, a tela de registrar série:** tarefas 7, 8 e 9, em sequência. A 7 é pura; a 8 consome o que ela produz e mexe em `useLogSet.ts`; a 9 mexe em `SetCard.tsx` e `LogSetScreen.tsx` e consome o `loadType` e o `setLoadType` da 8.
- **Tarefa 10** (o desenho registra o que o plano decidiu) depois de todos os grupos juntos; **tarefa 11** (versão 1.2.0) por último, feita pelo orquestrador.

---

### Task 1: As colunas do tipo de carga

Desenho, "O que muda no banco", primeiro item, e seção 3, "Vale daqui para a frente". Procedimento da tarefa 16 da entrega 3b (`2026-12-01-fit-track-entrega-3b-modificacoes.md`), que acrescentou `measure`.

**Files:**

- Modify: `src/db/schema.ts`, `src/db/workoutsSchema.test.ts` (a linha inteira de `workout_sets` comparada com `toEqual` em 'adds the tables…'/o teste de gravação ganha `loadType: 'total'`; qualquer outro `toEqual` de uma linha inteira de `exercises` ou `workout_sets` em `src/db/*.test.ts` ganha o mesmo)
- Create: `drizzle/<timestamp>_load_type/` (gerado), `drizzle/migrations.js` regenerado
- Test: `src/db/loadTypeSchema.test.ts`

**Interfaces:**

- Consumes: `migrateWithForeignKeysOff` de `src/db/migrate.ts`; `legacySeed`, `rowCounts`.
- Produces:

```ts
// schema.ts — exercises
/** How a load of this exercise is written from now on: the sum ('total') or one side ('per_side'). */
loadType: text('load_type', { enum: ['total', 'per_side'] }).notNull().default('total'),
// schema.ts — workoutSets
/**
 * How `loadGrams` of this row is written: the way a done set was recorded. A set still to do gets the
 * exercise's type of the day the row was made, and nobody reads it until the set is done: `plannedLoadGrams`
 * has no type of its own, it is read in the exercise's type of the moment.
 */
loadType: text('load_type', { enum: ['total', 'per_side'] }).notNull().default('total'),
```

Regras:

- Nada em `planned_sets`: a carga prevista segue o tipo do exercício e ninguém a converte quando ele muda (decidido pelo usuário).
- Sem `check()`, como `measure`: o enum é do TypeScript; o SQLite não ganha CHECK por `ALTER TABLE`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// src/db/loadTypeSchema.test.ts — same pattern as src/db/timedSetsSchema.test.ts:
// OLD_MIGRATIONS = the five folders before this one ('20261130185123_great_puff_adder', '20261201015513_workouts',
// '20261201105230_planning', '20261201141032_variation_names', '20261201151152_timed_sets'), copied to a temp folder
// with fs.mkdtempSync + cpSync, applied with migrateWithForeignKeysOff; then the whole drizzle/ folder.
// ALTERED_TABLES = ['exercises', 'workout_sets'].
it('makes every existing exercise and workout set a total load, changing nothing else'); // Review Focus 1
// old migrations → columnsOf('exercises') and columnsOf('workout_sets') have no 'load_type'; legacySeed(db); then,
// with raw SQL in the 0.4.0 columns, one more done set on 'workout-exercise-1' measured by time with a load
// (measure 'time', seconds 45, load_grams 10000, position 1); rowCounts → old columns and rows of the two tables,
// and every row of planned_sets → migrate all → rowCounts equal; old columns' rows equal (both tables and
// planned_sets); every exercises.load_type and workout_sets.load_type is 'total'; the timed set keeps 10000 and 45;
// __drizzle_migrations has one row per folder; PRAGMA foreign_key_check is []
it('stores a per-side exercise and a set recorded per side'); // after the full migration (seededDb,
// saveTestRoutine): insert an exercise with loadType 'per_side' and a workout set with loadType 'per_side' and
// loadGrams 20000 through the schema → read back as written
```

O banco antigo é semeado só por `legacySeed` e por SQL cru, nunca por `seedDatabase` ou `saveTestRoutine`. A contagem "uma migração por pasta" já tem o seu teste em `src/db/migrate.test.ts`: não se escreve um teste à parte para ela (dentro do teste de atualização acima ela segue como nos outros testes de atualização).

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/loadTypeSchema.test.ts`. Expected: FAIL (`load_type` não existe depois de migrar tudo).

- [ ] **Step 3: Declarar e gerar** — as duas colunas em `schema.ts`; `pnpm exec drizzle-kit generate --name load_type`. Conferir que o SQL gerado tem só duas linhas, ``ALTER TABLE `exercises` ADD `load_type` text DEFAULT 'total' NOT NULL;`` e a mesma para `workout_sets`, nenhuma recriação de tabela, e que `drizzle/migrations.js` importa a pasta nova depois de `20261201151152_timed_sets`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm typecheck && pnpm lint && pnpm format:check`, e `git status --short drizzle src/db`. Expected: PASS; o `git status` mostra só a pasta nova (não rastreada), `drizzle/migrations.js`, `src/db/schema.ts` e os dois testes, e nenhuma pasta antiga de `drizzle/` alterada.

- [ ] **Step 5: Commit**

```bash
git add src/db/schema.ts src/db/loadTypeSchema.test.ts src/db/workoutsSchema.test.ts drizzle/migrations.js drizzle/<timestamp>_load_type
git commit -m "feat: add load type columns to exercises and workout sets"
```

### Task 2: As regras do tipo de carga, e o trabalho em dobro

Desenho, seção 3: "Onde aparece trabalho … conta o dobro: 20 kg de cada lado × 12 repetições = 480 kg"; "a soma dividida por dois, ou o lado vezes dois". As leituras passam a trazer o tipo de cada série; o trabalho passa a dobrar onde já é contado.

**Files:**

- Create: `src/domain/loadType.ts`
- Modify: `src/domain/analysis/work.ts`, `src/domain/analysis/evolution.ts` (só `SessionSet` e a chamada de `setWork`), `src/domain/analysis/simulator.ts` (só para compilar: `combinationWork` passa `'total'`; a tarefa 5 passa o da combinação), `src/domain/workouts/types.ts`, `src/domain/workouts/prefill.ts` (só o tipo `PastSet`), `src/db/repositories/workouts.ts` (`readWorkout`), `src/db/repositories/workoutQueries.ts` (`findLastTime`, `workOfWorkouts`), `src/db/repositories/analysisQueries.ts` (`listExerciseSessions`, `getLastRepsSession` e `listWorkSetsBetween`, da parte 3: o `WeekWorkSet` de `weekVolume.ts` é `WorkCandidate & {…}` e ganha o tipo sem mudar o arquivo, mas o `select` da consulta precisa pedir a coluna), `src/domain/analysis/testing/benchSessions.ts` (`repsSet` ganha um último parâmetro `loadType: LoadType = 'total'`); os testes que montam `WorkoutSet`, `WorkoutExercise`, `PastSet`, `SessionSet` ou `WorkCandidate` à mão ganham `loadType: 'total'` (e `defaultLoadType: 'total'`): os que `pnpm typecheck` apontar, entre eles `work.test.ts`, `workoutBreakdown.test.ts`, `evolution.test.ts` (o `timeSet` do arquivo), `comparison.test.ts`, `csv.test.ts`, `doneOnly.test.ts`, `progress.test.ts`, `prefill.test.ts`, `selection.test.ts`, `src/features/workout/exerciseOrder.test.ts`, `WorkoutExerciseBlock.test.tsx`, `NotDoneCard.test.tsx`, `ExerciseDoneCard.test.tsx` (o `doneSet` do arquivo), `src/domain/analysis/weekVolume.test.ts` (os ajudantes `set` e `timed` montam `WeekWorkSet` à mão); os `toEqual` de séries lidas do banco (`workoutQueries.test.ts`, `last.sameVariation?.sets`; `analysisQueries.test.ts`, 'gives the work sets of the last session by reps…') ganham `loadType: 'total'`
- Test: `src/domain/loadType.test.ts`, `src/domain/analysis/work.test.ts`, `src/domain/analysis/workoutBreakdown.test.ts`, `src/domain/analysis/weekVolume.test.ts`, `src/db/repositories/analysisQueries.test.ts`, `src/db/repositories/workoutQueries.test.ts`, `src/db/repositories/workouts.start.test.ts`

**Interfaces:**

- Consumes: as colunas da tarefa 1.
- Produces:

```ts
// src/domain/loadType.ts
export type LoadType = 'total' | 'per_side';
/** The heaviest load a set records: 999,9 kg. */
export const MAX_LOAD_GRAMS = 999_900;
/** How the screens name each type: the selector of the card. */
export const LOAD_TYPE_WORDS: Record<LoadType, string> = { total: 'peso total', per_side: 'cada lado' };
/**
 * The same weight written the other way: twice a side (never above MAX_LOAD_GRAMS), or half of a
 * total rounded to 100 g, a half 50 g going up (17,5 kg → 8,8 kg). The same type gives `grams` back.
 */
export function convertLoad(grams: number, from: LoadType, to: LoadType): number;
/** The load the work counts: a side twice. Never capped: it is not a number anyone types. */
export function workLoadGrams(grams: number, loadType: LoadType): number;

// work.ts
export type WorkCandidate = { kind; measure; loadGrams; reps; completedAt; loadType: LoadType };
/** The work of one set: the load the work counts (a side twice) × repetitions. */
export function setWork(loadGrams: number, reps: number, loadType: LoadType): number;
// setsWork: setWork(set.loadGrams, set.reps, set.loadType), same filter as today

// workouts/types.ts
WorkoutSet.loadType: LoadType;            // how its loadGrams is written (plannedLoadGrams is a number nobody converts: read in the exercise's type now)
WorkoutExercise.defaultLoadType: LoadType; // the exercise's type now: what its sets to do are written in
// prefill.ts
PastSet.loadType: LoadType;
// evolution.ts
SessionSet.loadType: LoadType;
// analysisQueries.ts
export function getLastRepsSession(db: Db, exerciseId: string):
  { date: string; sets: { loadGrams: number; reps: number; loadType: LoadType }[] } | null;
```

Regras:

- `convertLoad`: `per_side` → `total`: `Math.min(grams * 2, MAX_LOAD_GRAMS)`; `total` → `per_side`: `Math.round(grams / 200) * 100`. Toda carga do app é múltipla de 100 g, então a metade só cai entre dois valores quando termina em 50 g, e sobe.
- `setWork` passa a exigir o tipo: o compilador acha todo chamador. `evolutionPoints` passa `set.loadType` (a evolução já conta o dobro no trabalho a partir daqui; a maior carga é da tarefa 4). `workOfWorkouts` seleciona `workoutSets.loadType`; `workoutBreakdown` recebe `WorkoutSet`, que já o tem.
- As leituras: `readWorkout` lê `workoutSets.loadType` em cada série e `exercises.loadType` como `defaultLoadType` (como `defaultMeasure`); `findLastTime`, `listExerciseSessions` e `getLastRepsSession` levam o `loadType` de cada série. `listWorkSetsBetween` (a semana) seleciona `workoutSets.loadType`: com o campo obrigatório em `WorkCandidate`, o compilador aponta todo produtor de linhas desse formato (`workOfWorkouts`, `listWorkSetsBetween`, e `workoutBreakdown` pelo `WorkoutSet`); nenhum outro existe.
- Um treino antigo (tudo `'total'`) tem o mesmo trabalho de antes, em todo lugar.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// loadType.test.ts
it.each([
  [20_000, 'per_side', 'total', 40_000],
  [40_000, 'total', 'per_side', 20_000],
  [17_500, 'total', 'per_side', 8_800], // 8,75 → 8,8: Review Focus 2
  [62_500, 'total', 'per_side', 31_300],
  [8_800, 'per_side', 'total', 17_600],
  [600_000, 'per_side', 'total', 999_900], // capped: Review Focus 2
  [0, 'total', 'per_side', 0],
  [17_500, 'total', 'total', 17_500],
  [17_500, 'per_side', 'per_side', 17_500],
] as const)('converts %i g from %s to %s into %i g', (grams, from, to, expected) => {
  expect(convertLoad(grams, from, to)).toBe(expected);
});
expect(workLoadGrams(20_000, 'per_side')).toBe(40_000);
expect(workLoadGrams(20_000, 'total')).toBe(20_000);
expect(workLoadGrams(600_000, 'per_side')).toBe(1_200_000); // the work is never capped
expect(LOAD_TYPE_WORDS).toEqual({ total: 'peso total', per_side: 'cada lado' });

// work.test.ts — 'multiplies the load in grams by the repetitions' passes 'total'; and:
it('counts a load recorded per side twice: 20 kg each side × 12 = 480 kg');
expect(setWork(20_000, 12, 'per_side')).toBe(480_000);
expect(setWork(20_000, 12, 'total')).toBe(240_000);
it('counts each set of a list by the way its load was recorded');
// done work 20 kg per_side × 12, done work 40 kg total × 10, done warm-up 20 kg per_side × 12 → 880_000

// workoutBreakdown.test.ts
it('counts the per-side sets twice, in the exercise, in its group and in the total');

// workouts.start.test.ts
it('reads the load type of each set and the one the exercise has now');
// db.update(exercises).set({ loadType: 'per_side' }) on one exercise, db.update(workoutSets) on one set →
// getWorkout: that exercise's defaultLoadType 'per_side', that set 'per_side', the others 'total'

// workoutQueries.test.ts
it('counts a set recorded per side twice in the work of the history'); // listWorkoutHistory
it('gives each set of the last time the way its load was recorded'); // getLastTimes

// analysisQueries.test.ts
it('doubles the work of a set recorded per side, in the workout and in the previous one'); // getWorkoutAnalysis:
// work, byExercise, byGroup and previousWork
it('gives each set of a session the way its load was recorded'); // listExerciseSessions
it('gives the load type of each set of the last session'); // getLastRepsSession
it('gives the load type of each set of the week'); // listWorkSetsBetween: a set updated to 'per_side', the others 'total'

// weekVolume.test.ts — `set` gets a last parameter `loadType: LoadType = 'total'` and `timed` writes 'total'; and:
it('counts a set recorded per side twice in the week, in its group and in the total'); // Review Focus 1, the week:
// weekVolume([set('quad', 20, 12, 'w1', 'per_side')], []) → groups[0].work and work 480_000 (the same set as
// 'total' gives 240_000); against a previous week with the total set of 40 kg × 12 the work is the same and
// diff.direction is 'same' (a per-side set and its total are one weight)
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/loadType.test.ts src/domain/analysis src/db/repositories`. Expected: FAIL (`loadType.ts` não existe; o trabalho não dobra).

- [ ] **Step 3: Implementar** `loadType.ts`, `setWork` com o tipo, os tipos novos e as leituras; acertar os testes que montam os tipos à mão.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS, com todo teste de trabalho que já existia passando sem mudar o número esperado (Review Focus 1).

- [ ] **Step 5: Commit**

```bash
git add src/domain/loadType.ts src/domain/loadType.test.ts src/domain/analysis/work.ts src/domain/analysis/work.test.ts src/domain/analysis/evolution.ts src/domain/analysis/evolution.test.ts src/domain/analysis/simulator.ts src/domain/analysis/workoutBreakdown.test.ts src/domain/analysis/comparison.test.ts src/domain/analysis/csv.test.ts src/domain/analysis/testing/benchSessions.ts src/domain/workouts/types.ts src/domain/workouts/prefill.ts src/domain/workouts/prefill.test.ts src/domain/workouts/doneOnly.test.ts src/domain/workouts/progress.test.ts src/domain/workouts/selection.test.ts src/db/repositories/workouts.ts src/db/repositories/workouts.start.test.ts src/db/repositories/workoutQueries.ts src/db/repositories/workoutQueries.test.ts src/db/repositories/analysisQueries.ts src/db/repositories/analysisQueries.test.ts src/domain/analysis/weekVolume.test.ts src/features/workout/exerciseOrder.test.ts src/features/workout/WorkoutExerciseBlock.test.tsx src/features/workout/NotDoneCard.test.tsx src/features/workout/ExerciseDoneCard.test.tsx
git commit -m "feat: count the work of a load recorded per side twice"
```

Se o `pnpm typecheck` apontou mais algum teste, ele entra no `git add` pelo caminho; nenhum some da lista sem ter sido conferido.

### Task 3: O tipo nos repositórios: cadastro, fichas e séries

Desenho, seção 3: "Trocar o tipo … atualiza o cadastro; as séries já feitas ficam como foram anotadas", "Cada série guarda como a carga foi anotada", "Quando o tipo do exercício muda, as cargas previstas dele nas fichas ficam como estão e passam a valer no tipo novo" (decidido pelo usuário: nada é convertido).

**Files:**

- Modify: `src/db/repositories/exercises.ts`, `src/db/repositories/routines.ts`, `src/domain/routines/types.ts`, `src/db/repositories/workouts.ts`, `src/features/workout/ValueStepper.tsx` (só a constante `MAX_LOAD`); os testes que montam `ExerciseListItem` / `ExerciseDetail` à mão, se o `pnpm typecheck` apontar; e os `toEqual` que já existem e passam a ver o campo novo: em `exercises.test.ts`, 'creates an exercise in an existing group' e 'returns the exercise detail with an empty usedIn…' ganham `loadType: 'total'`; em `routines.test.ts`, o `asStored` do arquivo (que já força `measure: 'reps'`) ganha `loadType: 'total'`, porque `readDraft` e o retrato de cada versão passam a levar o tipo
- Test: `src/db/repositories/exercises.test.ts`, `src/db/repositories/routines.test.ts`, `src/db/repositories/workouts.start.test.ts`, `src/db/repositories/workouts.sets.test.ts`

**Interfaces:**

- Consumes: `LoadType`, `MAX_LOAD_GRAMS` (tarefa 2). Esta tarefa não converte nenhuma carga: `convertLoad` não entra aqui.
- Produces:

```ts
// exercises.ts
ExerciseListItem.loadType: LoadType; // and so ExerciseDetail.loadType
SaveExerciseInput.loadType?: LoadType; // absent: 'total' for a new exercise, the current one when editing
/**
 * How the exercise's loads are written from now on. It only stores the type: the planned loads of
 * every routine with the exercise (archived ones too), the routine versions, the done sets and the
 * rows of every workout stay exactly as they are, and no routine version is created. The planned
 * numbers simply start to mean the new type. The same type changes nothing.
 * Throws for an unknown exercise.
 */
export function setExerciseLoadType(db: Db, exerciseId: string, loadType: LoadType): void;
// routines/types.ts
RoutineExerciseDraft.loadType?: LoadType; // the exercise's type, as it is now; absent (older drafts and snapshots) means 'total'
// workouts.ts
export type SetValues = (
  | { kind: SetKind; measure?: 'reps'; loadGrams: number; reps: number }
  | { kind: SetKind; measure: 'time'; loadGrams: number; seconds: number }
) & {
  /** How the load was recorded. Absent: the exercise's type now when a set is done or added; the set's own when it is corrected. */
  loadType?: LoadType;
};
```

Regras:

- `saveExercise`: um exercício novo grava `input.loadType ?? 'total'`; uma edição com um tipo diferente do gravado só troca o tipo do exercício, na mesma transação do resto da edição: nenhuma outra tabela é escrita (não há `convertPlannedLoads`: nada é convertido nas fichas).
- `routines.ts`: `readDraft` e `fitToMeasures` (o `currentMeasures` passa a ler também `exercises.loadType`) põem o `loadType` atual em cada exercício do rascunho; o retrato de uma versão nova o leva junto. `contentKey` não muda: o tipo é do exercício, como a medida, e trocar o tipo não cria versão de ficha.
- `workouts.ts`: toda linha nova de `workout_sets` nasce com o tipo que o exercício tem na hora, como a medida: `insertWorkoutCopy` (a carga prevista da ficha é copiada **como está**: é um número que vale no tipo do exercício, sem conversão), `swapExercise` (as séries passam ao tipo do exercício novo; a carga prevista já vira nula) e `insertAddedExercise`, por um `exerciseLoadTypes(tx, ids)` ao lado de `exerciseMeasures` (e um `exerciseLoadType(tx, id)` ao lado de `exerciseMeasure`). **A linha por fazer de um treino em andamento (regra desta parte):** o `load_type` dela é só o do dia em que nasceu e ninguém o lê até a série ser feita; o `planned_load_grams` dela é um número que ninguém converte, igual ao da ficha, e vale no tipo que o exercício tem quando é lido. Trocar o tipo do exercício no meio do treino não reescreve nenhuma linha.
- `completeSet` e `addCompletedSet` gravam `values.loadType ?? (o tipo atual do exercício da linha)`. `correctSet` grava `values.loadType ?? (o da linha)`. As três escrevem o tipo junto com `load_grams` e **nunca tocam em `planned_load_grams`**; `load_grams` é sempre o número que veio, nunca convertido.
- `MAX_LOAD_GRAMS` de `loadType.ts` substitui a constante privada de mesmo nome e valor em `workouts.ts` e a `MAX_LOAD` de `ValueStepper.tsx` (999,9 kg): o limite de uma carga fica num lugar só.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// exercises.test.ts
it('creates an exercise with a total load unless told otherwise, and saves a per-side one');
it('keeps the load type when an edit does not say it');
it('leaves the planned loads of every routine as they are when its load type changes, archived routines too'); // Review Focus 3
// "Ficha A" (saveTestRoutine) has 'Remada curvada com barra' planned 20 kg (warm-up) and 80 kg; a second routine with
// it is archived; saveExercise(... loadType 'per_side') → still 20_000 and 80_000 in both (and the `updatedAt` of every
// planned set unchanged); routines.currentVersion and the routine_versions rows unchanged
it('changes the load type of a used exercise without touching its done sets'); // done set loadGrams and loadType as before
// describe 'setExerciseLoadType'
it('only stores the type: nothing else is written, and the same type changes nothing'); // planned sets, routine versions,
// workouts and workout sets (pending ones included: their load type and planned load) unchanged
it('throws for an unknown exercise');

// routines.test.ts
it('reads the load type of each routine exercise from the exercise, as it is now');
it('creates no routine version when only the load type of an exercise changed');
// setExerciseLoadType, then saveRoutine with getRoutineDraft(...).draft → changed false
it('keeps the load type in the snapshot of a new version'); // getRoutineVersion(...) exercise loadType 'per_side'
it('opens an old version snapshot without load type as a total load');
// the snapshot of version 1 stripped of loadType (like the test of the measure above): getRoutineVersion gives it as
// stored, saveRoutine with it changes nothing (version stays 1), and getRoutineDraft then says 'total' for every
// exercise (it reads the exercise, never the snapshot): the last assertion is the one that fails before the change

// workouts.start.test.ts
it('copies the load type of each exercise into a started workout, and gives swapped and added exercises their own');
// a per-side exercise (setExerciseLoadType before the start) keeps its 80 kg plan as 80_000: the started rows have
// planned load 80_000 and load type 'per_side', the rows of a swapped or added exercise take that exercise's type

// workouts.sets.test.ts
it('records a set with the load type given, else with the one the exercise has now'); // completeSet and addCompletedSet
it('leaves the planned load of a set alone when it is recorded the other way'); // planned 80_000 → completeSet with
// loadType 'per_side', loadGrams 40_000 → plannedLoadGrams still 80_000, loadGrams 40_000, loadType 'per_side'
it('corrects only the load type of a done set, without converting its load nor touching the exercise'); // Review Focus 4
// correctSet(… loadType 'per_side', loadGrams 20_000) on a total set of 20 kg → loadGrams 20_000, loadType 'per_side',
// getExercise loadType still 'total', plannedLoadGrams as it was
it('keeps the load type of a done set when a correction does not say it');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories`. Expected: FAIL.

- [ ] **Step 3: Implementar** o tipo no cadastro e `setExerciseLoadType` (que só grava o tipo), o tipo no rascunho e no retrato da ficha, e o tipo nas séries do treino.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/exercises.ts src/db/repositories/exercises.test.ts src/db/repositories/routines.ts src/db/repositories/routines.test.ts src/domain/routines/types.ts src/db/repositories/workouts.ts src/db/repositories/workouts.start.test.ts src/db/repositories/workouts.sets.test.ts src/features/workout/ValueStepper.tsx
git commit -m "feat: store the load type of exercises and sets, leaving the planned loads alone"
```

### Task 4: A evolução no tipo do exercício, e a coluna do CSV

Desenho, seção 3: "Na evolução de um exercício, a linha da maior carga, os números, as setas e a lista de séries de cada treino usam o tipo atual do exercício, convertendo, sem marca" (decidido pelo usuário); "No CSV entra uma coluna… (`total` ou `cada_lado`)".

**Files:**

- Modify: `src/domain/analysis/evolution.ts`, `src/domain/analysis/csv.ts`, `src/features/analysis/useEvolution.ts`, `src/features/analysis/ChartsView.tsx`, `src/features/analysis/ExerciseEvolutionScreen.tsx`; as chamadas de `evolutionPoints` nos testes ganham `'total'` (`evolution.test.ts`, `comparison.test.ts` e os que o `pnpm typecheck` apontar); o `toEqual` de `evolution.exercise` em `useEvolution.test.tsx` ('opens on three months, the charts view…') ganha `loadType: 'total'`
- Test: `src/domain/analysis/evolution.test.ts`, `src/domain/analysis/csv.test.ts`, `src/features/analysis/ExerciseEvolutionScreen.test.tsx`, `src/features/analysis/useEvolution.test.tsx`

**Interfaces:**

- Consumes: `LoadType`, `convertLoad` (tarefa 2); `SessionSet.loadType` (tarefa 2); `ExerciseDetail.loadType`, `setExerciseLoadType`, `SetValues.loadType` (tarefa 3); `setLine`, `setsSeparator`, `unbreakableSetsLine`, `visibleColumns` de hoje.
- Produces:

```ts
// evolution.ts
/**
 * As today, with the loads of `maxValue` (reps) and `companion` (time) written in `loadType`, the
 * exercise's type now: a set recorded the other way is converted (`setInType`) before the heaviest is chosen.
 * `workSets` stay as recorded; `total` is the work, each set by its own type.
 */
export function evolutionPoints(sessions: readonly ExerciseSession[], measure: Measure, loadType: LoadType): EvolutionPoint[];
/**
 * The set with its load written in `loadType` (`convertLoad(set.loadGrams, set.loadType, loadType)`) and
 * `loadType` as its type: what the charts, the numbers and the lists show. Display only: the work of a
 * point is counted on the sets as recorded.
 */
export function setInType(set: SessionSet, loadType: LoadType): SessionSet;
/** The sets of a workout as the list writes them, every load in `loadType`, no mark. */
export function setsLine(sets: readonly SessionSet[], loadType: LoadType): string;
// csv.ts — CSV_HEADER gains 'tipo_carga' right after 'carga_kg'; each row writes 'total' or 'cada_lado'
// useEvolution.ts
Evolution.exercise: { id; name; groupName; measure; loadType: LoadType } | null;
// ChartsView.tsx
export function unbreakableSetsLine(sets: readonly SessionSet[], loadType: LoadType): string;
// WorkoutRow props gain loadType: LoadType
```

Regras:

- `evolutionPoints` escolhe a maior carga (`heaviestSet`) e a série mais longa (`longestSet`) sobre cópias das séries por `setInType`; o desempate de hoje não muda. `useEvolution` passa `read.exercise?.loadType ?? 'total'`. Os gráficos, os números, as setas, os resumos por posição e `describeChange` só leem os pontos: ficam todos no tipo atual sem mudar.
- A lista "Treinos com este exercício" (`setsLine` e `unbreakableSetsLine`): cada série passa por `setInType` antes de `setLine`, a mesma conversão (`convertLoad`) dos gráficos e dos números, e **nenhuma marca** (nem "peso total:" nem "(peso total)": não há `setsLineParts`). Uma série sem carga (0) fica como está. `workSets` do ponto continua como foi anotado, porque o trabalho (`total`) precisa do tipo de cada série (a carga convertida e arredondada daria um trabalho diferente: 17,5 no total é 8,8 de cada lado, e 8,8 × 2 não é 17,5). `unbreakableSetsLine` faz o mesmo com os espaços de cada série não separáveis e os do separador normais.
- `ExerciseEvolutionScreen`: com `exercise.loadType === 'per_side'`, logo abaixo da `Tag` do grupo, a linha `carga de cada lado; o trabalho conta os dois lados` (`caption`, `colors.textMuted`). É a marca "cada lado" dos gráficos, dos números e da lista, que não têm lugar para ela em cada valor (decidido pelo usuário).
- CSV: `carga_kg` continua com o número anotado (`formatLoad(set.loadGrams)`); `tipo_carga` diz como ele foi anotado. Nenhuma outra coluna muda.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// evolution.test.ts — repsSet(start, order, kind, loadKg, reps, loadType) from benchSessions
it('chooses the heaviest load in the type asked, converting the sets recorded the other way');
// a session with 40 kg total × 12 and 22,5 kg per side × 10: 'per_side' → maxValue 22_500, companion 10;
// 'total' → maxValue 45_000, companion 10
it('counts the work of each set by its own type in the total'); // 40 total × 12 + 22,5 per side × 10 → 930_000
expect(setsLine([total(40, 12), total(40, 10)], 'total')).toBe('40 × 12, 40 × 10');
expect(setsLine([side(20, 12), side(20, 10)], 'per_side')).toBe('20 × 12, 20 × 10');
expect(setsLine([total(40, 12), total(40, 10)], 'per_side')).toBe('20 × 12, 20 × 10'); // converted, no mark
expect(setsLine([side(20, 12)], 'total')).toBe('40 × 12');
expect(setsLine([side(20, 12), total(40, 10)], 'per_side')).toBe('20 × 12, 20 × 10'); // mixed: all in the same type
expect(setsLine([total(35, 12)], 'per_side')).toBe('17,5 × 12'); // 35 kg is 17,5 a side; 17,5 total would be 8,8
expect(setsLine([plank(45, 'total'), plank(40, 'total')], 'per_side')).toBe('0:45 · 0:40'); // no load
expect(setLine(setInType(side(20, 12), 'total'))).toBe('40 × 12'); // setInType keeps reps, time and kind
// total(kg, reps) and side(kg, reps) are local helpers over repsSet; plank(seconds, type) over the file's timeSet
it('does not change the work of a point when the sets are shown in another type'); // setInType leaves workSets alone:
// total of 40 total × 12 + 22,5 per side × 10 is 930_000 whatever the type asked

// csv.test.ts — HEADER gains 'tipo_carga' after 'carga_kg'; every expected row gains 'total' there
it('writes the load as recorded and how it was recorded'); // a per-side set of 20 kg → '20', 'cada_lado'

// ExerciseEvolutionScreen.test.tsx — evolutionDb(), a workout with 40 kg × 12 (total), then
// setExerciseLoadType(db, exerciseId, 'per_side') and a workout with 22,5 kg × 10 (per side by default)
it('says the loads are per side under the name of a per-side exercise'); // not for a total exercise
it('halves the heaviest load of the workouts recorded as total in a per-side exercise'); // Review Focus 5
// numbers view: the newest block '22,5' with an 'up' difference of '2,5 kg', the older '20' (the 40 kg halved);
// the period sentence '2,5 kg a mais em 3 meses'
it('lists the sets of each workout in the current type of the exercise, with no mark'); // Review Focus 5
// rows '20 × 12' (the 40 kg halved) and '22,5 × 10', and no text 'peso total' anywhere in the list;
// 'trabalho 480 kg' and 'trabalho 450 kg' (the work counts each set by its own type)
it('exports the load as recorded with its type'); // the shared CSV text has '40;…;total' and '22,5;…;cada_lado' cells
// in the columns carga_kg and tipo_carga (the test reads the mocked share call, as the existing export tests do)
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar** `setInType`, a conversão em `evolutionPoints` e nas listas, a linha sob o nome e a coluna do CSV.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis/evolution.ts src/domain/analysis/evolution.test.ts src/domain/analysis/comparison.test.ts src/domain/analysis/csv.ts src/domain/analysis/csv.test.ts src/features/analysis/useEvolution.ts src/features/analysis/ChartsView.tsx src/features/analysis/useEvolution.test.tsx src/features/analysis/ExerciseEvolutionScreen.tsx src/features/analysis/ExerciseEvolutionScreen.test.tsx
git commit -m "feat: show the evolution of an exercise in its load type and export how each load was recorded"
```

### Task 5: O simulador com a carga de um lado

Desenho, seção 3: "O simulador, ao usar a última sessão de um exercício 'cada lado', mostra a carga por lado e calcula o trabalho em dobro."

**Files:**

- Modify: `src/domain/analysis/simulator.ts`, `src/features/analysis/useSimulator.ts`, `src/features/analysis/SimulatorSection.tsx`, `src/features/analysis/CombinationCard.tsx`
- Test: `src/domain/analysis/simulator.test.ts`, `src/features/analysis/SimulatorSection.test.tsx`

**Interfaces:**

- Consumes: `LoadType`, `convertLoad`, `setWork` (tarefa 2); `getLastRepsSession` com o tipo de cada série (tarefa 2); `ExerciseDetail.loadType` (tarefa 3).
- Produces:

```ts
// simulator.ts
export type Combination = {
  sets: number; reps: number; loadGrams: number;
  /** How `loadGrams` is written. Absent: 'total'. */
  loadType?: LoadType;
};
// combinationWork: c.sets * setWork(c.loadGrams, c.reps, c.loadType ?? 'total'), same guards as today
/**
 * As today (the number of sets, the rounded average of the reps, the heaviest load), with every
 * load first written in `loadType`, the exercise's type now; the combination takes that type.
 */
export function fromLastSession(
  sets: readonly { loadGrams: number; reps: number; loadType: LoadType }[],
  loadType: LoadType,
): Combination | null;
// useSimulator.ts
export type SimulatorField = 'sets' | 'reps' | 'loadGrams'; // was keyof Combination
```

Regras:

- `SimulatorSection`: lê o exercício escolhido antes da sessão e passa `exercise.loadType` a `fromLastSession`. `DEFAULT_COMBINATION` e "+ combinação" continuam sem tipo (total).
- `CombinationCard`: com `combination.loadType === 'per_side'`, o rótulo do campo da carga é "Cada lado" no lugar de "Carga", e o leitor de tela diz `` `Carga de cada lado da combinação ${letter}, ${valor} kg, toque para digitar` ``.
- Mudar um número à mão mantém o tipo da combinação (a legenda de onde ela veio some, como hoje); só preencher de novo pela última sessão troca o tipo. Não há seletor no simulador.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// simulator.test.ts — the existing fromLastSession tests pass 'total' and give each set loadType 'total'; and:
expect(combinationWork({ sets: 2, reps: 12, loadGrams: 20_000, loadType: 'per_side' })).toBe(960_000);
expect(combinationWork({ sets: 2, reps: 12, loadGrams: 20_000 })).toBe(480_000); // no type: total
expect(fromLastSession([{ loadGrams: 20_000, reps: 12, loadType: 'per_side' }, { loadGrams: 20_000, reps: 10, loadType: 'per_side' }], 'per_side'))
  .toEqual({ sets: 2, reps: 11, loadGrams: 20_000, loadType: 'per_side' });
expect(fromLastSession([{ loadGrams: 40_000, reps: 12, loadType: 'total' }, { loadGrams: 22_500, reps: 10, loadType: 'per_side' }], 'per_side'))
  .toEqual({ sets: 2, reps: 11, loadGrams: 22_500, loadType: 'per_side' }); // 40 total is 20 a side
expect(fromLastSession([{ loadGrams: 20_000, reps: 12, loadType: 'per_side' }], 'total'))
  .toEqual({ sets: 1, reps: 12, loadGrams: 40_000, loadType: 'total' });

// SimulatorSection.test.tsx
it('fills a per-side exercise with the load of one side under "Cada lado", and twice the work');
// a per-side exercise (setExerciseLoadType) done once with 20 kg × 12 → 'Carga de cada lado da combinação A, 20 kg,
// toque para digitar'; 'Combinação A, 480 kg de trabalho'
it('keeps counting both sides after a number of a per-side combination is changed by hand'); // reps 12 → 10: 400 kg
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/simulator.test.ts src/features/analysis/SimulatorSection.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** o tipo na combinação, em `fromLastSession` e no cartão.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis/simulator.ts src/domain/analysis/simulator.test.ts src/features/analysis/useSimulator.ts src/features/analysis/SimulatorSection.tsx src/features/analysis/SimulatorSection.test.tsx src/features/analysis/CombinationCard.tsx
git commit -m "feat: simulate a per-side exercise with the load of one side and twice the work"
```

### Task 6: O campo "Tipo de carga" no cadastro, e a coluna da carga prevista na ficha

Desenho, seção 3, itens 1 e 2, e "As séries previstas da ficha seguem o tipo do exercício: a carga prevista de um exercício 'cada lado' é a de um lado" (e nada é convertido quando o tipo muda: decidido pelo usuário). Tela 38, quadro 1.

**Files:**

- Modify: `src/features/exercises/ExerciseForm.tsx`, `src/features/routines/PlannedSetRow.tsx`, `src/features/routines/PlannedSetsScreen.tsx`, `src/features/routines/routineDraftOps.ts`, `src/features/routines/useRoutineEditor.ts`; em `useRoutineEditor.test.tsx`, os dois `toEqual` de um exercício do rascunho que já existem ('adds exercises at the end with two work sets and no forecast' e 'replaces an exercise and keeps its sets') ganham `loadType: 'total'`
- Test: `src/features/exercises/ExerciseFormScreen.test.tsx`, `src/features/routines/PlannedSetsScreen.test.tsx`, `src/features/routines/useRoutineEditor.test.tsx`

**Interfaces:**

- Consumes: `LoadType` (tarefa 2); `SaveExerciseInput.loadType`, `ExerciseDetail.loadType`, `RoutineExerciseDraft.loadType` (tarefa 3); `Segmented` de `src/ui/Segmented.tsx`.
- Produces:

```ts
// routineDraftOps.ts
export function newRoutineExercise(exercise: { id: string; name: string; groupName: string; measure: Measure; loadType: LoadType }): RoutineExerciseDraft;
// PlannedSetRow.tsx
PlannedSetRow props gain loadType: LoadType;
export function PlannedSetsColumns(props: { measure: Measure; loadType: LoadType }): ReactElement;
// ReactElement is a type import from 'react' (there is no global JSX namespace); the existing components leave the return type out
```

Regras:

- `ExerciseForm`: logo abaixo de "Como se mede", com o mesmo estilo (`styles.measure`), o rótulo "Tipo de carga" e um `Segmented` com `[{ value: 'total', label: 'Peso total' }, { value: 'per_side', label: 'Cada lado' }]`; embaixo, **só com "Cada lado"**, uma linha `caption` `colors.textMuted`: "Você anota o peso de um lado só; o app conta em dobro no trabalho." (como o quadro 1 da tela 38; com "Peso total" não há linha nenhuma, decidido pelo usuário). O campo aparece em todo exercício, por repetições ou por tempo. Um exercício novo começa em "Peso total"; uma edição, no gravado. `hasChanges` conta a troca; `save` passa `loadType`.
- Trocar o tipo e salvar só grava o tipo (tarefa 3): as cargas previstas das fichas ficam como estão e passam a valer no tipo novo; o formulário não pergunta nem avisa nada a mais. Pelo mesmo motivo, `replaceExercise` do editor da ficha continua mantendo as séries previstas como estão (`replaceExerciseAt`): se os dois exercícios têm tipos diferentes, o número fica e passa a valer no tipo do exercício novo (consequência da resposta 6 do usuário, decidido: não se converte).
- Ficha: `PlannedSetsScreen` passa `exercise.loadType ?? 'total'`; com "cada lado", o título da coluna da carga é "Cada lado" no lugar de "Carga", e o campo diz ao leitor de tela `` `Carga de cada lado do ${label}` ``. `useRoutineEditor.addExercises` e `replaceExercise` passam `exercise.loadType` a `newRoutineExercise`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// ExerciseFormScreen.test.tsx
it('creates an exercise with "Peso total" unless "Cada lado" is chosen'); // getExercise(db, id)?.loadType
it('shows "Tipo de carga" under "Como se mede", also for an exercise by time');
it('explains "Cada lado" under the choice and says nothing for "Peso total"'); // the sentence is there with 'Cada lado'
// chosen and gone with 'Peso total', for a new exercise and for an existing one
it('saves the changed load type of an existing exercise and leaves its planned loads as they are');
// 'Remada curvada com barra' in "Ficha A" planned 80 kg → 'Cada lado' → Salvar → loadType 'per_side', planned still 80_000
it('asks before leaving after only the load type changed'); // 'Sair sem salvar?'
it('does not ask when the load type goes back to the stored one');

// PlannedSetsScreen.test.tsx
it('titles the load column "Cada lado" for a per-side exercise, and names its fields so');
// 'Carga de cada lado do trab. 1'; a total exercise keeps 'Carga' and 'Carga do trab. 1'

// useRoutineEditor.test.tsx
it('adds an exercise to the routine with the load type of its registration');
it('keeps the planned loads when an exercise is replaced by one with another load type'); // the number stays; the draft
// exercise takes the new type
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/exercises src/features/routines`. Expected: FAIL.

- [ ] **Step 3: Implementar** o campo no formulário e o tipo na ficha.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/exercises/ExerciseForm.tsx src/features/exercises/ExerciseFormScreen.test.tsx src/features/routines/PlannedSetRow.tsx src/features/routines/PlannedSetsScreen.tsx src/features/routines/PlannedSetsScreen.test.tsx src/features/routines/routineDraftOps.ts src/features/routines/useRoutineEditor.ts src/features/routines/useRoutineEditor.test.tsx
git commit -m "feat: choose the load type of an exercise and plan its sets in that type"
```

### Task 7: A "última vez" e o número preenchido no tipo do cartão

Desenho, seção 3: "A frase 'última vez', o número que já vem preenchido e as setas acompanham o tipo escolhido… Uma série anotada do outro jeito é convertida para comparar igual com igual" (decidido). Só funções puras: nenhuma tela muda nesta tarefa.

**Files:**

- Modify: `src/domain/workouts/prefill.ts`, `src/domain/workouts/lastTimeLine.ts`
- Test: `src/domain/workouts/prefill.test.ts`, `src/domain/workouts/lastTimeLine.test.ts`

**Interfaces:**

- Consumes: `LoadType`, `convertLoad` (tarefa 2); `PastSet.loadType`, `WorkoutSet.loadType` (tarefa 2).
- Produces:

```ts
// prefill.ts
export type LastValues = {
  measure: Measure;
  /** How `loadGrams` is written. Absent: 'total'. */
  loadType?: LoadType;
  loadGrams: number | null; reps: number | null; seconds: number | null;
};
// lastTimeValues copies the set's loadType
/** The last time with the done load of each of its sets written in `to` (planned loads are left as they are). */
export function lastTimeIn(last: LastTime | null, to: LoadType): LastTime | null;
/** Today's sets with the done load of each written in `to` (planned loads are left as they are). */
export function setsIn(sets: readonly WorkoutSet[], to: LoadType): WorkoutSet[];
/** A last-time value with its load written in `to`. */
export function valuesIn(values: LastValues, to: LoadType): LastValues;
// lastTimeLine.ts — `current` gains `loadType?: LoadType` (absent: 'total'); `last` is first written in it
export function lastTimeLine(
  current: { measure: Measure; loadType?: LoadType; loadGrams: number | null; reps: number | null; seconds: number | null },
  last: LastValues | null,
): LastTimeLine;
```

Regras:

- As três conversões usam só `convertLoad` e só na carga **anotada** (`loadGrams`): uma carga nula continua nula, e o resto da série fica igual (inclusive `loadType`, que passa a ser `to`). **A carga prevista (`plannedLoadGrams`) nunca é convertida**, nem na última vez nem nas séries de hoje: ela não tem tipo próprio e vale no tipo que o exercício tem quando é lida (decidido pelo usuário: trocar o tipo não mexe nas fichas).
- `prefillSet` e `prefillSeconds` não mudam: quem chama (tarefa 8) passa as séries de hoje e a última vez com a carga anotada já escrita no tipo do cartão, e a carga prevista de hoje como está. Assim `applyTodaysDifference` é tirada num tipo só, e a regra de "a previsão mudou" compara dois números previstos crus (o da última vez e o de hoje): uma ficha que ninguém editou depois de o tipo mudar não conta como previsão mudada, e a carga vem da última vez, convertida; uma ficha editada conta, e o número editado vale no tipo do cartão.
- `lastTimeLine` escreve e compara a carga da última vez no tipo de `current`; como a metade já é arredondada aos 100 g, a seta compara o número que aparece.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// lastTimeLine.test.ts
expect(lastTimeLine(
  { measure: 'reps', loadType: 'per_side', loadGrams: 20_000, reps: 12, seconds: null },
  { measure: 'reps', loadType: 'total', loadGrams: 35_000, reps: 12, seconds: null },
)).toMatchObject({ lastText: 'última vez 17,5 kg × 12', diffs: [{ field: 'load', direction: 'up', text: '2,5 kg' }] }); // frame 2
expect(lastTimeLine(
  { measure: 'reps', loadType: 'total', loadGrams: 40_000, reps: 12, seconds: null },
  { measure: 'reps', loadType: 'per_side', loadGrams: 17_500, reps: 12, seconds: null },
)).toMatchObject({ lastText: 'última vez 35 kg × 12', diffs: [{ field: 'load', direction: 'up', text: '5 kg' }] }); // frame 4
it('draws no load arrow when half of the last total is the load on the card'); // Review Focus 2:
// current per_side 8_800, last total 17_500 → lastText 'última vez 8,8 kg × 12', no load diff
it('reads a current and a last value without load type as total'); // the existing tests keep passing unchanged

// prefill.test.ts — with the file's own builders of LastTime and WorkoutSet, given loadType
it('fills a per-side set with half of the total done last time, and a total set with twice a side');
// prefillSet({ …, lastSameVariation: lastTimeIn(lastWith35kgTotal, 'per_side') }).loadGrams === 17_500
it('does not take a plan left alone when the type changed for a changed plan'); // Review Focus 3
// last time: planned 80_000 and done 80_000, both total; today the routine still plans 80_000 (nobody converts it) in
// an exercise that is per side now → prefillSet with lastTimeIn(last, 'per_side') gives 40_000 from the last time
// (from 'last', not 'plan-changed'); with today's plan edited to 60_000 it gives 60_000 (from 'plan-changed')
it('leaves the planned loads of the last time and of today as they are'); // lastTimeIn and setsIn: plannedLoadGrams equal
it('applies today\'s difference within one type'); // a done set today 22,5 per side against 40 total last time
// (20 a side) → the next set gets the last one's 20 + 2,5 = 22_500, with setsIn(today, 'per_side')
expect(valuesIn({ measure: 'reps', loadType: 'total', loadGrams: 35_000, reps: 12, seconds: null }, 'per_side'))
  .toEqual({ measure: 'reps', loadType: 'per_side', loadGrams: 17_500, reps: 12, seconds: null });
expect(lastTimeIn(null, 'per_side')).toBeNull();
it('marks the load type of each last-time value'); // lastTimeValues
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/workouts`. Expected: FAIL (`lastTimeIn` não existe; a última vez sai sem converter).

- [ ] **Step 3: Implementar** `lastTimeIn`, `setsIn`, `valuesIn`, o tipo em `lastTimeValues` e a conversão em `lastTimeLine`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/workouts/prefill.ts src/domain/workouts/prefill.test.ts src/domain/workouts/lastTimeLine.ts src/domain/workouts/lastTimeLine.test.ts
git commit -m "feat: write the last time and the prefilled load in the load type of the set"
```

### Task 8: O tipo no estado da tela de registrar série, e na tabela de comparação

Desenho, seção 3, itens 5 a 9 e "Onde aparece carga". Nenhuma peça nova de tela: a frase e a folha são da tarefa 9. A tabela sob os halteres não muda de nome nem de forma (a linha da carga segue "carga", também numa série por lado; decidido pelo usuário): só os números da comparação ligada vêm convertidos, e isso é dado do hook.

**Files:**

- Modify: `src/features/workout/useLogSet.ts`
- Test: `src/features/workout/useLogSet.test.tsx`

**Interfaces:**

- Consumes: `LoadType`, `convertLoad` (tarefa 2); `setExerciseLoadType` (só grava o tipo), `SetValues.loadType` (tarefa 3); `lastTimeIn`, `setsIn`, `valuesIn`, `lastTimeLine` com `loadType` (tarefa 7); `WorkoutExercise.defaultLoadType`, `WorkoutSet.loadType` (tarefa 2); no hook, `edit`, `update`, `run`, `attempt`, `notifyWorkoutsChanged`, `lastTimeFor`, `items`, `exerciseComplete` (da parte 1, tarefa 9), `timedStep` (da parte 1, tarefa 10), `canRemove`, `selectedSetId`, `removeSet` (da parte 1, tarefa 11).
- Produces:

```ts
// useLogSet.ts — new members of LogSet
/** Of the card: a set to do in the exercise's type now; a done set as stored, or as switched in its correction. */
loadType: LoadType;
/**
 * A set to do: the exercise takes `next` from now on (setExerciseLoadType, which only stores the type) and
 * the number on the card is converted to stay the same weight; no routine and no other set is touched.
 * A done set under correction: only this set, number unchanged, saved with "Salvar correção".
 */
setLoadType(next: LoadType): void;
// Edits gains loadType?: LoadType (only in a correction)
```

Regras do hook:

- `loadType` = `mode === 'correct'` ? `edits?.loadType ?? selectedSet.loadType` : `exercise?.defaultLoadType ?? 'total'`.
- O número preenchido no tipo do cartão: o `PrefillInput` passa a ter `sets: setsIn(sets, loadType)`, `planned.loadGrams` = `selectedSet.plannedLoadGrams` **como está** (um número que ninguém converte: vale no tipo do cartão), e `lastSameVariation` / `lastAnywhere` por `lastTimeIn(…, loadType)`. O `base` de uma série feita em correção continua o número gravado, sem conversão.
- `lastTimeFor` passa `loadType` no `current` de `lastTimeLine`, que converte a última vez (tarefa 7).
- `canSave` de uma correção conta também `loadType !== selectedSet.loadType`; `confirm` grava `values.loadType = loadType`.
- `setLoadType(next)`, igual ao atual: nada. Em correção: `edit({ loadType: next === selectedSet.loadType ? undefined : next })`. Numa série por fazer (ou na série a mais provisória): `attempt('trocar o tipo de carga', () => setExerciseLoadType(db, exercise.exerciseId, next))`; se falhar, nada muda (o erro já foi relatado); se gravar, `edit({ loadGrams: convertLoad(loadGrams, loadType, next) })` quando `loadGrams !== null` e `notifyWorkoutsChanged()`. A seleção não muda, então o número convertido continua no cartão depois que o treino é lido de novo e `exercise.defaultLoadType` passa a ser `next`. Não passa por `run`: `run` volta à série da vez e apaga as edições.
- **Treino em andamento, linhas por fazer (decidido aqui, consequência da resposta 6 do usuário):** só o número do cartão da série da vez é convertido na troca (20 de cada lado ↔ 40 no total: o número preenchido acompanha o tipo, resposta 7). A `planned_load_grams` de toda linha por fazer do mesmo treino, como a das fichas, **não é convertida**: dali em diante vale no tipo novo do exercício, e é isso que `prefillSet` lê (`planned.loadGrams` cru, no tipo do cartão); o `load_type` dessas linhas continua o do dia em que nasceram e o hook nunca o lê (o tipo do cartão de uma série por fazer é o `exercise.defaultLoadType`). Exemplo: a ficha prevê 40 de cada lado e o usuário troca para o total na 1ª série: o cartão da 1ª passa de 40 para 80, e as séries seguintes, sem última vez, vêm com 40, agora de soma (o que o usuário ajusta no cartão, como sempre). As séries já feitas ficam como foram anotadas.
- Itens da fileira:
  - com a comparação ligada (`view.showLast`), tudo no tipo do exercício: o `today` das séries feitas com a carga convertida (`convertLoad(set.loadGrams, set.loadType, exercise.defaultLoadType)`, nula continua nula) e `last` por `valuesIn(lastValues[index], exercise.defaultLoadType)` (`'none'` continua `'none'`); nunca se compara lado com soma;
  - sem ela, como hoje: cada série feita com a carga anotada, sem conversão, e a da vez com o número do cartão. A `PlateBar` e o `WorkoutExerciseBlock` não mudam: o cabeçalho "carga" fica em toda série.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useLogSet.test.tsx — the file's startWorkout / finishEarlierWorkout / renderLogSet; a per-side exercise by
// setExerciseLoadType(db, exerciseId(db, 'Remada curvada com barra'), 'per_side')
it('gives the card the type of the exercise for a set to do, and the stored one for a done set');
it('fills a set to do of a per-side exercise with half of the total recorded last time, and compares in that type');
// last time done as total; loadGrams is half of it, lastTime.lastText in that half, no load diff
it('switches a set to do to the other type, converting the number and storing the type in the exercise'); // Review Focus 3
// per side 20_000 → setLoadType('total') → loadGrams 40_000, loadType 'total', getExercise loadType 'total';
// → setLoadType('per_side') → 20_000
it('caps a converted load at 999,9 kg and leaves an empty load empty'); // Review Focus 3
it('records a set with the type of the card'); // confirm → the set's loadType 'per_side'
it('keeps the done sets of the workout as recorded when the exercise switches type'); // Review Focus 3
it('switches a done set under correction without converting its number nor touching the exercise'); // Review Focus 4
// canConfirm false → setLoadType('per_side') → canConfirm true, loadGrams unchanged → confirm → that set 'per_side',
// the exercise still 'total'; setLoadType back to the stored type → canConfirm false
it('changes nothing when the switch of a set to do cannot be saved'); // Review Focus 3
// jest.spyOn(exercisesRepository, 'setExerciseLoadType').mockImplementation(() => { throw new Error('disk') }) →
// loadType and loadGrams unchanged; listErrors(db) has the failure with the screen 'Registrar série'
it('gives the comparison table every load in the type of the exercise, and the plain table the loads as recorded');
// a done total set of 40 kg in a per-side exercise: plain → today.loadGrams 40_000 (as recorded); after
// toggleLast() → today.loadGrams 20_000, last converted
it('reads the planned load of a set to do as it is, in the type of the card'); // Review Focus 3: the workout started
// as total (planned 80_000, rows 'total'), then setExerciseLoadType(…, 'per_side') → the card is per side and fills 80_000
// (not 40_000), the routine's planned loads unchanged; after setLoadType('total') the card number goes 80_000 →
// 160_000 (converted) while the next pending set still fills its planned 80_000, now as a total; no row rewritten
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar** `loadType` e `setLoadType` no hook, o preenchimento no tipo do cartão e os itens da comparação no tipo do exercício.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/useLogSet.ts src/features/workout/useLogSet.test.tsx
git commit -m "feat: keep the load type of the set card and compare in the type of the exercise"
```

### Task 9: A frase sob a carga e a folha "Tipo de carga"

Desenho, seção 3, itens 3 a 6; tela 38, quadros 2 (`.v38-total`), 3 (`.v38-sheet`, `.v38-opt`) e 4.

**Files:**

- Create: `src/features/workout/LoadTypeLine.tsx`
- Modify: `src/features/workout/SetCard.tsx`, `src/ui/OptionSheet.tsx`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/features/workout/LoadTypeLine.test.tsx`, `src/ui/OptionSheet.test.tsx`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `LoadType`, `LOAD_TYPE_WORDS`, `workLoadGrams` (tarefa 2); `formatLoad`; `logSet.loadType`, `logSet.setLoadType` (tarefa 8); `OptionSheet` com `closeLabel` e `Option.switchValue` (da parte 1, tarefa 13); `log-set-scroll`, `log-set-foot`, `UNIT_TEXT_INSET` e o respiro antes do pé (da parte 1, tarefa 14); `Editing` de `SetCard.tsx`.
- Produces:

```ts
// LoadTypeLine.tsx
/**
 * The line under the load of the set card (mockup 38): the selector of the load type and, for a load
 * per side, the sum in the accent colour ("40 kg no total"). Without `onPress` it is plain text.
 */
export function LoadTypeLine(props: { loadType: LoadType; loadGrams: number | null; onPress?: () => void }): ReactElement;
// ReactElement is a type import from 'react' (there is no global JSX namespace); the existing components leave the return type out
// OptionSheet.tsx
Option.description?: string; // a line under the label
// new optional prop
subtitle?: string; // a line under the title
// SetCard.tsx — new prop
onPressLoadType: () => void;
```

Regras:

- `LoadTypeLine`: uma fileira centrada na largura do cartão, `gap` 8. O seletor tem o desenho de `UnitSelector` (borda 1 `colors.line3`, raio `radius.sm`, `paddingVertical` 3, texto `label` `colors.textSecondary`, ícone `chevron-down` 14), mas com `paddingLeft` 8 e `paddingRight` 4 (os de `UnitSelector` são 6 e 2: a linha não se alinha a nenhuma coluna, então não herda o `UNIT_TEXT_INSET`), com `LOAD_TYPE_WORDS[loadType]`, `hitSlop` 8, `accessibilityRole="button"` e `accessibilityLabel` `"Tipo de carga: cada lado, 40 kg no total"` (sem carga: `"Tipo de carga: cada lado"`; total: `"Tipo de carga: peso total"`). Sem `onPress`: o mesmo texto, sem borda, sem ícone e sem papel de botão. Só com "cada lado" e carga, depois dele: `` `${formatLoad(workLoadGrams(loadGrams, 'per_side'))} kg` `` (`label`, `fontFamilies.semiBold`, `colors.accent`) e " no total" (`label`, `colors.textMuted`). Nunca no "kg" da linha da carga.
- `SetCard`, só no passo dos campos (nunca no cronômetro): a carga e a frase numa `View` com `gap` 6, e entre ela e a linha das repetições (ou do tempo) o `gap` de hoje (`spacing.xl`). A soma segue o número digitado (`editing?.field === 'load' ? editing.value : logSet.loadGrams`). Com o teclado aberto em qualquer campo, `onPress` fica de fora (o tipo não muda no meio da digitação, como a unidade).
- `LogSetScreen`: estado `loadTypeOpen`; a `OptionSheet` `title="Tipo de carga"`, `subtitle` "Como você anota o peso deste exercício." (o mesmo texto no treino e na correção de uma série feita: decidido pelo usuário; a troca na correção continua valendo só para aquela série, e não há ternário), `value={logSet.loadType}`, `options` `[{ value: 'total', label: 'Peso total', description: 'o número é a soma: conta uma vez' }, { value: 'per_side', label: 'Cada lado', description: 'o número é o peso de um lado: conta em dobro' }]`; escolher fecha a folha e chama `logSet.setLoadType`. A folha desenha o "Cancelar" onde está o pé: `loadTypeOpen` entra no `overFoot` da tela (`menuOpen || measureOpen || skipAsked || endAsked`), que vai para o `covered` do `LogSetFoot`, e um toque duplo em "Cancelar" (ou na escolha, que também fecha a folha) não cai em "Concluir série".
- `OptionSheet`: `subtitle` em `caption` `colors.textMuted` sob o título; `description` em `caption` `colors.textMuted` sob o rótulo, os dois numa coluna `flex: 1`. O nome acessível de cada linha continua sendo o rótulo (`accessibilityLabel`) e a `description` vai em `accessibilityHint`, para o papel `radio` com o nome "Peso total" (como os testes buscam) não virar "Peso total o número é a soma…". As folhas que não passam os dois não mudam.
- Leiaute: as regras da parte 1 continuam valendo com a linha a mais (as duas linhas de valor alinhadas entre si; o cartão nunca encostado no pé, com o conteúdo rolando por baixo dele). A frase fica dentro do cartão, na rolagem; nada muda no pé nem nos espaços da tarefa 14 da parte 1.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// LoadTypeLine.test.tsx
it('says "cada lado" and the sum in the accent colour'); // 20_000 → '40 kg' with color colors.accent, ' no total'
it('says only "peso total" for a total load'); // no 'no total'
it('leaves the sum out while there is no load');
it('is a button that says the type and the sum, and plain text without onPress');

// OptionSheet.test.tsx
it('writes a subtitle under the title and a line under each option that has one');

// LogSetScreen.test.tsx, describe 'the load type' — the file's fixture / renderLogSet; a per-side exercise by
// setExerciseLoadType(db, exerciseId(db, 'Remada curvada com barra'), 'per_side')
it('shows "peso total" under the load of an exercise as registered today');
it('shows "cada lado" and the sum under the load of a per-side exercise, and the sum follows the pad');
// open the pad on the load, type 25 → '50 kg'
it('opens "Tipo de carga" from the phrase, with both choices, their lines and the current one checked');
it('switches a set to do to "Cada lado": the number becomes half, the next workout comes that way, the done sets stay'); // Review Focus 3
it('switches only a done set under correction, keeping its number, and saves it with "Salvar correção"'); // Review Focus 4
// the sheet has the same subtitle 'Como você anota o peso deste exercício.' as in the workout; after saving, getWorkoutAnalysis(db, …) work of that workout doubles
// once it is ended (finishWorkout)
it('offers no selector while the number pad is open'); // no button 'Tipo de carga: …', the text stays
it('keeps the phrase out of the stopwatch steps of a timed exercise, and shows it once the time is marked');
it('keeps the phrase inside the scrolling card'); // within(getByTestId('log-set-scroll')).getByText('cada lado');
// queryByTestId('log-set-foot') outside it (da parte 1, tarefa 14)
it('ignores a tap on "Concluir série" 100 ms after "Cancelar" of the load type sheet'); // inside describe 'after a sheet or a
// question over the foot closes', same shape as the test of the measure sheet there (openPastTheGuard, then press
// 'Tipo de carga: …', 'Cancelar', wait 100 ms → not written; wait the rest of ACTION_CHANGE_GUARD_MS → written);
// it fails without `loadTypeOpen` in `overFoot`
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/ui/OptionSheet.test.tsx src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar** `LoadTypeLine`, a frase no cartão, `subtitle` e `description` na `OptionSheet` e a folha na tela.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/LoadTypeLine.tsx src/features/workout/LoadTypeLine.test.tsx src/features/workout/SetCard.tsx src/ui/OptionSheet.tsx src/ui/OptionSheet.test.tsx src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: show and switch the load type under the load of the set card"
```

### Task 10: O desenho registra o que o plano decidiu

Só texto. Leia o desenho no HEAD (ele pode ter mudado desde este plano) e só acrescente linhas, marcadas "(proposta, do plano)", sem reescrever as que estão lá. As respostas do usuário (marcadas "decidido pelo usuário em 02/12/2026") já estão na seção 3, escritas pelo orquestrador antes da tarefa 1: esta tarefa não as repete nem as contradiz.

**Files:**

- Modify: `docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md`

- [ ] **Step 1: Atualizar o texto** — na seção 3: o dobro para no limite de 999,9 kg (600 kg de cada lado vira 999,9 no total); a frase não aparece no cronômetro, só com o tempo marcado; no simulador, o campo da carga de uma combinação "cada lado" se chama "Cada lado", e mudar um número à mão não muda o tipo; na ficha, a coluna da carga prevista de um exercício "cada lado" se chama "Cada lado", e trocar um exercício na ficha mantém o número previsto (que passa a valer no tipo do exercício novo); numa série por fazer de um treino em andamento, a carga prevista (cópia da ficha) não é convertida quando o tipo muda: só o número do cartão da série da vez é convertido, e as séries seguintes leem o número previsto no tipo novo. Em "O que muda no banco": o tipo fica em `exercises.load_type` e em cada linha de `workout_sets.load_type`, que diz como a carga anotada foi escrita (a série por fazer guarda o tipo do dia em que nasceu e ninguém o lê até ela ser feita); as séries previstas das fichas não têm coluna, e a carga prevista não tem tipo próprio.

- [ ] **Step 2: Conferir** — Run: `pnpm format:check`. Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md
git commit -m "docs: record what the plan of part 2 settled in the design after 1.0.0"
```

### Task 11: Versão 1.2.0 nos celulares (feita pelo orquestrador)

Ver a seção seguinte. A versão anterior é a 1.1.0 (partes 1 e 3, `android.versionCode` 6), já publicada e etiquetada `v1.1.0` na `main` antes desta parte começar; esta parte sai sozinha como 1.2.0 por cima dela.

**Files:**

- Modify: `app.json` (`version` `1.2.0`, `android.versionCode` `7`), `package.json` (`version` `1.2.0`), `README.md`

- [ ] **Step 1: Subir a versão e rodar todas as verificações** — `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`, e `git diff --stat v1.1.0 -- drizzle src/db/schema.ts` (o último esquema publicado). Expected: PASS, e o `diff` só com a pasta `drizzle/<timestamp>_load_type/`, `drizzle/migrations.js` e `src/db/schema.ts`.

- [ ] **Step 2: Provar a atualização no emulador (o passo que mais importa)** — o emulador (`bash scripts/emulator.sh`, AVD `fit-track-s23`) com a versão anterior e os dados de teste (a 1.1.0, compilada da etiqueta `v1.1.0` numa cópia de trabalho fora do repositório em x86_64 e instalada com `adb install -r`; sem ela, a 1.0.0, da etiqueta `v1.0.0`), com pelo menos um treino encerrado com séries por repetições e uma série por tempo com carga. Antes de instalar: capturas do histórico das Análises (o trabalho de cada treino), da análise de um treino e da evolução de um exercício; `bash .superpowers/tools/dbsnap.sh antes-1.2.0`. `FITTRACK_ARCHS=x86_64 bash scripts/build-apk.sh` e copiar `dist/fit-track-1.2.0.apk` para `.superpowers/tools/out/fit-track-1.2.0-x86_64.apk` (o passo 4 grava o arm64 no mesmo nome); `adb -s emulator-5554 install -r` dessa cópia, que tem de dizer `Success` (falhou por assinatura ou versão: parar, nunca desinstalar); abrir o app; `bash .superpowers/tools/dbsnap.sh depois-1.2.0` e `diff` dos dois arquivos. Expected: a única linha diferente é `count __drizzle_migrations` (uma a mais); `bash .superpowers/tools/adbx.sh logs` sem queda nem erro de JS. Depois, com o mesmo acesso de root e o mesmo caminho do banco que o `dbsnap.sh` usa (`/data/data/io.github.pleaobraga.fittrack/files/SQLite/`), `select load_type, count(*) from exercises group by load_type;` e o mesmo para `workout_sets`. Expected: só `total|<todas as linhas>`. As mesmas capturas de antes, com os mesmos números de trabalho e de carga. Repetir a prova partindo da 0.4.0 (`.superpowers/tools/fit-track-0.4.0-x86_64.apk`, num emulador limpo com dados de teste), que é o que um celular ainda na 0.4.0 vai fazer (a migração desta parte também é coberta, da 0.4.0, pelo teste da tarefa 1, que parte das cinco pastas antigas).

- [ ] **Step 3: Percorrer à mão no emulador** — a lista da seção seguinte, com capturas, numa tela de 360 dp e na do S23.

- [ ] **Step 4: Compilar e instalar** — `bash scripts/build-apk.sh` (arm64, mesma assinatura) e, com o usuário presente, `bash scripts/install-apk.sh <ip:porta>` em cada celular, por cima do que estiver lá. O S23 só respondeu na rede Wi-Fi de 2,4 GHz; no Redmi, "Instalar via USB" ligado e o aviso aceito na tela. Nunca desinstalar.

- [ ] **Step 5: Conferência no aparelho, com o usuário** — a mesma lista, com os dados reais dele: o histórico e a evolução com os mesmos números de antes; ele marca "Cada lado" num exercício articulado e acerta à mão, pela correção, um treino antigo dele; o trabalho daquele treino dobra na análise, e só o dele; e confere que as fichas dele não mudaram de número (80 continua 80, agora de cada lado).

- [ ] **Step 6: Documentar e publicar** — README: "Released as `v1.2.0`", e na linha "After 1.0.0…" (que a 1.1.0 trouxe, com as partes 1 e 3) a parte 2 (o tipo de carga, "peso total" ou "cada lado", com o trabalho em dobro), "released as `v1.2.0`". `git merge --no-ff` do ramo na `main`, etiqueta `v1.2.0` e envio ao GitHub (autorizado pelo usuário ao fim de cada entrega), conferindo antes o e-mail noreply dos commits e que nada de `.superpowers/`, `android/`, `dist/` ou chave vai junto.

- [ ] **Step 7: Lembrar o usuário do que vem** — sem esperar ele pedir: as partes 4 e 5 (locais com carga e ajustes, a tela dos locais e a ficha por local), o que este plano deixou em aberto (a última pergunta da seção "Perguntas em aberto") e, da lista dele para depois da 1.0.0, os dados de teste do emulador, o estudo do Garmin e a rodada de cores.

---

## Para a tarefa 11: o que conferir à mão

No emulador (passo 3) e depois no aparelho (passo 5), cada linha OK / PROBLEMA / NÃO DEU PARA CONFERIR, com o nome da captura:

- Atualização: o histórico das Análises, a análise de um treino e a evolução de um exercício mostram os mesmos números de antes da instalação; um exercício qualquer abre no cadastro com "Peso total".
- Cadastro: "Tipo de carga" logo abaixo de "Como se mede", também num exercício por tempo; a linha que explica aparece só com "Cada lado" (e some com "Peso total"); trocar e sair pergunta "Sair sem salvar?"; salvar "Cada lado" num exercício de uma ficha NÃO mexe na carga prevista da ficha (80 continua 80, agora de cada lado; comparar com a tela 38, quadro 1).
- Ficha: a coluna "Cada lado" nas séries previstas de um exercício por lado, com os mesmos números de antes; o histórico de versões da ficha não ganhou versão nova com a troca; trocar o exercício de uma linha por outro de tipo diferente mantém o número.
- Treino com um exercício "cada lado": sob a carga, "cada lado ▾" e "40 kg no total" em amarelo, que muda com os botões e com o número digitado; a "última vez" por lado, com a seta certa; tocar em "cada lado" abre "Tipo de carga" com as duas linhas (quadro 3); trocar para "Peso total" dobra o número do cartão, a frase fica só "peso total ▾" e a "última vez" vira soma (quadro 4); o próximo treino já vem com o tipo novo, e a carga prevista da ficha aparece como está, agora no tipo novo; com o teclado aberto, a frase não é botão.
- Correção: tocar numa série feita, trocar o tipo na frase (a folha tem o mesmo subtítulo do treino); o número fica, "Salvar correção" acende, o cadastro não muda; a análise do treino, depois de encerrado, conta só aquela série em dobro.
- Tabelas: sob os halteres, a linha da carga segue "carga" também nas séries por lado (no treino, no resumo e no treino encerrado), com o número anotado; com a comparação ligada, as duas colunas no tipo do exercício, ainda com "carga".
- Cartão: a linha a mais não desalinha "kg" e "reps"; o cartão não encosta no "Concluir série", também com o nome do exercício em duas linhas e com a fonte do sistema maior (rola por baixo do pé); a frase não aparece no cronômetro, só depois do tempo marcado.
- Evolução de um exercício que virou "cada lado": "carga de cada lado; o trabalho conta os dois lados" sob o nome; a maior carga dos treinos antigos pela metade; a lista com os números dos treinos antigos convertidos (40 × 12 vira 20 × 12), sem marca; o CSV com `tipo_carga`.
- Simulador: "Usar a última sessão" num exercício por lado mostra o campo "Cada lado", a carga de um lado e o trabalho em dobro; mudar as repetições à mão mantém o dobro.

---

## Respondido pelo usuário em 02/12/2026

O que mudou o plano (1, 4, 5, 6, 8) e o que ele confirmou como estava (2, 3, 7, 9, 10, 11). Tudo isto já está na seção 3 do desenho.

1. **Tabela sob os halteres, série por lado:** a linha continua "carga" (nada de "lado"), com o número anotado (a comparação desligada), como antes. (Mudou: o plano propunha "lado".)
2. **Tabela de comparação, com a comparação ligada:** as duas colunas no tipo atual do exercício, convertidas só na tela. (Confirmado.)
3. **Teclado de números aberto:** a frase fica à vista e só troca o tipo depois que o teclado fecha. (Confirmado.)
4. **Folha "Tipo de carga" na correção de uma série feita:** o mesmo texto do treino, sem subtítulo próprio; a troca vale só para aquela série. (Mudou: o plano propunha "Como o peso desta série foi anotado.".)
5. **Cadastro, linha de ajuda sob "Tipo de carga":** só com "Cada lado", como a tela 38; "Peso total" não tem linha. (Mudou: o plano propunha uma linha para cada.)
6. **Trocar o tipo de um exercício (no cadastro ou no cartão):** as cargas previstas nas fichas ficam como estão e passam a valer no tipo novo; nada é convertido nas fichas. (Mudou: o plano propunha converter todas, também as arquivadas.)
7. **"Última vez", número preenchido, setas, coluna da comparação e pontos da evolução:** convertidos para o tipo atual do exercício, e a metade de um total ímpar arredonda para cima aos 100 g (17,5 → 8,8). Ele sabe que os treinos antigos, todos "total" pela migração, aparecem pela metade onde os números já eram de um lado, até corrigir o tipo deles. (Confirmado.)
8. **Lista "Treinos com este exercício":** cada série convertida para o tipo atual, sem marca nenhuma. (Mudou: o plano propunha o número anotado, com "peso total:" na frente.)
9. **Evolução de um exercício "cada lado":** uma linha sob o nome, "carga de cada lado; o trabalho conta os dois lados". (Confirmado.)
10. **Simulador:** sem seletor de tipo. (Confirmado.)
11. **CSV:** `carga_kg` com o número anotado e a coluna nova `tipo_carga` (`total` / `cada_lado`) logo depois. (Confirmado.)

## Perguntas em aberto para o usuário

Cada linha: o que este plano decidiu, e o que mudaria se a resposta fosse outra.

- **Dobro acima do limite:** 600 kg de cada lado vira 999,9 kg no total, o maior número que o app aceita. Se preferir recusar a troca nesse caso, `setLoadType` passa a avisar.

Consequências da resposta 6 (decididas pelo plano a partir dela; não são perguntas novas):

- **Fichas:** trocar o tipo de um exercício não cria versão de ficha nem mexe em nenhum número: a ficha que previa 80 passa a prever 80 de cada lado (o dobro do que levantava). Quem quiser outro número edita a ficha, como sempre.
- **Trocar o exercício na ficha (editor):** o número previsto fica, e passa a valer no tipo do exercício novo (R1 da conferência do plano, decidido: deixar).
- **Treino em andamento:** ao trocar o tipo no cartão, só o número do cartão da série da vez é convertido (20 de cada lado ↔ 40 no total). A carga prevista que cada série por fazer copiou da ficha também não é convertida: dali em diante vale no tipo novo (a ficha que previa 40 de cada lado e é trocada para "total" na 1ª série dá 40 de soma nas séries seguintes que não têm "última vez"). As séries já feitas ficam como foram anotadas.
- **Com a "última vez":** uma ficha que ninguém editou depois da troca não conta como "previsão mudada": a carga vem da última vez, convertida (40 de cada lado no lugar de 80 de soma); uma ficha editada depois da troca conta, e o número editado vale no tipo atual.

## Contradições e lacunas encontradas nos desenhos

- Desenho, seção 3: "Onde aparece carga (… a linha da maior carga na evolução …) aparece o número anotado" e, no item seguinte, "Na evolução de um exercício, a linha da maior carga, os números e as setas usam o tipo atual do exercício, convertendo". O plano segue o item mais específico (a evolução, as setas e a lista de séries convertem, sem marca: resposta 8 do usuário), que é também o único que cumpre "nunca se compara lado com soma". O primeiro item do desenho já foi corrigido na seção 3: o número anotado fica na tabela sob os halteres e no CSV.
- Tela 38, notas: "O que aparece como carga (a tabelinha sob os halteres, 'última vez', …) é sempre o número anotado" e, logo depois, "A frase 'última vez' … acompanham o tipo escolhido … convertida". Vale o texto do desenho (decidido): a "última vez" é convertida; a tabelinha sob os halteres mostra o número anotado, com o nome "carga" (resposta 1 do usuário).
- Desenho, seção 3: a tabela sob os halteres está entre os lugares de carga "como anotada", mas com a comparação ligada ela põe a vez anterior ao lado de hoje, que é uma comparação. Decidido pelo usuário (resposta 2): com a comparação ligada, tudo no tipo atual; sem ela, como anotado.
- Desenho, seção 3, e tela 38: "Onde aparece trabalho (resumo e análise do treino, …)". O "Resumo do treino" não mostra trabalho: o desenho geral (`2026-11-30-fit-track-design.md`, "Trabalho", decidido) diz que o trabalho não aparece nas telas de registro do treino. O dobro chega à análise do treino, ao histórico das Análises, à evolução, ao simulador e ao volume da semana (parte 3).
- Desenho, "O que muda no banco": "em cada série feita, como a carga foi anotada". O plano guarda o tipo em toda linha de `workout_sets`, mas ele só diz como a carga anotada foi escrita: a série por fazer guarda o tipo do exercício do dia em que a linha nasceu, ninguém o lê até ela ser feita, e a carga prevista que ela copiou da ficha não tem tipo e não é convertida (resposta 6 do usuário).
- Desenho, seção 3: não diz o que fazer com o dobro acima do limite do app (a metade de uma carga que termina em 50 g foi respondida: para cima). Decidido acima.
- Desenho, seção 3: "Mudar o tipo depois … não mexe nas séries já feitas". Vale também para a correção de uma série feita: o tipo muda só naquela série, o número e a carga prevista não são convertidos.
- Tela 38, quadro 1: só desenha a linha de ajuda de "Cada lado"; é o que o plano constrói (resposta 5 do usuário).
- Telas 38, quadros 2 a 4: o lápis no alto, sem botão de menu, e a frase sob o "Concluir série" de dentro do cartão; vale a tela da parte 1 (telas 36 e 39), como o desenho manda.
- Desenho, seção 3: não diz como o simulador trata uma combinação "cada lado" mudada à mão, nem como a ficha mostra que a carga prevista é de um lado. Decidido acima. Trocar o tipo não mexe na ficha e por isso não cria versão (resposta 6).
