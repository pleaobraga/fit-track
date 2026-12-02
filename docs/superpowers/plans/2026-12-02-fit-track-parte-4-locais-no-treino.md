# fit-track, parte 4 dos ajustes depois da 1.0.0 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Uma migração, a segunda depois da 0.4.0, logo depois da do tipo de carga (parte 2).** Duas tabelas novas e uma coluna acrescentada: `places` (o nome do local), `machine_settings` (os ajustes do aparelho: exercício, local ou nada para o padrão, ordem, nome e valor) e `workouts.place_id`, nula em todo treino que já existe. Os treinos antigos ficam "sem local", nenhuma linha antiga muda, e nada é recalculado.

**Goal:** Construir a parte 4 dos ajustes pedidos depois da 1.0.0 (seção 5 do desenho, "O local do treino", com "A carga por local" e "A evolução por local"; seção 6, "Os ajustes do aparelho", com "O padrão" dentro do treino; e o que "O que muda no banco" diz dos locais, do local do treino e dos ajustes) e liberá-la numa versão nova nos dois celulares.

**Architecture:** As mesmas três camadas. As regras ficam em funções puras com tabela de teste: `placeLabel` e `placeNameError` (`src/domain/places.ts`); `shownSettings`, `settingsWrites`, `draftsFor` e `settingsSummary` (`src/domain/machineSettings.ts`) decidem que ajustes um treino mostra, o que salvar grava e o que o menu diz; `placeChoices` e `sessionsAt` (`src/domain/analysis/placeFilter.ts`) fazem a fileira de locais da evolução; `prefillSet` ganha a "última vez em outro lugar" (`lastElsewhere`) e `lastTimeLine` ganha de onde a última vez veio (`LastTimeLead`). Os repositórios novos são `places.ts` (listar, criar, renomear, apagar, o último local usado, trocar o local de um treino) e `machineSettings.ts` (ler e salvar os ajustes); o treino guarda só o id do local e o nome é sempre lido por junção, para a troca de nome da parte 5 chegar a toda lista. `getLastTimes` passa a procurar a última vez no mesmo local, e no outro só quando ali não há nenhuma. As peças novas de tela ficam em `src/features/places/` (`PlacePicker`, `NewPlaceSheet`, `WorkoutPlaceField`, `MachineSettingsSheet`, `PlaceLine`, `usePlaces`, `useMachineSettings`), para a parte 5 abrir as mesmas folhas de fora do treino.

**Tech Stack:** O da 1.0.0: Expo SDK 58, React Native 0.88, Expo Router, TypeScript estrito (`noUncheckedIndexedAccess`), pnpm, expo-sqlite, Drizzle ORM `1.0.0-rc.6` e drizzle-kit `1.0.0-rc.6`, Jest com better-sqlite3 e `@testing-library/react-native` 14, ícones `lucide-react-native` 1.84 (o `MapPin` e o `SlidersHorizontal` já estão no pacote). Nenhuma dependência nova.

**Spec:** [docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md](../specs/2026-12-02-ajustes-depois-da-1.0-design.md), seções 5 e 6 e "O que muda no banco" ("decidido" foi dito pelo usuário; "proposta" é construída como está escrita). Telas: `telas/39-local-do-treino` (quadro 1, o campo "Local" na "Conferir o treino"; 2, a folha "Local do treino"; 3, o botão de menu com o ponto; 4, o menu aberto; 5, a folha "Ajustes do aparelho" para ver; 6, a mesma em edição; 7, a primeira vez num local novo; 8, sem ajustes, direto nos campos; 9, a evolução com a fileira de locais, opção A, a escolhida; o quadro 10, opção B, não é construído) e `telas/40-locais`, fileira "Um local novo começa pelo padrão", quadros 8 a 11 (o "Novo local" na "Conferir o treino", o primeiro treino no local novo, os ajustes "Do padrão" e depois de mudar no treino). O quadro 12 e as outras fileiras da tela 40 são da parte 5. Onde uma tela discorda do texto, vale o texto.

As outras seções do desenho são de outras partes. Consequências para esta, decididas pelo orquestrador:

- **A parte 5 não é desta parte, mas não pode ser bloqueada por ela.** Ficam para a parte 5: a tela "Locais" da aba Fichas, o local aberto com as suas fichas, a ficha vista num local, mudar a ficha num local e as séries previstas dela, os ajustes do padrão na tela do exercício da ficha normal e no cadastro do exercício ("Ajustes do aparelho, por local"), renomear e apagar um local por uma tela, e a oferta de salvar a ficha para o local no fim do treino.
- **O número de partida num local sem treino ali.** Esta parte constrói "a última vez em qualquer lugar, e só então a carga prevista da ficha". O primeiro passo da ordem do desenho ("a carga prevista na ficha própria daquele local") chega com a parte 5, que não tem ficha de local ainda: o lugar dele em `prefillSet` fica marcado por um comentário, entre a última vez aqui e a última vez em outro lugar (tarefa 6).
- **Renomear e apagar um local não têm tela nesta parte.** O repositório já ganha `renamePlace` e `deletePlace` com os testes (tarefa 3), para as regras ficarem decididas aqui; a parte 5 só chama.
- **Trocar o local na "Conferir o treino" não troca a lista nesta parte.** `selectPlace` de `useReviewDraft` só muda o local; a parte 5 põe ali a troca para a ficha do local (tarefa 8).
- **O volume da semana (parte 3) soma todo treino, de qualquer local**: nada muda nele, e nenhuma tarefa desta parte mexe na consulta dele (`listWorkSetsBetween`) nem em `src/features/analysis/WeekSection.tsx` ou `useWeekVolume.ts`.

## Global Constraints

- Plataforma: só Android (Samsung Galaxy S23 e Redmi Note 15 Pro 5G). Tudo local: nenhuma chamada de rede.
- **Os celulares têm dados reais e esta parte muda o banco.** Nenhuma migração existente (`drizzle/20261130185123_great_puff_adder`, `20261201015513_workouts`, `20261201105230_planning`, `20261201141032_variation_names`, `20261201151152_timed_sets` e a `drizzle/<timestamp>_load_type` (da parte 2, tarefa 1)) é editada ou renomeada. A tarefa 1 gera UMA migração nova com `pnpm exec drizzle-kit generate --name places`, e o SQL gerado só pode ter `CREATE TABLE`, `CREATE INDEX`/`CREATE UNIQUE INDEX` e um `ALTER TABLE ... ADD`, nenhuma recriação de tabela (conferido com o drizzle-kit `1.0.0-rc.6` numa cópia fora do repositório em 02/12/2026: ele gera ``ALTER TABLE `workouts` ADD `place_id` text REFERENCES places(id);``). O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando. Os testes de atualização semeiam o banco antigo só com SQL cru (`src/db/testing/legacySeed.ts`): o Drizzle escreve todas as colunas do `schema.ts` em cada INSERT, então `seedDatabase`, `saveTestRoutine` e os repositórios só rodam depois da migração completa. Todo treino que já existe fica com `place_id` nulo ("sem local"); nenhuma outra coluna de nenhuma linha antiga muda. Depois da tarefa 1, nenhuma outra tarefa toca em `drizzle/` nem em `src/db/schema.ts`.
- Repositório público: nenhum dado pessoal, chave ou dado real de treino no git. `.superpowers/`, `android/` e `dist/` ficam fora. Nos testes, os locais têm nomes inventados ("Smart Fit Centro", "Bluefit Savassi", os do desenho).
- Interface em português do Brasil, com vírgula decimal; código inteiro em inglês (identificadores, comentários, nomes de testes, mensagens de commit).
- Tema escuro único; nenhuma cor escrita à mão fora de `src/theme/tokens.ts` (o ponto do botão de menu é `colors.accent`). Os nomes `Plate`, `PlateBar` e `MiniPlates` ficam, embora desenhem halteres deitados.
- Ícones só por `src/ui/Icon.tsx` (o alfinete do local, `map-pin`, e os controles do item "Ajustes do aparelho", `adjust`, entram na tarefa 7). Fontes Barlow e Barlow Condensed.
- Todo erro passa por `reportError`; nenhum `catch` vazio. Toasts: sucesso `toast.show`, aviso `toast.warn` (azul), erro por `reportError`. Toda gravação disparada por uma tela passa por `useAttempt(SCREEN)` de `src/errors/useAttempt.ts`. Leitura que falha passa por `reportError` com a tela e a ação.
- Títulos de treino só por `workoutTitle`, `workoutShortTitle` e `variationMention` (`src/domain/workouts/titles.ts`): **o local não entra no título**, aparece ao lado, e nenhuma dessas funções muda. O rótulo de uma variação só por `variationLabel` / `automaticVariationLabel` / `draftVariationLabels` (`src/domain/routines/recurrence.ts`).
- **Só série de trabalho conta**: a regra de exercício feito existe numa só função, `isExerciseDone` (`src/domain/workouts/progress.ts`), e não muda.
- **O local tem um lugar só.** Um treino guarda só `place_id`; o nome do local é sempre lido por junção (`placeNames`, tarefa 3), nunca copiado para o treino. "sem local" numa frase ou num fato só por `placeLabel`; a escolha "Sem local" só por `NO_PLACE_LABEL`; a chave de "Sem local" numa escolha por texto só por `NO_PLACE_KEY` (`src/domain/places.ts`). `WorkoutPlace` e `placedBefore` de `src/db/repositories/workoutQueries.ts` são o lugar **no tempo** de um treino (o dia e o começo), não o local: não se renomeiam e não se confundem.
- **O trabalho continua somando todo local**: o trabalho de um treino, o histórico, a análise do treino (com a vez anterior da mesma variação, em qualquer local), o simulador ("Usar a última sessão", a última em qualquer local) e o volume da semana não filtram por local. Só a "última vez" do treino e a evolução de um exercício olham o local.
- **Os ajustes do aparelho têm um lugar só**: as regras de qual lista mostrar e do que gravar são `shownSettings` e `settingsWrites` (`src/domain/machineSettings.ts`); nenhuma tela ou repositório decide isso por conta própria.
- Campos novos nos tipos: obrigatórios onde o repositório preenche (`Workout.placeId`, `Workout.placeName`, `WorkoutListItem.placeName` e com ele `HistoryItem.placeName`, `WorkoutEntry.placeName`, `ExerciseSession.placeId`, `ExerciseSession.placeName`, `EvolutionPoint.placeName`); opcionais onde uma tela ou um teste monta à mão (`StartWorkoutInput.placeId?`, o `placeId?` da consulta de `getLastTimes`, `PrefillInput.lastElsewhere?`, o terceiro parâmetro `lead?` de `lastTimeLine`), com a ausência dita no comentário de cada um.
- TypeScript estrito, sem `any`. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit: o gancho `.husky/pre-commit` roda os quatro; nunca `--no-verify`.
- Escreva o teste primeiro e veja falhar antes de implementar.
- Outros agentes trabalham nesta mesma cópia: **commit só pelos caminhos da tarefa** (`git add <arquivo> <arquivo> ...`), nunca `git add -A`, `git add .` ou uma pasta inteira; nada de `git stash`, `git reset` ou troca de ramo.
- Telas em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha, sem testes; testes ao lado do arquivo testado; repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()`.
- Datas em testes por componentes locais (`new Date(2026, 10, 26, 18, 20)`), nunca por texto ISO em UTC. Um treino por dia: testes que fazem vários treinos usam dias diferentes.
- Os trechos de teste são esboços: cada teste listado precisa de asserções reais que correspondam ao nome (`await render(...)` / `await renderWithProviders(...)` / `await renderHook(...)` no `@testing-library/react-native` 14). Com `noUncheckedIndexedAccess`, `places[1]` é `PlaceListItem | undefined` e precisa de `?.` ou de uma checagem.
- Fixtures: `seededDb()`, `saveTestRoutine(db, overrides)` (por padrão "Ficha A", descanso 60 s, duas variações, A1 e A2), `exerciseDraft`, `exerciseId`, `warmupSet` (20 kg × 12), `workSet` (80 kg × 10) de `src/testing/routineFixtures.ts`; `startTestWorkout` e `launchTestPastWorkout` de `src/testing/workoutFixtures.ts`; `finishTestWorkout` de `src/testing/analysisFixtures.ts`; `evolutionDb`, `doExercise`, `repSets`, `timeSets` de `src/testing/evolutionFixtures.ts`; `bench`, `repsSet` de `src/domain/analysis/testing/benchSessions.ts`; `legacySeed` de `src/db/testing/legacySeed.ts` e `rowCounts`, `tableNames` de `src/db/testing/tables.ts`; `completeSet`, `getWorkout`, `startWorkout` de `src/db/repositories/workouts.ts`; `finishWorkout` de `src/db/repositories/workoutLifecycle.ts`; `createPastWorkout` de `src/db/repositories/pastWorkouts.ts`; `renderWithProviders` de `src/testing/renderWithProviders.tsx`; `expectWarning` de `src/testing/toastAssertions.ts`; `listErrors` de `src/errors/errorLog.ts`. Um treino ganha local num teste por `startTestWorkout(db, { …, placeId })` (tarefa 3) ou, depois de feito, por `setWorkoutPlace(db, workoutId, placeId)` (tarefa 3), que vale também para um treino encerrado: é assim que os testes põem local nos treinos de `doExercise` e `finishTestWorkout`, que não mudam.
- Nenhuma dependência nova.
- **Leia cada arquivo no HEAD antes de mudar** e não confie nos números de linha: `useLogSet.ts`, `LogSetScreen.tsx`, `SetCard.tsx`, `OptionSheet.tsx`, `prefill.ts`, `lastTimeLine.ts`, `evolution.ts`, `csv.ts` e `ExerciseEvolutionScreen.tsx` foram mudados pelas partes 1 e 2.
- **Esta parte parte do ramo com as partes 1 e 2 inteiras** (a parte 3 pode estar junta ou não; nada desta parte depende dela). Onde uma linha deste plano diz "(da parte N, tarefa M)", o nome vem do plano daquela parte (`2026-12-02-fit-track-parte-1-tela-de-execucao.md`, `2026-12-02-fit-track-parte-2-tipo-de-carga.md`); confira no código antes de usar.

## Review Focus

1. **A atualização por cima dos dados reais.** Um banco da 0.4.0 / 1.0.0 / 1.1.0 / 1.2.0 abre com todo treino "sem local", as mesmas contagens em toda tabela antiga, as duas tabelas novas vazias, nenhum ajuste, e o histórico, a análise de cada treino e a evolução com os mesmos números de antes; a "última vez" do primeiro treino depois da atualização, sem local, é a mesma de antes, e a do primeiro treino num local é a dos treinos antigos, com "última vez sem local". Testes na tarefa 1 (`placesSchema.test.ts`) e na tarefa 6 (`getLastTimes` sobre treinos sem local); prova no emulador na tarefa 16.
2. **Um local que vira outro sem querer.** Um treino sem local nunca toma a última vez de um local como "aqui", nem o contrário; o primeiro treino num local parte da última vez em outro lugar, com o nome dele e sem seta, mas, havendo um treino ali, mesmo sem aquela série, a última vez de outro lugar não entra; trocar o local de um treino (em andamento ou encerrado) muda na hora a "última vez aqui" dele e a dos treinos seguintes. Testes nas tarefas 6, 10 e 12.
3. **Nomes de local em branco ou repetidos.** "  " não salva; "smart fit  centro " é o mesmo que "Smart Fit Centro" e é recusado na folha, com a frase na tela (a folha é um `Modal`, e um toast poderia ficar atrás dela), e no repositório; renomear um local para o próprio nome com outra caixa passa. Testes nas tarefas 2, 3 e 7.
4. **Os ajustes que somem ou que vazam.** Um valor ou um nome em branco não é guardado; os primeiros ajustes de um exercício num local viram o padrão e ficam também daquele local; depois disso, salvar num local não mexe no padrão nem nos outros locais, e salvar num treino sem local muda o padrão sem mexer nos locais que já têm os seus; tirar todos os ajustes num local volta ao padrão, com o aviso "Do padrão"; apagar um local leva só os ajustes dele. Testes nas tarefas 2, 3, 4, 13 e 14.
5. **A fileira de locais da evolução e o que segue a escolha.** Com dois locais (ou um local e treinos sem local), a fileira aparece com "Todos" por último e abre no local do treino mais recente; com um só, não aparece; os dois gráficos, os números, as setas, os avisos de posição, a lista e o CSV (do período ou de tudo) mostram só os treinos do local escolhido; o local de um treino trocado depois aparece na lista certa. Testes nas tarefas 5 e 11.

---

## File Structure

```text
drizzle/<timestamp>_places/                  migração gerada: places, machine_settings, workouts.place_id (tarefa 1)
drizzle/migrations.js                        regenerado (tarefa 1)
src/db/schema.ts                             + places, machineSettings, workouts.placeId (tarefa 1)
src/db/placesSchema.test.ts                  a prova da atualização (tarefa 1, novo)
src/db/*Schema.test.ts                       as contagens depois de migrar tudo ganham as duas tabelas novas (tarefa 1)
src/domain/places.ts                         NO_PLACE_KEY, NO_PLACE_LABEL, PLACE_NAME_MAX, placeLabel, placeKey, placeIdOf, placeNameError (tarefa 2, novo, puro)
src/domain/machineSettings.ts                o que mostrar, o que gravar, os campos da folha, a linha do menu (tarefa 2, novo, puro)
src/db/repositories/places.ts                listPlaces, createPlace, renamePlace, deletePlace, lastUsedPlace, setWorkoutPlace, placeNames (tarefa 3, novo)
src/db/repositories/workouts.ts              StartWorkoutInput.placeId; o treino grava e lê o local (tarefa 3)
src/domain/workouts/types.ts                 Workout.placeId, Workout.placeName (tarefa 3)
src/testing/workoutFixtures.ts               startTestWorkout aceita placeId (tarefa 3)
src/db/repositories/machineSettings.ts       getMachineSettings, saveMachineSettings (tarefa 4, novo)
src/db/repositories/workoutQueries.ts        WorkoutListItem.placeName (tarefa 5); getLastTimes no local, com elsewhere (tarefa 6)
src/db/repositories/planning.ts              WorkoutEntry.placeName (tarefa 5)
src/db/repositories/analysisQueries.ts       listExerciseSessions com o local (tarefa 5)
src/domain/analysis/evolution.ts             ExerciseSession.placeId/placeName, EvolutionPoint.placeName (tarefa 5)
src/domain/analysis/testing/benchSessions.ts as sessões de teste sem local (tarefa 5)
src/domain/workouts/prefill.ts               PrefillInput.lastElsewhere (tarefa 6)
src/domain/workouts/lastTimeLine.ts          LastTimeLead: "última vez aqui", "em Smart Fit Centro" (tarefa 6)
src/ui/Icon.tsx                              + 'map-pin', + 'adjust' (tarefa 7)
src/ui/OptionSheet.tsx                       + action: a linha de ação embaixo das escolhas (tarefa 7)
src/features/places/usePlaces.ts             os locais e a criação de um (tarefa 7, novo)
src/features/places/NewPlaceSheet.tsx        "Novo local": só o nome (tarefa 7, novo)
src/features/places/PlacePicker.tsx          "Local do treino": a lista, "Sem local", "Novo local" (tarefa 7, novo)
src/features/workout/useReviewDraft.ts       Review.place, selectPlace, toStartInput com o local (tarefa 8)
src/features/workout/ReviewWorkoutScreen.tsx o campo "Local" (tarefa 8)
src/features/places/PlaceLine.tsx            o alfinete e o nome, nas listas (tarefa 9, novo)
src/features/today/WorkoutCard.tsx           + place (tarefa 9)
src/features/today/TodayScreen.tsx           passa o local aos cartões (tarefa 9)
src/features/calendar/DayView.tsx            o local do treino do dia (tarefa 9)
src/features/analysis/HistoryRow.tsx         o local no histórico (tarefa 9)
src/features/workout/IncompleteWorkoutsScreen.tsx  o local na lista dos não concluídos (tarefa 9)
src/features/analysis/WorkoutAnalysisScreen.tsx    o local na análise do treino (tarefa 9)
src/features/places/WorkoutPlaceField.tsx    o fato "Local" que troca o local de um treino (tarefa 10, novo)
src/features/workout/WorkoutDetailScreen.tsx o local do treino encerrado, trocável (tarefa 10)
src/features/workout/WorkoutSummaryScreen.tsx o local do treino em andamento, trocável (tarefa 10)
src/domain/analysis/placeFilter.ts           ALL_PLACES_KEY, placeChoices, newestPlaceKey, sessionsAt (tarefa 11, novo, puro)
src/domain/analysis/csv.ts                   a coluna local (tarefa 11)
src/features/analysis/useEvolution.ts        places, place, setPlace; as sessões do local (tarefa 11)
src/features/analysis/PlaceFilterStrip.tsx   a fileira de locais (tarefa 11, novo)
src/features/analysis/ExerciseEvolutionScreen.tsx  a fileira sob o período (tarefa 11)
src/features/analysis/ChartsView.tsx         o local ao lado do título na lista (tarefa 11)
src/features/workout/useLogSet.ts            a última vez aqui, a de outro lugar como referência (tarefa 12)
src/features/places/useMachineSettings.ts    lê e salva os ajustes de um exercício num local (tarefa 13, novo)
src/features/places/MachineSettingsSheet.tsx "Ajustes do aparelho": ver, editar, "Do padrão" (tarefa 13, novo)
src/features/workout/exerciseMenu.ts         + 'settings', primeiro (tarefa 14)
src/features/workout/LogSetScreen.tsx        o item, a folha, o ponto amarelo e o local sob o nome no menu (tarefa 14)
docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md  o que o plano decidiu (tarefa 15)
```

Ordem e grupos. Cada grupo roda em sequência, na ordem numérica, cada tarefa partindo do commit da anterior; grupos diferentes não tocam os mesmos arquivos e podem rodar em cópias de trabalho paralelas (fora da pasta do repositório, como em 02/12/2026), juntadas no ramo antes da tarefa 15.

- **Grupo A, o banco, as regras e os repositórios:** tarefas 1, 3, 4, 5 e 6, em sequência. A **tarefa 2** (puras, só arquivos novos) pode rodar em paralelo com a 1; a 3 consome `placeNameError` dela, e a 4 consome `shownSettings` e `settingsWrites`. A 5 e a 6 mexem as duas em `workoutQueries.ts` e no seu teste. Todos os outros grupos começam depois da 6.
- **Tarefa 7** (a folha do local e os dois ícones) logo depois do grupo A, sozinha: os grupos B, D e G usam o que ela produz.
- **Grupo B, a "Conferir o treino":** tarefa 8, depois da 7.
- **Grupo C, o local nas listas:** tarefa 9, depois da 7 (usa o ícone `map-pin`).
- **Grupo D, trocar o local de um treino:** tarefa 10, depois da 7.
- **Grupo E, a evolução por local:** tarefa 11, depois da 6.
- **Grupo F, a "última vez aqui" na tela de registrar série:** tarefa 12, depois da 6. Só `useLogSet.ts` e o seu teste.
- **Grupo G, os ajustes do aparelho na tela de registrar série:** tarefas 13 e 14, em sequência, depois da 7. A 13 só cria arquivos em `src/features/places/`; a 14 mexe em `exerciseMenu.ts`, `LogSetScreen.tsx` e nos testes deles.
- **Tarefa 15** (o desenho registra o que o plano decidiu) depois de todos os grupos juntos; **tarefa 16** (a versão nos celulares) por último, feita pelo orquestrador.

---

### Task 1: As tabelas dos locais e dos ajustes, e o local do treino

Desenho, "O que muda no banco", itens 2 a 4, e seção 5, "Os treinos anteriores a esta versão ficam 'sem local'". Procedimento da tarefa 1 da parte 2 (`loadTypeSchema.test.ts`) e da tarefa que criou `absences` (`planningSchema.test.ts`, que já compara as contagens com uma tabela nova).

**Files:**

- Modify: `src/db/schema.ts`; `src/db/workoutsSchema.test.ts` (a linha inteira de `workouts` comparada com `toEqual` em 'creates the three workout tables on a fresh database' ganha `placeId: null`); os testes de atualização que comparam `rowCounts` depois de migrar tudo: `src/db/planningSchema.test.ts` (`{ ...before, absences: 0 }` ganha `places: 0, machine_settings: 0`), `src/db/variationNamesSchema.test.ts`, `src/db/timedSetsSchema.test.ts` e `src/db/loadTypeSchema.test.ts` (da parte 2, tarefa 1) (`toEqual(before)` vira `toEqual({ ...before, places: 0, machine_settings: 0 })`)
- Create: `drizzle/<timestamp>_places/` (gerado), `drizzle/migrations.js` regenerado
- Test: `src/db/placesSchema.test.ts`

**Interfaces:**

- Consumes: `migrateWithForeignKeysOff` de `src/db/migrate.ts`; `legacySeed`, `rowCounts`, `tableNames`.
- Produces:

```ts
// schema.ts — before `workouts`, which references it
/** A gym the user trains in: only a name. */
export const places = sqliteTable(
  'places',
  {
    ...entityColumns,
    name: text('name').notNull(),
    nameNormalized: text('name_normalized').notNull(),
  },
  (table) => [uniqueIndex('places_name_normalized_unique').on(table.nameNormalized)],
);
// schema.ts — workouts, after timesKnown
/** Where the workout was done; null for "sem local" (every workout from before this column, too). */
placeId: text('place_id').references(() => places.id),
// and in its indexes
index('workouts_place_id_idx').on(table.placeId),
// schema.ts — at the end
/**
 * One adjustment of the machine of an exercise ("Altura do banco": "4"), in a place, or in the
 * exercise's default when `placeId` is null. A place's rows are its whole list.
 */
export const machineSettings = sqliteTable(
  'machine_settings',
  {
    ...entityColumns,
    exerciseId: text('exercise_id').notNull().references(() => exercises.id),
    /** Null: the default of the exercise, the base of every place that has no list of its own. */
    placeId: text('place_id').references(() => places.id),
    position: integer('position').notNull(),
    name: text('name').notNull(),
    value: text('value').notNull(),
  },
  (table) => [
    index('machine_settings_exercise_id_idx').on(table.exerciseId),
    index('machine_settings_place_id_idx').on(table.placeId),
  ],
);
```

Regras:

- Sem `ON DELETE CASCADE`, como toda chave do esquema (o comentário de `exercises` diz por quê). Apagar um local é do repositório (tarefa 3): numa transação, os treinos dele ficam com `place_id` nulo, as linhas de `machine_settings` dele são apagadas, e depois a linha de `places`. A parte 5 acrescenta ali a ficha do local.
- O nome repetido é barrado pelo índice único de `name_normalized` (`normalizeText` de `src/domain/text.ts`) e, antes, pelo repositório, com a frase para a tela.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// src/db/placesSchema.test.ts — same pattern as src/db/timedSetsSchema.test.ts:
// OLD_MIGRATIONS = the six folders before this one: the five of timedSetsSchema.test.ts plus the
// '<timestamp>_load_type' folder of part 2 (read its exact name in drizzle/ and write it out), copied to a temp
// folder with fs.mkdtempSync + cpSync, applied with migrateWithForeignKeysOff; then the whole drizzle/ folder.
it('leaves every existing workout without place and adds the two empty tables, changing nothing else'); // Review Focus 1
// old migrations → columnsOf('workouts') has no 'place_id'; tableNames(db) has neither 'places' nor
// 'machine_settings'; legacySeed(db); with raw SQL in the old columns, one more workout 'workout-2' in progress on
// '2026-12-01' (status 'in_progress', no ended_at); rowCounts → old columns and rows of `workouts` →
// migrate all → rowCounts equal { ...before, places: 0, machine_settings: 0 }; the old columns' rows of `workouts`
// equal; every workouts.place_id is null; __drizzle_migrations has one row per folder; PRAGMA foreign_key_check is []
it('stores places with unique names, a workout at a place and the settings of a place and of the default');
// after the full migration (seededDb, saveTestRoutine, startTestWorkout): insert places 'p1' 'Smart Fit Centro'
// ('smart fit centro'); a second place with name_normalized 'smart fit centro' throws; update the workout's
// placeId to 'p1' and read it back; insert machine_settings rows (exerciseId of 'Remada curvada com barra',
// placeId null, 'Altura do banco', '4') and (same exercise, 'p1', 'Encosto', '2') → read back as written; a
// machine_settings row with placeId 'missing' throws (foreign key)
```

O banco antigo é semeado só por `legacySeed` e por SQL cru. A contagem "uma migração por pasta" já está em `src/db/migrate.test.ts`: não se escreve outra.

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/placesSchema.test.ts`. Expected: FAIL (`place_id` e as tabelas não existem depois de migrar tudo).

- [ ] **Step 3: Declarar e gerar** — as duas tabelas e a coluna em `schema.ts`; `pnpm exec drizzle-kit generate --name places`. Conferir que o SQL gerado tem só ``CREATE TABLE `machine_settings` ``, ``CREATE TABLE `places` ``, ``ALTER TABLE `workouts` ADD `place_id` text REFERENCES places(id);`` e os quatro índices, nenhuma recriação de tabela, e que `drizzle/migrations.js` importa a pasta nova depois da `_load_type`. Acertar as contagens dos outros testes de atualização e a linha inteira de `workouts` em `workoutsSchema.test.ts`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm typecheck && pnpm lint && pnpm format:check`, e `git status --short drizzle src/db`. Expected: PASS; o `git status` mostra só a pasta nova (não rastreada), `drizzle/migrations.js`, `src/db/schema.ts` e os testes de `src/db/`, e nenhuma pasta antiga de `drizzle/` alterada.

- [ ] **Step 5: Commit**

```bash
git add src/db/schema.ts src/db/placesSchema.test.ts src/db/workoutsSchema.test.ts src/db/planningSchema.test.ts src/db/variationNamesSchema.test.ts src/db/timedSetsSchema.test.ts src/db/loadTypeSchema.test.ts drizzle/migrations.js drizzle/<timestamp>_places
git commit -m "feat: add places, machine settings and the place of a workout"
```

### Task 2: As regras dos locais e dos ajustes do aparelho

Desenho, seção 6: "'Altura do banco' e 'Encosto' vêm por padrão"; "O que ficar sem valor não é guardado"; "Os primeiros ajustes anotados para um exercício, se ainda não houver padrão, viram o padrão. Depois disso, o que se muda num treino vale só para o local daquele treino"; "Um local que ainda não mudou os ajustes … mostra os do padrão, com o aviso 'Do padrão'"; "Salvar os ajustes num local guarda a lista inteira"; "Num treino 'sem local', 'Ajustes do aparelho' mostra e muda o próprio padrão, sem o aviso". Só funções puras: nenhum banco, nenhuma tela.

**Files:**

- Create: `src/domain/places.ts`, `src/domain/machineSettings.ts`
- Test: `src/domain/places.test.ts`, `src/domain/machineSettings.test.ts`

**Interfaces:**

- Consumes: `normalizeText`, `cleanName` de `src/domain/text.ts`.
- Produces:

```ts
// src/domain/places.ts
/** The key of "Sem local" wherever a place is chosen by a string (the sheet, the row of the evolution). Ids are UUIDs, never this. */
export const NO_PLACE_KEY = 'none';
/** "Sem local": the choice, in the sheet of the place and in the row of the evolution. */
export const NO_PLACE_LABEL = 'Sem local';
/** The longest name a place takes. */
export const PLACE_NAME_MAX = 40;
export const PLACE_NAME_EMPTY = 'Informe o nome do local.';
export const PLACE_NAME_TAKEN = 'Já existe um local com esse nome.';
/** The place of a workout in a sentence or a fact: its name, or "sem local". */
export function placeLabel(name: string | null): string;
/** `placeId`, or NO_PLACE_KEY for none. */
export function placeKey(placeId: string | null): string;
/** The place id a key stands for: null for NO_PLACE_KEY. */
export function placeIdOf(key: string): string | null;
/**
 * What is wrong with a new name: PLACE_NAME_EMPTY when it is blank, PLACE_NAME_TAKEN when it equals
 * one of `takenNames` after normalizeText; null when it can be saved.
 */
export function placeNameError(name: string, takenNames: readonly string[]): string | null;

// src/domain/machineSettings.ts
export type MachineSetting = { name: string; value: string };
/** What the sheet shows: the list, and whether it is the default shown in a place that has none of its own. */
export type ShownSettings = { settings: MachineSetting[]; fromDefault: boolean };
/** The two adjustments a machine with nothing noted is offered (mockup 39, frame 8). */
export const OFFERED_SETTING_NAMES: readonly string[] = ['Altura do banco', 'Encosto'];
export const SETTING_NAME_MAX = 30;
export const SETTING_VALUE_MAX = 20;
/**
 * The list of a workout: without place, the default, never marked; in a place, its own list when it has
 * one, else the default, marked `fromDefault` when the default has anything.
 */
export function shownSettings(input: {
  placeId: string | null;
  own: readonly MachineSetting[];
  defaults: readonly MachineSetting[];
}): ShownSettings;
/** Names and values with cleanName; a row whose name or value is then empty is dropped. Order kept. */
export function cleanSettings(list: readonly MachineSetting[]): MachineSetting[];
/** What saving writes: a list replaces what was there ([] clears it); null leaves it alone. */
export type SettingsWrites = { place: MachineSetting[] | null; default: MachineSetting[] | null };
export function settingsWrites(input: {
  placeId: string | null;
  hasDefault: boolean;
  edited: readonly MachineSetting[];
}): SettingsWrites;
/** One row of the sheet in edit mode. A stored or offered name is plain text; a new one is a field. */
export type SettingDraft = { key: string; name: string; value: string; fixedName: boolean; removable: boolean };
/**
 * The rows the edit mode opens with: the list shown, each removable, with fixed names; with nothing
 * shown, the two offered names (fixed, not removable) and one blank row for a name of its own.
 */
export function draftsFor(shown: ShownSettings): SettingDraft[];
/** A blank row for "Adicionar ajuste", with a key no row of `drafts` has. */
export function newDraft(drafts: readonly SettingDraft[]): SettingDraft;
/** The rows as settings to save: cleanSettings of their names and values. */
export function draftsToSettings(drafts: readonly SettingDraft[]): MachineSetting[];
/** The line under "Ajustes do aparelho" in the exercise menu. */
export function settingsSummary(shown: ShownSettings, atPlace: boolean): string;
```

Regras:

- `settingsWrites`, sobre `cleanSettings(edited)`: sem local → `{ place: null, default: limpos }`; num local → `{ place: limpos, default: !hasDefault && limpos.length > 0 ? limpos : null }`. Assim os primeiros ajustes de um exercício num local viram o padrão **e** a lista daquele local (o aviso "Do padrão" não aparece logo depois de salvar ali, como o desenho manda); depois, um local só grava a sua lista; e uma lista vazia num local apaga a dele, e ele volta a mostrar o padrão.
- `settingsSummary`: `n` = quantidade, `ajuste`/`ajustes` pelo número; `n === 0` → `nenhum ajuste anotado`; `fromDefault` → `` `${n} ajustes do padrão` ``; `atPlace` → `` `${n} ajustes neste local` `` (quadro 4 da tela 39); senão `` `${n} ajustes` ``.
- Nomes repetidos numa lista são guardados como escritos (o usuário escreveu os dois).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// places.test.ts
expect(placeLabel('Smart Fit Centro')).toBe('Smart Fit Centro');
expect(placeLabel(null)).toBe('sem local');
expect(placeKey(null)).toBe(NO_PLACE_KEY);
expect(placeIdOf(placeKey('p1'))).toBe('p1');
expect(placeIdOf(NO_PLACE_KEY)).toBeNull();
it.each([
  ['', [], PLACE_NAME_EMPTY],
  ['   ', ['Smart Fit Centro'], PLACE_NAME_EMPTY],
  [' smart fit  CENTRO ', ['Smart Fit Centro'], PLACE_NAME_TAKEN], // Review Focus 3
  ['Smárt Fit Centro', ['Smart Fit Centro'], PLACE_NAME_TAKEN], // accents do not make a new name
  ['Bluefit Savassi', ['Smart Fit Centro'], null],
] as const)('judges the name %j against %j', (name, taken, expected) => {
  expect(placeNameError(name, taken)).toBe(expected);
});

// machineSettings.test.ts
const a = { name: 'Altura do banco', value: '4' };
const b = { name: 'Encosto', value: '2' };
it.each([
  [null, [], [a], { settings: [a], fromDefault: false }], // without place: the default, no notice
  [null, [b], [a], { settings: [a], fromDefault: false }], // a place's list never shows without place
  ['p1', [b], [a], { settings: [b], fromDefault: false }], // the place's own list
  ['p1', [], [a], { settings: [a], fromDefault: true }], // "Do padrão"
  ['p1', [], [], { settings: [], fromDefault: false }], // nothing at all
] as const)('shows, at %s, own %j and default %j, as %j', (placeId, own, defaults, expected) => {
  expect(shownSettings({ placeId, own, defaults })).toEqual(expected);
});
expect(cleanSettings([{ name: ' Altura do banco ', value: ' furo  3 ' }, { name: 'Encosto', value: ' ' }, { name: '', value: '2' }]))
  .toEqual([{ name: 'Altura do banco', value: 'furo 3' }]); // Review Focus 4
it.each([
  [null, false, [a], { place: null, default: [a] }],
  [null, true, [a], { place: null, default: [a] }],
  [null, true, [], { place: null, default: [] }],
  ['p1', false, [a], { place: [a], default: [a] }], // the first settings ever: Review Focus 4
  ['p1', true, [a], { place: [a], default: null }],
  ['p1', true, [], { place: [], default: null }], // back to the default
  ['p1', false, [{ name: 'Encosto', value: '  ' }], { place: [], default: null }],
] as const)('writes, at %s with a default %s, %j as %j', (placeId, hasDefault, edited, expected) => {
  expect(settingsWrites({ placeId, hasDefault, edited })).toEqual(expected);
});
it('opens the edit mode on the list shown, every row removable with its name fixed');
it('offers "Altura do banco" and "Encosto", not removable, and a blank row of its own when nothing is shown');
// draftsFor({ settings: [], fromDefault: false }) → names ['Altura do banco', 'Encosto', ''], fixedName
// [true, true, false], removable [false, false, true], values all ''
it('gives each new row a key no other row has'); // newDraft over keys 's0', 's2' → a key that is neither
expect(draftsToSettings([{ key: 's0', name: 'Pegada', value: 'neutra', fixedName: false, removable: true }]))
  .toEqual([{ name: 'Pegada', value: 'neutra' }]);
it.each([
  [{ settings: [a, b, a], fromDefault: false }, true, '3 ajustes neste local'],
  [{ settings: [a], fromDefault: false }, true, '1 ajuste neste local'],
  [{ settings: [a, b], fromDefault: true }, true, '2 ajustes do padrão'],
  [{ settings: [a, b], fromDefault: false }, false, '2 ajustes'],
  [{ settings: [], fromDefault: false }, true, 'nenhum ajuste anotado'],
] as const)('sums up %j (at a place: %s) as %s', (shown, atPlace, text) => {
  expect(settingsSummary(shown, atPlace)).toBe(text);
});
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/places.test.ts src/domain/machineSettings.test.ts`. Expected: FAIL (os módulos não existem).

- [ ] **Step 3: Implementar** os dois módulos.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/places.ts src/domain/places.test.ts src/domain/machineSettings.ts src/domain/machineSettings.test.ts
git commit -m "feat: add the rules of places and of machine settings"
```

### Task 3: O repositório dos locais, e o local gravado e lido no treino

Desenho, seção 5: "Um local é uma academia, com um nome"; "Novo local, que pede só o nome"; "já preenchido com o último local usado"; "Pode ser trocado depois, ao corrigir o treino"; "Apagar um local não apaga os treinos feitos nele; eles ficam 'sem local'. Os ajustes … somem com ele".

**Files:**

- Create: `src/db/repositories/places.ts`
- Modify: `src/db/repositories/workouts.ts` (`StartWorkoutInput`, `insertWorkoutCopy`, `readWorkout`), `src/domain/workouts/types.ts`, `src/testing/workoutFixtures.ts` (`startTestWorkout` passa `opts.placeId`); os testes que montam `Workout` à mão ganham `placeId: null, placeName: null` (os que `pnpm typecheck` apontar)
- Test: `src/db/repositories/places.test.ts`, `src/db/repositories/workouts.start.test.ts`, `src/db/repositories/pastWorkouts.test.ts`

**Interfaces:**

- Consumes: `places`, `machineSettings`, `workouts` (tarefa 1); `placeNameError`, `PLACE_NAME_EMPTY`, `PLACE_NAME_TAKEN` (tarefa 2); `cleanName`, `normalizeText`; `newId`; `ValidationError`.
- Produces:

```ts
// places.ts
export type Place = { id: string; name: string };
export type PlaceListItem = Place & {
  /** Ended workouts (completed or not) done there. */
  workoutCount: number;
  /** yyyy-mm-dd of the latest of them; null when none. */
  lastWorkoutDate: string | null;
};
/** Every place: by the date of its latest ended workout, newest first; the ones never trained after, by normalized name. */
export function listPlaces(db: Db): PlaceListItem[];
/** The name cleaned (cleanName). ValidationError('name', PLACE_NAME_EMPTY | PLACE_NAME_TAKEN). */
export function createPlace(db: Db, name: string): Place;
/** The same errors; its own name in another case passes. Error for an unknown id. */
export function renamePlace(db: Db, id: string, name: string): Place;
/**
 * In one transaction: its workouts become "sem local", its machine settings go, then the place.
 * The default and the other places' settings stay. Part 5 deletes the place's routine lists here too.
 * Error for an unknown id.
 */
export function deletePlace(db: Db, id: string): void;
/** The place of the most recent workout (any status, by date then start) that has one; null when none has. */
export function lastUsedPlace(db: Db): Place | null;
/**
 * Puts a workout of any status at a place (null: "sem local"). ValidationError('place',
 * 'Este local não está disponível.') for an unknown place; Error for an unknown workout.
 */
export function setWorkoutPlace(db: Db, workoutId: string, placeId: string | null): void;
/** The names of the places among `placeIds` (nulls ignored), in one query, by id. */
export function placeNames(db: Db, placeIds: readonly (string | null)[]): Map<string, string>;
// workouts.ts
export type StartWorkoutInput = {
  routineId: string;
  variationIndex: number;
  exercises: StartExercise[];
  /** Where the workout is done. Absent or null: "sem local". */
  placeId?: string | null;
};
// workouts/types.ts — Workout
/** Null for "sem local". */
placeId: string | null;
/** The place's name now; null for "sem local". */
placeName: string | null;
// workoutFixtures.ts
export function startTestWorkout(db: Db, opts: { routineId?: string; variationIndex?: number; now?: number; placeId?: string | null } = {}): string;
```

Regras:

- `insertWorkoutCopy` confere o local (o mesmo `ValidationError('place', 'Este local não está disponível.')` de `setWorkoutPlace`) antes de escrever e grava `placeId: input.placeId ?? null`; `startWorkout` e `createPastWorkout` passam o input como hoje, então o lançamento de um dia passado leva o local também.
- `readWorkout` lê `placeId` da linha e o nome por `placeNames`.
- `setWorkoutPlace` muda só `place_id` e `updated_at`: a situação, os horários e as séries ficam.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// places.test.ts
it('creates a place with only its name, cleaned'); // createPlace(db, '  Smart Fit   Centro ') → name 'Smart Fit Centro'
it('refuses a blank name and one taken by another place in any case or accent'); // Review Focus 3:
// '  ' → ValidationError PLACE_NAME_EMPTY; 'smart fit centro' after 'Smart Fit Centro' → PLACE_NAME_TAKEN; one row
it('renames a place, allowing its own name in another case, refusing another place\'s');
it('lists the places by their latest ended workout, then the never trained by name, with counts and dates');
// 'Bluefit Savassi' with an ended workout on 24/11, 'Smart Fit Centro' with two, the latest on 30/11, 'Academia
// Nova' and 'Box' with none; a workout in progress at 'Box' does not count → order ['Smart Fit Centro',
// 'Bluefit Savassi', 'Academia Nova', 'Box'], counts [2, 1, 0, 0], dates ['2026-11-30', '2026-11-24', null, null]
it('gives the place of the latest workout that has one, skipping the ones without');
// workout at 'Smart Fit Centro' on 20/11, one without place on 22/11 → lastUsedPlace is Smart Fit Centro; no
// place at all → null
it('moves a workout to a place and back to none, in progress or ended, touching nothing else'); // Review Focus 2
// status, startedAt, endedAt, elapsedMs and every set as before
it('refuses an unknown place for a workout, and throws for an unknown workout');
it('deletes a place leaving its workouts without place and taking its settings only'); // Review Focus 4
// two places; machine settings rows inserted straight into machineSettings for the default, for each place →
// deletePlace(first) → its workouts' placeId null and still there; only the first place's rows gone; places has
// the second only
it('throws when deleting or renaming an unknown place');
it('reads the names of the places of a list of ids in one query, ignoring nulls');

// workouts.start.test.ts
it('starts a workout at the chosen place, and without place when none is given');
// getWorkout → placeId and placeName 'Smart Fit Centro'; startTestWorkout(db) → placeId null, placeName null
it('refuses to start a workout at a place that does not exist, writing nothing');
it('reads the new name of the place of a workout after it is renamed');

// pastWorkouts.test.ts
it('launches a past workout at the chosen place');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories`. Expected: FAIL (`places.ts` não existe; o treino não tem local).

- [ ] **Step 3: Implementar** `places.ts`, o local em `insertWorkoutCopy` e `readWorkout`, os campos de `Workout` e o `placeId` de `startTestWorkout`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/places.ts src/db/repositories/places.test.ts src/db/repositories/workouts.ts src/db/repositories/workouts.start.test.ts src/db/repositories/pastWorkouts.test.ts src/domain/workouts/types.ts src/testing/workoutFixtures.ts
git commit -m "feat: store places and the place of a workout"
```

Se o `pnpm typecheck` apontou testes que montam `Workout` à mão, eles entram no `git add` pelo caminho.

### Task 4: O repositório dos ajustes do aparelho

Desenho, seção 6, "Os ajustes são guardados por exercício e por local" e "O padrão". As regras são as da tarefa 2; aqui só a leitura e a escrita.

**Files:**

- Create: `src/db/repositories/machineSettings.ts`
- Test: `src/db/repositories/machineSettings.test.ts`

**Interfaces:**

- Consumes: `machineSettings`, `exercises`, `places` (tarefa 1); `MachineSetting`, `ShownSettings`, `shownSettings`, `settingsWrites` (tarefa 2); `createPlace`, `deletePlace` (tarefa 3).
- Produces:

```ts
// machineSettings.ts
/** The settings a workout at `placeId` (null: without place) shows for the exercise, in order. */
export function getMachineSettings(db: Db, exerciseId: string, placeId: string | null): ShownSettings;
/**
 * Saves what the sheet edited, all or nothing, by settingsWrites: each list it gives replaces the rows of
 * the exercise at that place (or of its default), positions 0, 1, 2…; [] deletes them. Error for an
 * unknown exercise or place.
 */
export function saveMachineSettings(
  db: Db,
  input: { exerciseId: string; placeId: string | null; settings: readonly MachineSetting[] },
): void;
```

Regras:

- O padrão são as linhas com `place_id` nulo (`isNull`), nunca as de um local; `hasDefault` é "o exercício tem alguma linha de padrão".

- [ ] **Step 1: Escrever os testes que falham**

```ts
// machineSettings.test.ts — seededDb(), exerciseId(db, 'Remada curvada com barra') and, for the second
// exercise, exerciseId(db, 'Voador'),
// createPlace(db, 'Smart Fit Centro') and 'Bluefit Savassi'
it('shows nothing for an exercise with no settings, with or without place');
it('makes the first settings of an exercise, noted at a place, its default and that place\'s list'); // Review Focus 4
// save at Smart Fit [Altura 4, Encosto 2] → Smart Fit { settings, fromDefault: false }; without place the same
// list; Bluefit the same list with fromDefault true
it('keeps later settings of a place for that place only, the whole list'); // Bluefit [Altura 6, Encosto 3] →
// default and Smart Fit unchanged
it('changes the default from a workout without place, leaving the places that have their own');
// a third place with no list shows the new default "Do padrão"; Smart Fit keeps its own
it('keeps the order given and drops the rows without name or value');
it('goes back to the default when every setting of a place is removed'); // Review Focus 4
it('clears the default when every setting is removed without place');
it('keeps the settings of one exercise apart from another\'s');
it('takes only the settings of a deleted place'); // deletePlace(Smart Fit) → default and Bluefit unchanged
it('throws for an unknown exercise or place, writing nothing');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/machineSettings.test.ts`. Expected: FAIL (o módulo não existe).

- [ ] **Step 3: Implementar** `getMachineSettings` e `saveMachineSettings`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/machineSettings.ts src/db/repositories/machineSettings.test.ts
git commit -m "feat: read and save the machine settings of an exercise by place"
```

### Task 5: O local nas leituras que listam treinos

Desenho, seção 5: "O local aparece junto do treino onde ele é listado"; "A evolução por local". Só as leituras e os tipos; as telas são das tarefas 9 e 11.

**Files:**

- Modify: `src/db/repositories/workoutQueries.ts` (`WorkoutListItem`, `toListItems`), `src/db/repositories/planning.ts` (`WorkoutEntry`, `getCalendarDays`), `src/db/repositories/analysisQueries.ts` (`listExerciseSessions`), `src/domain/analysis/evolution.ts` (`ExerciseSession`, `EvolutionPoint`, `evolutionPoints`), `src/domain/analysis/testing/benchSessions.ts` (`benchSession` dá `placeId: null, placeName: null`); os testes que montam `ExerciseSession`, `EvolutionPoint`, `WorkoutListItem` ou `WorkoutEntry` à mão ganham os campos nulos (os que `pnpm typecheck` apontar, entre eles `evolution.test.ts`, `csv.test.ts`, `comparison.test.ts`); os `toEqual` de um item inteiro (`workoutQueries.test.ts`, `incomplete[0]`; `planning.test.ts`, os `day?.entries` com um treino) ganham `placeName: null`
- Test: `src/db/repositories/workoutQueries.test.ts`, `src/db/repositories/planning.test.ts`, `src/db/repositories/analysisQueries.test.ts`, `src/domain/analysis/evolution.test.ts`

**Interfaces:**

- Consumes: `placeNames`, `setWorkoutPlace`, `createPlace`, `renamePlace` (tarefa 3).
- Produces:

```ts
// workoutQueries.ts — WorkoutListItem (and so HistoryItem)
/** The place's name now; null for "sem local". */
placeName: string | null;
// planning.ts — WorkoutEntry
placeName: string | null;
// evolution.ts — ExerciseSession
placeId: string | null;
placeName: string | null;
// evolution.ts — EvolutionPoint
placeName: string | null; // copied from its session
```

Regras:

- `toListItems`, `getCalendarDays` e `listExerciseSessions` leem os nomes por `placeNames` sobre os treinos que já leram; nenhuma consulta nova filtra por local, e a ordem e os filtros de hoje não mudam. `getLastRepsSession` e o trabalho não mudam.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// workoutQueries.test.ts
it('gives the place of each listed workout, null for one without'); // listIncompleteWorkouts,
// listFinishedWorkoutsOn and listWorkoutHistory
it('lists a workout under the new name of its place after a rename');
// planning.test.ts
it('gives the place of the workouts of a calendar day');
// analysisQueries.test.ts
it('gives the place of each session of an exercise, null for one without');
// evolution.test.ts
it('carries the place of each session into its point'); // bench with one session at placeName 'Smart Fit Centro'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories src/domain/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar** os campos e as leituras dos nomes.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/workoutQueries.ts src/db/repositories/workoutQueries.test.ts src/db/repositories/planning.ts src/db/repositories/planning.test.ts src/db/repositories/analysisQueries.ts src/db/repositories/analysisQueries.test.ts src/domain/analysis/evolution.ts src/domain/analysis/evolution.test.ts src/domain/analysis/testing/benchSessions.ts src/domain/analysis/csv.test.ts src/domain/analysis/comparison.test.ts
git commit -m "feat: read the place of each listed workout and of each exercise session"
```

Se o `pnpm typecheck` apontou mais algum teste, ele entra no `git add` pelo caminho.

### Task 6: A "última vez aqui", e a de outro lugar como ponto de partida

Desenho, seção 5, "A carga por local": "A frase 'última vez' vira 'última vez aqui', e o número preenchido e as setas olham o último treino feito no mesmo local" (decidido); "No primeiro treino num local … O número de partida vem, nesta ordem: da carga prevista na ficha própria daquele local, se ele tiver uma; da última vez em qualquer lugar; e só então da carga prevista na ficha padrão. Quando vem de outro local, a linha mostra essa referência, com o nome dele, sem seta"; "Num treino 'sem local', a 'última vez' olha os treinos sem local". Tela 39, quadros 3 ("última vez aqui 60 kg × 10 ▲ 2,5 kg") e 7 ("em Smart Fit Centro 60 kg × 10", sem seta).

As consultas que hoje acham o treino anterior de um exercício são estas, e o que cada uma faz nesta parte:

| Consulta | Onde | Nesta parte |
| --- | --- | --- |
| `findLastTime` (as duas chamadas de `getLastTimes`: mesma variação e qualquer ficha) | `workoutQueries.ts` | passa a olhar só o mesmo local (ou só os sem local); e ganha a terceira, em outro lugar, só quando ali não há nenhuma |
| `previousWorkoutId` (a vez anterior da mesma variação, para o trabalho da análise do treino) | `analysisQueries.ts` | não muda: o trabalho soma todo local |
| `listExerciseSessions` (a evolução) | `analysisQueries.ts` | não filtra; a evolução escolhe o local sobre as sessões (tarefa 11) |
| `getLastRepsSession` ("Usar a última sessão" do simulador) | `analysisQueries.ts` | não muda: a última em qualquer local |
| `lastDoneAtByExercise`, `listAnalysisExercises` (a data do último treino nas listas de exercícios) | `exercises.ts`, `analysisQueries.ts` | não mudam |

**Files:**

- Modify: `src/db/repositories/workoutQueries.ts` (`findLastTime`, `getLastTimes`), `src/domain/workouts/prefill.ts`, `src/domain/workouts/lastTimeLine.ts`; os `toEqual({ sameVariation: null, anywhere: null })` de `workoutQueries.test.ts` ganham `elsewhere: null`
- Test: `src/db/repositories/workoutQueries.test.ts`, `src/domain/workouts/prefill.test.ts`, `src/domain/workouts/lastTimeLine.test.ts`

**Interfaces:**

- Consumes: `workouts.placeId`, `places` (tarefa 1); `placeNames`, `createPlace`, `setWorkoutPlace` (tarefa 3); `lastTimeLine` com `current.loadType?` e a conversão da última vez, `LastValues.loadType?` (da parte 2, tarefa 7).
- Produces:

```ts
// workoutQueries.ts
/** The last time of the exercise in another place, with that place's name (null: it was "sem local"). */
export type LastTimeElsewhere = { last: LastTime; placeName: string | null };
export function getLastTimes(
  db: Db,
  query: {
    exerciseId: string;
    routineId: string;
    variationIndex: number;
    excludeWorkoutId: string;
    before?: WorkoutPlace;
    /** The place of the workout: only workouts there count. Absent or null: only the workouts without place. */
    placeId?: string | null;
  },
): {
  sameVariation: LastTime | null; // same routine and variation, same place
  anywhere: LastTime | null; // any routine, same place
  /** Any routine, any place, read only when `anywhere` is null: the first time of the exercise at this place. */
  elsewhere: LastTimeElsewhere | null;
};
// prefill.ts — PrefillInput
/**
 * The last time of the exercise in another place. It counts only while `lastAnywhere` is null (the first
 * workout of the exercise at this place), after the last times here and before the planned load.
 * Absent: null.
 */
lastElsewhere?: LastTime | null;
// lastTimeLine.ts
/** Where the last time of the line comes from. */
export type LastTimeLead =
  | { from: 'here'; atPlace: boolean } // atPlace: the workout has a place, so "última vez aqui"
  | { from: 'elsewhere'; placeName: string | null }; // a reference only: no arrows
export function lastTimeLine(
  current: { measure: Measure; loadType?: LoadType; loadGrams: number | null; reps: number | null; seconds: number | null }, // (da parte 2, tarefa 7)
  last: LastValues | null,
  /** Absent: { from: 'here', atPlace: false }, the line of today. */
  lead?: LastTimeLead,
): LastTimeLine;
```

Regras:

- `findLastTime` recebe o filtro do local junto com o de hoje: `placeId == null` → `isNull(workouts.placeId)`, senão `eq(workouts.placeId, placeId)`. `elsewhere` usa `findLastTime` sem filtro de local nem de ficha, com o mesmo `excludeWorkoutId` e o mesmo `before`, e o nome por `placeNames`; quando `anywhere` existe, `elsewhere` é `null` sem consulta.
- `prefillSet`, na ordem de `resolve`: a previsão mudou desde a mesma variação aqui (`plan-changed`, como hoje) → a mesma variação aqui → qualquer ficha aqui → **o comentário** `// Part 5: the planned load of the place's own routine comes here, before the last time elsewhere.` → a última vez em outro lugar (`from: 'last'`, com `last: lastElsewhere`, para a diferença de hoje valer também) só quando `lastAnywhere === null` → a carga prevista → a série anterior de hoje. As repetições seguem a mesma ordem (é o mesmo `resolve`). `prefillSeconds` ganha o mesmo passo: `timedSeconds(lastSameVariation) ?? timedSeconds(lastAnywhere) ?? (lastAnywhere === null ? timedSeconds(lastElsewhere) : null) ?? planned.seconds`.
- `lastTimeLine`, com o texto e o falado de hoje depois do começo:
  - `{ from: 'here', atPlace: false }` (ou ausente): como hoje, "última vez 65 kg × 10", com as setas;
  - `{ from: 'here', atPlace: true }`: "última vez aqui 65 kg × 10", com as setas; falado "última vez aqui 65 kg, 10 repetições; hoje 2,5 kg a mais";
  - `{ from: 'elsewhere', placeName: 'Smart Fit Centro' }`: "em Smart Fit Centro 60 kg × 10", **sem** `diffs`; falado "última vez em Smart Fit Centro, 60 kg, 10 repetições";
  - `{ from: 'elsewhere', placeName: null }`: "última vez sem local 60 kg × 10", sem `diffs`; falado "última vez sem local, 60 kg, 10 repetições";
  - sem série equivalente, de qualquer lado: "última vez --", como hoje.
  A conversão da parte 2 (a última vez escrita no tipo de `current`) vale igual para as três formas: ela vem antes do texto.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// workoutQueries.test.ts — createPlace(db, 'Smart Fit Centro') = A, 'Bluefit Savassi' = B; ended workouts of
// "Ficha A", variation 0, with a done set of the exercise: at A on 20/11, without place on 22/11, at B on 23/11
it('finds the last times among the workouts at the place of the workout'); // placeId A → sameVariation and
// anywhere on 20/11, elsewhere null
it('finds the last times among the workouts without place for a workout without place'); // Review Focus 1, 2:
// placeId null (and placeId absent) → 22/11
it('gives the last time elsewhere, with its place name, only when the place has none'); // a third place C →
// sameVariation and anywhere null, elsewhere { last on 23/11, placeName 'Bluefit Savassi' }
it('gives no name for a last time elsewhere that had no place'); // only the 22/11 workout exists → placeName null
it('reads no last time elsewhere when the exercise was done here in another routine'); // Review Focus 2
it('bounds the last time elsewhere by `before`, as the others'); // a workout ended at C on 21/11, opened to be
// corrected → elsewhere is the 20/11 one at A, not the later ones

// prefill.test.ts — with the file's own builders of LastTime and WorkoutSet
it('starts a first workout at a place from the last time elsewhere, before the planned load');
// lastAnywhere null, lastElsewhere done 70_000 × 8, planned 80_000 × 10 → { loadGrams: 70_000, reps: 8 }
it('takes nothing from elsewhere once the exercise was done here, even without that set'); // Review Focus 2
// lastAnywhere with only a warm-up done, lastElsewhere done 70_000 for work 1, planned 80_000 → 80_000
it('keeps the last time here before the last time elsewhere');
it('applies today\'s difference to a load that came from elsewhere');
it('opens the time pad of a first workout at a place on the time done elsewhere'); // prefillSeconds
it('reads an input without lastElsewhere as before'); // the existing tests pass unchanged

// lastTimeLine.test.ts
expect(lastTimeLine(
  { measure: 'reps', loadGrams: 62_500, reps: 10, seconds: null },
  { measure: 'reps', loadGrams: 60_000, reps: 10, seconds: null },
  { from: 'here', atPlace: true },
)).toMatchObject({ lastText: 'última vez aqui 60 kg × 10', diffs: [{ field: 'load', direction: 'up', text: '2,5 kg' }] }); // frame 3
expect(lastTimeLine(
  { measure: 'reps', loadGrams: 62_500, reps: 10, seconds: null },
  { measure: 'reps', loadGrams: 60_000, reps: 10, seconds: null },
  { from: 'elsewhere', placeName: 'Smart Fit Centro' },
)).toMatchObject({ lastText: 'em Smart Fit Centro 60 kg × 10', diffs: [] }); // frame 7: no arrow even with a change
expect(lastTimeLine(
  { measure: 'reps', loadGrams: 60_000, reps: 10, seconds: null },
  { measure: 'reps', loadGrams: 60_000, reps: 10, seconds: null },
  { from: 'elsewhere', placeName: null },
).lastText).toBe('última vez sem local 60 kg × 10');
it('speaks where the last time comes from'); // 'última vez aqui 60 kg, 10 repetições; hoje 2,5 kg a mais';
// 'última vez em Smart Fit Centro, 60 kg, 10 repetições'
it('writes "última vez --" whatever the lead when there is no equivalent set');
it('writes a reference elsewhere in the load type of the card'); // (da parte 2, tarefa 7): current per_side,
// last total 35_000, elsewhere 'Bluefit Savassi' → 'em Bluefit Savassi 17,5 kg × 12', no diffs
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/workoutQueries.test.ts src/domain/workouts`. Expected: FAIL.

- [ ] **Step 3: Implementar** o filtro do local e `elsewhere` em `getLastTimes`, o passo de outro lugar em `prefillSet` e `prefillSeconds` (com o comentário da parte 5) e o `lead` de `lastTimeLine`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS, com `useLogSet.test.tsx` passando sem mudar (os treinos dos testes são todos sem local, e `placeId` ausente é "sem local").

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/workoutQueries.ts src/db/repositories/workoutQueries.test.ts src/domain/workouts/prefill.ts src/domain/workouts/prefill.test.ts src/domain/workouts/lastTimeLine.ts src/domain/workouts/lastTimeLine.test.ts
git commit -m "feat: find the last time of an exercise at the place of the workout"
```

### Task 7: A folha do local e os dois ícones

Desenho, seção 5: "tocar abre a lista dos locais, com 'Sem local' e 'Novo local', que pede só o nome" (decidido). Tela 39, quadro 2 (`.v39-sheet`: título "Local do treino", "Vem marcado o último local em que você treinou.", cada local com "último treino: 30/11", "Sem local", "+ Novo local" em amarelo, "Cancelar"); tela 40, quadro 8 (título "Novo local", "Só o nome. As fichas, as cargas e os ajustes começam pelo padrão.", o campo, "Cancelar" e "Salvar"). A mesma folha serve à "Conferir o treino" (tarefa 8), à troca do local de um treino (tarefa 10) e, depois, à parte 5.

**Files:**

- Create: `src/features/places/usePlaces.ts`, `src/features/places/NewPlaceSheet.tsx`, `src/features/places/PlacePicker.tsx`
- Modify: `src/ui/Icon.tsx`, `src/ui/OptionSheet.tsx`
- Test: `src/features/places/PlacePicker.test.tsx`, `src/features/places/NewPlaceSheet.test.tsx`, `src/ui/OptionSheet.test.tsx`, `src/ui/Icon.test.tsx`

**Interfaces:**

- Consumes: `listPlaces`, `createPlace`, `Place`, `PlaceListItem` (tarefa 3); `NO_PLACE_KEY`, `NO_PLACE_LABEL`, `PLACE_NAME_MAX`, `placeKey`, `placeIdOf`, `placeNameError` (tarefa 2); `formatIsoDayMonth`; `OptionSheet` com `subtitle` e `Option.description` (da parte 2, tarefa 9) e `closeLabel` (da parte 1, tarefa 13); `TextField`, `Button`, `useKeyboardHeight` de `src/ui/`; `useAttempt`.
- Produces:

```ts
// Icon.tsx
'map-pin': MapPin, // the place of a workout (the pin of mockups 39 and 40)
adjust: SlidersHorizontal, // "Ajustes do aparelho" in the exercise menu
// OptionSheet.tsx — new optional prop
/** A row under the options, in the accent colour with its icon, that is not a choice (mockup 39, "+ Novo local"). */
action?: { label: string; icon: IconName; onPress: () => void };
// usePlaces.ts
/** The places, read when `active` turns true, and the creation of one through useAttempt(screen). */
export function usePlaces(screen: string, active: boolean): {
  places: PlaceListItem[];
  /** The place created, or null when it failed (a ValidationError was warned, anything else reported). */
  create(name: string): Place | null;
};
// NewPlaceSheet.tsx
export function NewPlaceSheet(props: {
  visible: boolean;
  /** The names in use: a repeated one is said on the sheet, which stays open. */
  takenNames: readonly string[];
  onSave: (name: string) => void;
  onClose: () => void;
}): JSX.Element;
// PlacePicker.tsx
export function PlacePicker(props: {
  visible: boolean;
  /** The place chosen now; null for "Sem local". */
  value: string | null;
  /** For the errors and the toasts: the screen that opened it. */
  screen: string;
  /** A place picked, created (it comes chosen), or null for "Sem local". The picker closes itself first. */
  onChoose: (place: Place | null) => void;
  onClose: () => void;
}): JSX.Element;
```

Regras:

- `PlacePicker` é uma `OptionSheet` com `title="Local do treino"`, `subtitle="Vem marcado o último local em que você treinou."`, `value={placeKey(value)}`, uma opção por local (`label` o nome, `description` `` `último treino: ${formatIsoDayMonth(lastWorkoutDate)}` `` quando há data), depois `{ value: NO_PLACE_KEY, label: NO_PLACE_LABEL }`, `action={{ label: 'Novo local', icon: 'plus', onPress }}` e o "Cancelar" de sempre. Escolher fecha e chama `onChoose` com o local (ou `null`, por `placeIdOf`). "Novo local" troca a folha pela `NewPlaceSheet`; salvar cria por `usePlaces.create` e, se deu, fecha as duas e chama `onChoose` com o local novo; "Cancelar" da `NewPlaceSheet` volta à lista.
- `NewPlaceSheet`: um `Modal` como a `OptionSheet` (fundo que fecha, folha embaixo), título "Novo local", a linha "Só o nome. As fichas, as cargas e os ajustes começam pelo padrão." (`caption`, `colors.textMuted`), `TextField` `label="Nome do local"`, `autoFocus`, `maxLength={PLACE_NAME_MAX}`, com `error` = `PLACE_NAME_TAKEN` quando `placeNameError` diz isso (nada para o campo vazio); "Cancelar" (`tonal`) e "Salvar" (`primary`) lado a lado, cada um em `flex: 1`; "Salvar" apagado enquanto `placeNameError(name, takenNames) !== null`. O fundo da folha sobe com o teclado: `paddingBottom` soma `useKeyboardHeight()`. O campo começa vazio a cada vez que a folha abre.
- A frase do nome repetido fica na folha, e não num toast: a folha é um `Modal` por cima de tudo. O `ValidationError` de `createPlace` (dois toques, ou um local criado em outra tela) ainda passa por `useAttempt`.
- `OptionSheet`: `action` é uma linha `accessibilityRole="button"`, embaixo das opções e antes do botão de fechar, com o ícone e o texto em `colors.accent`; tocar chama `onPress` (a folha não fecha sozinha). As folhas que não passam `action` não mudam.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// Icon.test.tsx
it('has the map-pin of the place and the sliders of the machine settings'); // 'lucide lucide-map-pin',
// 'lucide lucide-sliders-horizontal'
// OptionSheet.test.tsx
it('draws an action row under the options, not a choice, and reports its press without closing');
// PlacePicker.test.tsx — renderWithProviders(<PlacePicker visible value=… screen="Teste" onChoose onClose />, { db })
it('lists the places with their last workout, then "Sem local" and "Novo local", the current one checked');
// 'Smart Fit Centro' with a workout on 30/11 → 'último treino: 30/11'; a place never trained has no such line
it('checks "Sem local" when the value is null, and gives null when it is chosen');
it('gives the place chosen');
it('creates a place with only its name and gives it chosen'); // Novo local → type 'Bluefit Savassi' → Salvar →
// onChoose({ id, name: 'Bluefit Savassi' }); listPlaces(db) has it
it('goes back to the list from "Cancelar" of the new place, creating nothing');
// NewPlaceSheet.test.tsx
it('keeps "Salvar" off while the name is blank'); // Review Focus 3
it('says a repeated name on the sheet and keeps "Salvar" off'); // takenNames ['Smart Fit Centro'], type
// ' smart fit centro' → 'Já existe um local com esse nome.' on the screen
it('lifts the sheet above the keyboard'); // jest.spyOn(Keyboard, 'addListener') captures the 'keyboardDidShow'
// listener; calling it with { endCoordinates: { height: 300 } } → the sheet's paddingBottom >= 300
it('starts empty each time it opens');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/ui src/features/places`. Expected: FAIL.

- [ ] **Step 3: Implementar** os ícones, `action` na `OptionSheet`, `usePlaces`, `NewPlaceSheet` e `PlacePicker`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/Icon.tsx src/ui/Icon.test.tsx src/ui/OptionSheet.tsx src/ui/OptionSheet.test.tsx src/features/places/usePlaces.ts src/features/places/NewPlaceSheet.tsx src/features/places/NewPlaceSheet.test.tsx src/features/places/PlacePicker.tsx src/features/places/PlacePicker.test.tsx
git commit -m "feat: choose or create the place of a workout in a sheet"
```

### Task 8: O campo "Local" na "Conferir o treino"

Desenho, seção 5: "Na 'Conferir o treino' entra o campo 'Local', já preenchido com o último local usado" (decidido). Tela 39, quadro 1 (o rótulo "Local" e o campo com o alfinete, o nome e a seta, entre a linha da ficha e a lista).

**Files:**

- Modify: `src/features/workout/useReviewDraft.ts`, `src/features/workout/ReviewWorkoutScreen.tsx`
- Test: `src/features/workout/useReviewDraft.test.ts`, `src/features/workout/ReviewWorkoutScreen.test.tsx`

**Interfaces:**

- Consumes: `lastUsedPlace`, `Place`, `createPlace`, `getWorkout` (tarefa 3); `PlacePicker` (tarefa 7); `placeLabel`, `NO_PLACE_LABEL` (tarefa 2); `Icon` `map-pin` e `chevron-down`.
- Produces:

```ts
// useReviewDraft.ts — Review
/** Where the workout is going to be done; null for "Sem local". Kept when the routine or variation changes. */
place: Place | null;
// ReviewDraftApi
/**
 * Changes the place. In this part the list stays as it is; part 5 puts here the switch to the place's
 * own routine (and the list back to its start), when the place has one.
 */
selectPlace(place: Place | null): void;
export function toStartInput(
  routineId: string,
  variationIndex: number,
  list: ReviewExercise[],
  placeId: string | null,
): StartWorkoutInput;
```

Regras:

- A primeira leitura de `useReviewDraft` (a de `useState`, junto com `openRoutine`) lê `lastUsedPlace(db)`; `selectVariation` e `selectRoutine` mantêm o local.
- `ReviewWorkoutScreen`: no `ListHeaderComponent`, depois da linha dos fatos, o rótulo "Local" (`caption`, `colors.textMuted`) e o campo: `Pressable` de altura 52, borda 1 `colors.line2`, raio `radius.md`, `paddingHorizontal: spacing.md`, o ícone `map-pin` 16 `colors.textSecondary`, o nome (`body`, uma linha) ou `NO_PLACE_LABEL`, e `chevron-down` 16 `colors.textMuted` à direita; `accessibilityRole="button"`, `accessibilityLabel` `` `Local: ${placeLabel(review.place?.name ?? null)}` ``. Tocar abre o `PlacePicker` (`value={review.place?.id ?? null}`, `screen={SCREEN}`); escolher chama `draft.selectPlace`. Vale também no modo de lançar um dia passado.
- `start` e `launch` passam `review.place?.id ?? null` a `toStartInput`. Trocar o local não muda a lista, a ordem nem os exercícios trocados (parte 5).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useReviewDraft.test.ts — the existing toStartInput calls gain null as the 4th argument
it('opens on the place of the latest workout that had one, and without place when none had');
it('changes the place, keeping the list as changed'); // a removed exercise stays removed after selectPlace
it('keeps the place when another variation or routine is chosen');
it('puts the place in the input that starts the workout'); // toStartInput(…, 'p1').placeId === 'p1'

// ReviewWorkoutScreen.test.tsx
it('shows the field "Local" with the place of the last workout'); // getByRole('button', { name:
// 'Local: Smart Fit Centro' }); a database with no place → 'Local: sem local'
it('starts the workout at the place chosen in the sheet'); // pick 'Bluefit Savassi' → Iniciar treino →
// getActiveWorkout(db)?.placeId is that place's id
it('starts the workout without place when "Sem local" is chosen');
it('creates a place from the sheet and starts the workout there');
it('launches a past workout at the place chosen'); // date param: the launched workout's placeId
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/useReviewDraft.test.ts src/features/workout/ReviewWorkoutScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** o local no rascunho, `selectPlace` (com o comentário da parte 5), o quarto parâmetro de `toStartInput` e o campo na tela.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/useReviewDraft.ts src/features/workout/useReviewDraft.test.ts src/features/workout/ReviewWorkoutScreen.tsx src/features/workout/ReviewWorkoutScreen.test.tsx
git commit -m "feat: choose the place of the workout on the review screen"
```

### Task 9: O local junto do treino nas listas

Desenho, seção 5: "O local aparece junto do treino onde ele é listado: Hoje, calendário, treino encerrado, histórico das análises" (proposta); o local "aparece ao lado" do título, sem entrar nele ("Para quem for construir"). O treino encerrado é da tarefa 10, onde o local também se troca.

O que cada tela mostra. Nas listas, só um local que existe: um treino "sem local" não ganha linha (todo o histórico de antes desta versão é sem local, e "sem local" em cada linha seria ruído).

| Tela | Onde | O que mostra |
| --- | --- | --- |
| Hoje, "Em andamento" e "Feito hoje" (`WorkoutCard`) | logo abaixo da linha do relógio | `PlaceLine` com o nome |
| Calendário, um dia (`DayView`, `WorkoutBlock`) | abaixo do título, antes da linha dos horários (também no treino em andamento) | `PlaceLine` com o nome |
| Histórico das Análises (`HistoryRow`) | na linha de baixo, ao lado da duração e de "não concluído" | `PlaceLine` em `caption` |
| Treinos não concluídos (`IncompleteWorkoutsScreen`) | a linha do dia | `` `${whenText(item)} · ${item.placeName}` `` |
| Análise de um treino (`WorkoutAnalysisScreen`) | abaixo da linha da situação e do dia | `PlaceLine` com o nome |

**Files:**

- Create: `src/features/places/PlaceLine.tsx`
- Modify: `src/features/today/WorkoutCard.tsx`, `src/features/today/TodayScreen.tsx`, `src/features/calendar/DayView.tsx`, `src/features/analysis/HistoryRow.tsx`, `src/features/workout/IncompleteWorkoutsScreen.tsx`, `src/features/analysis/WorkoutAnalysisScreen.tsx`
- Test: `src/features/places/PlaceLine.test.tsx`, `src/features/today/TodayScreen.test.tsx`, `src/features/calendar/DayView.test.tsx`, `src/features/analysis/HistorySection.test.tsx`, `src/features/workout/IncompleteWorkoutsScreen.test.tsx`, `src/features/analysis/WorkoutAnalysisScreen.test.tsx`

**Interfaces:**

- Consumes: `Workout.placeName` (tarefa 3); `WorkoutListItem.placeName`, `HistoryItem.placeName`, `WorkoutEntry.placeName` (tarefa 5); `createPlace`, `setWorkoutPlace` (tarefa 3); `Icon` `map-pin` (tarefa 7).
- Produces:

```ts
// PlaceLine.tsx
/** The pin and the name of a workout's place, on one line (cut with an ellipsis). */
export function PlaceLine(props: { name: string; variant?: 'label' | 'caption' }): JSX.Element; // default 'label'
// WorkoutCard.tsx — new optional prop
/** The place's name; null or absent: no line. */
place?: string | null;
```

Regras:

- `PlaceLine`: fileira com `gap: 6`, ícone `map-pin` 14 (`caption`) ou 16 (`label`) em `colors.textSecondary`, o nome na mesma cor, `numberOfLines={1}`, `accessibilityLabel` `` `Local: ${name}` `` na fileira.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// PlaceLine.test.tsx
it('draws the pin and the name, read as "Local: …"');
// TodayScreen.test.tsx
it('shows the place of the workout in progress and of the ones done today, and nothing for one without');
// DayView.test.tsx
it('shows the place of the workouts of the day');
// HistorySection.test.tsx
it('shows the place in the row of a workout that had one');
// IncompleteWorkoutsScreen.test.tsx
it('adds the place to the day line of a workout that had one'); // 'sexta, 27/11, 18:05 a 18:41 · Smart Fit Centro'
// WorkoutAnalysisScreen.test.tsx
it('shows the place under the status line, and nothing for a workout without place');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/places src/features/today src/features/calendar src/features/analysis src/features/workout/IncompleteWorkoutsScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** `PlaceLine` e o local em cada tela da tabela.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/places/PlaceLine.tsx src/features/places/PlaceLine.test.tsx src/features/today/WorkoutCard.tsx src/features/today/TodayScreen.tsx src/features/today/TodayScreen.test.tsx src/features/calendar/DayView.tsx src/features/calendar/DayView.test.tsx src/features/analysis/HistoryRow.tsx src/features/analysis/HistorySection.test.tsx src/features/workout/IncompleteWorkoutsScreen.tsx src/features/workout/IncompleteWorkoutsScreen.test.tsx src/features/analysis/WorkoutAnalysisScreen.tsx src/features/analysis/WorkoutAnalysisScreen.test.tsx
git commit -m "feat: show the place of a workout wherever workouts are listed"
```

### Task 10: Trocar o local de um treino

Desenho, seção 5: "Pode ser trocado depois, ao corrigir o treino" (proposta). O treino encerrado mostra o local (também "sem local", porque é ali que se troca), num fato tocável como o "Horário"; o "Resumo do treino" do treino em andamento ganha o mesmo fato, para um local escolhido errado na "Conferir o treino" ser acertado antes da série seguinte (proposta deste plano, nas perguntas em aberto).

**Files:**

- Create: `src/features/places/WorkoutPlaceField.tsx`
- Modify: `src/features/workout/WorkoutDetailScreen.tsx`, `src/features/workout/WorkoutSummaryScreen.tsx`
- Test: `src/features/places/WorkoutPlaceField.test.tsx`, `src/features/workout/WorkoutDetailScreen.test.tsx`, `src/features/workout/WorkoutSummaryScreen.test.tsx`

**Interfaces:**

- Consumes: `setWorkoutPlace`, `createPlace` (tarefa 3); `PlacePicker` (tarefa 7); `placeLabel` (tarefa 2); `Fact` de `src/features/workout/Fact.tsx` (com `onPress`, o lápis ao lado do rótulo); `notifyWorkoutsChanged`; `useAttempt`, `useToast`.
- Produces:

```ts
// WorkoutPlaceField.tsx
/**
 * The fact "Local" of a workout (its place, or "sem local"), with the pencil: pressing it opens the
 * PlacePicker, and the place picked is saved at once (setWorkoutPlace), with the toast "Local salvo".
 */
export function WorkoutPlaceField(props: {
  workout: Pick<Workout, 'id' | 'placeId' | 'placeName'>;
  screen: string;
}): JSX.Element;
```

Regras:

- O fato: `<Fact label="Local" icon="map-pin" onPress={…}>{placeLabel(workout.placeName)}</Fact>`. Escolher o mesmo local não grava nada. Gravou: `notifyWorkoutsChanged()` e `toast.show({ message: 'Local salvo' })`; a tela lê o treino de novo pelo aviso.
- `WorkoutDetailScreen`: numa fileira própria logo abaixo da fileira dos fatos (Dia, Horário, Duração), com a mesma borda de baixo (`colors.line1`); os quatro não cabem numa fileira de 360 dp.
- `WorkoutSummaryScreen`: na mesma posição, abaixo dos três fatos (Início, Tempo, Descanso), dentro do `PausedDim` (pausado, não responde, como o resto).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// WorkoutPlaceField.test.tsx
it('shows the place of the workout, and "sem local" for one without');
it('saves the place picked at once, with "Local salvo"'); // getWorkout(db, id)?.placeId
it('saves nothing when the same place is picked');
it('creates a place from the sheet and puts the workout there');
it('reports a save that fails and keeps the place'); // jest.spyOn(placesRepository, 'setWorkoutPlace') throws →
// listErrors(db) has it with the screen given
// WorkoutDetailScreen.test.tsx
it('changes the place of an ended workout without touching its status or times'); // Review Focus 2
// WorkoutSummaryScreen.test.tsx
it('changes the place of the workout in progress from the summary');
it('takes no touch on the place while paused');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/places src/features/workout/WorkoutDetailScreen.test.tsx src/features/workout/WorkoutSummaryScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** `WorkoutPlaceField` e o fato nas duas telas.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/places/WorkoutPlaceField.tsx src/features/places/WorkoutPlaceField.test.tsx src/features/workout/WorkoutDetailScreen.tsx src/features/workout/WorkoutDetailScreen.test.tsx src/features/workout/WorkoutSummaryScreen.tsx src/features/workout/WorkoutSummaryScreen.test.tsx
git commit -m "feat: change the place of a workout from its summary or once ended"
```

### Task 11: A evolução de um exercício por local

Desenho, seção 5, "A evolução por local": "uma fileira deixa escolher o local, com 'Todos' no fim. A tela abre no local do treino mais recente daquele exercício" (decidido, opção A); "os dois gráficos, os números, as setas, os avisos de posição, a lista e o CSV mostram só os treinos daquele local"; "'Sem local' conta como um local nessa fileira … A fileira só aparece quando há mais de uma escolha além de 'Todos'". Tela 39, quadro 9 (a fileira sob o período: o local escolhido em branco, "Todos" por último; na lista, "Ficha A · Smart Fit Centro").

**Files:**

- Create: `src/domain/analysis/placeFilter.ts`, `src/features/analysis/PlaceFilterStrip.tsx`
- Modify: `src/domain/analysis/csv.ts`, `src/features/analysis/useEvolution.ts`, `src/features/analysis/ExerciseEvolutionScreen.tsx`, `src/features/analysis/ChartsView.tsx`
- Test: `src/domain/analysis/placeFilter.test.ts`, `src/domain/analysis/csv.test.ts`, `src/features/analysis/useEvolution.test.tsx`, `src/features/analysis/ExerciseEvolutionScreen.test.tsx`

**Interfaces:**

- Consumes: `ExerciseSession.placeId/placeName`, `EvolutionPoint.placeName` (tarefa 5); `NO_PLACE_KEY`, `NO_PLACE_LABEL`, `placeKey`, `placeLabel` (tarefa 2); `createPlace`, `setWorkoutPlace` (tarefa 3); `Chip` de `src/ui/Chip.tsx`; `evolutionPoints(sessions, measure, loadType)` e a coluna `tipo_carga` (da parte 2, tarefa 4).
- Produces:

```ts
// placeFilter.ts
export const ALL_PLACES_KEY = 'all';
export type PlaceChoice = { key: string; label: string };
/**
 * The places the sessions were done in, by their newest session, newest first ("Sem local" among them,
 * NO_PLACE_KEY), then "Todos" (ALL_PLACES_KEY). Empty when they were done in fewer than two places.
 */
export function placeChoices(sessions: readonly ExerciseSession[]): PlaceChoice[];
/** The key of the place of the newest session (by date, then start); ALL_PLACES_KEY without sessions. */
export function newestPlaceKey(sessions: readonly ExerciseSession[]): string;
/** The sessions of that place; every one for ALL_PLACES_KEY. */
export function sessionsAt(sessions: readonly ExerciseSession[], key: string): ExerciseSession[];
// useEvolution.ts — Evolution
/** The row of places; empty: no row. Built from every session, whatever the period. */
places: PlaceChoice[];
/** The key chosen: as chosen while it is in `places`, else newestPlaceKey; ALL_PLACES_KEY with no row. */
place: string;
setPlace(key: string): void;
/** Now: every ended workout with the exercise AT THE PLACE CHOSEN, oldest first, whatever the period. */
sessions: ExerciseSession[];
// PlaceFilterStrip.tsx
export function PlaceFilterStrip(props: { choices: PlaceChoice[]; value: string; onChange: (key: string) => void }): JSX.Element;
// csv.ts — CSV_HEADER gains 'local' right after 'variacao'; each row writes the place's name, or 'sem local'
```

Regras:

- `useEvolution` filtra antes de tudo: `sessions` (o que a tela recebe) = `sessionsAt(lidas, place)`; o período, as medidas, os pontos, a posição de sempre e a seleção saem dela, então os gráficos, os números, as setas, os avisos de posição, a lista e o CSV (do período e de tudo, que já usam `sessions`) seguem o local sem mudar. `setPlace` limpa a seleção, como `setPeriod`. `neverDone` continua `sessions.length === 0`: um local da fileira sempre tem treino.
- A fileira (`PlaceFilterStrip`, como `GroupFilterStrip`: `ScrollView` horizontal com `testID="place-filter"`, um `Chip` por escolha, "Todos" por último) fica logo abaixo do período (e da medida, quando ela aparece), só quando `places.length > 0`.
- `WorkoutRow` (`ChartsView.tsx`): a legenda vira `` `${point.title} · ${point.placeName}` `` quando há local; sem local, o título como hoje.
- CSV: `textCell(session.placeName ?? 'sem local')` na coluna `local`; nenhuma outra coluna muda.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// placeFilter.test.ts — sessions built from `bench` with placeId/placeName set
it('offers the places by their newest session, "Sem local" among them, and "Todos" last'); // Review Focus 5
it('offers nothing when every session was at one place, or every one without place');
it('opens on the place of the newest session, "Sem local" included');
expect(sessionsAt(sessions, ALL_PLACES_KEY)).toHaveLength(sessions.length);
it('keeps only the sessions of the place, or of none for NO_PLACE_KEY');
// csv.test.ts — HEADER gains 'local' after 'variacao'; every expected row gains 'sem local' there
it('writes the place of each workout'); // a session at 'Smart Fit Centro' → that name in the column
// useEvolution.test.tsx — evolutionDb(), doExercise on 11/11, 18/11 and 26/11; createPlace; setWorkoutPlace
it('opens on the place of the newest workout and keeps only its workouts');
it('shows every workout under "Todos", and none of another place under one');
it('keeps the place chosen across a period change, and falls back to the newest when it leaves the data');
// ExerciseEvolutionScreen.test.tsx
it('shows the row of places under the period, with "Todos" last, only with more than one place'); // Review Focus 5
it('follows the place chosen in both charts, the numbers and the list'); // 'Maior carga por treino' value and the
// rows of 'Treinos com este exercício' change with the chip
it('writes the place beside the title in the list'); // 'Ficha A, Foco peito · Smart Fit Centro'
it('exports only the workouts of the place chosen, with the column "local"'); // the mocked share call's text
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar** `placeFilter.ts`, o filtro em `useEvolution`, a fileira, a legenda da lista e a coluna do CSV.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis/placeFilter.ts src/domain/analysis/placeFilter.test.ts src/domain/analysis/csv.ts src/domain/analysis/csv.test.ts src/features/analysis/useEvolution.ts src/features/analysis/useEvolution.test.tsx src/features/analysis/PlaceFilterStrip.tsx src/features/analysis/ExerciseEvolutionScreen.tsx src/features/analysis/ExerciseEvolutionScreen.test.tsx src/features/analysis/ChartsView.tsx
git commit -m "feat: show the evolution of an exercise by place"
```

### Task 12: A "última vez aqui" na tela de registrar série

Desenho, seção 5, "A carga por local", o mesmo da tarefa 6, agora na tela; tela 39, quadros 3 e 7. Só o estado da tela: as regras são da tarefa 6.

**Files:**

- Modify: `src/features/workout/useLogSet.ts`
- Test: `src/features/workout/useLogSet.test.tsx`

**Interfaces:**

- Consumes: `getLastTimes` com `placeId` e `elsewhere`, `PrefillInput.lastElsewhere`, `LastTimeLead`, `lastTimeLine(current, last, lead)` (tarefa 6); `Workout.placeId` (tarefa 3); `createPlace`, `setWorkoutPlace` (tarefa 3); no hook, `lastRead`, `last`, `lastValues`, `lastTimeFor`, `items` de hoje; `loadType`, `lastTimeIn` (da parte 2, tarefas 7 e 8).
- Produces: nada novo em `LogSet`: `lastTime` e `lastTimeWith` passam a trazer o texto do local.

Regras:

- `lastRead` passa `placeId: workout?.placeId ?? null` a `getLastTimes` e guarda `elsewhere`; `workout?.placeId` entra nas dependências, então trocar o local de um treino (tarefa 10) troca a última vez na hora.
- `last` (a mesma variação aqui, senão qualquer ficha aqui) continua sendo o da tabela de comparação, de `lastLabel` e de `canToggleLast`: "Comparar com a última vez" compara só com a última vez aqui, e o item some no primeiro treino de um local.
- O número preenchido: o `PrefillInput` ganha `lastElsewhere: lastTimeIn(lastRead.elsewhere?.last ?? null, loadType)`, ao lado das duas que a parte 2 já converte.
- A linha: a referência é `last ?? lastRead.elsewhere?.last ?? null`, com `lead` = `{ from: 'here', atPlace: workout.placeId !== null }` quando `last` existe ou não há `elsewhere`, senão `{ from: 'elsewhere', placeName: lastRead.elsewhere.placeName }`; `currentLast` (o que `lastTimeFor` compara) sai de `lastTimeValues(slots, referência)`. Os itens da fileira continuam com `lastValues` de `last`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useLogSet.test.tsx — the file's startWorkout / finishEarlierWorkout / renderLogSet; places by createPlace,
// workouts placed by setWorkoutPlace (the earlier one) and startTestWorkout's placeId (the current one)
it('fills and compares from the last time at the place of the workout'); // Review Focus 2
// an earlier workout at Smart Fit (70 kg on work 1), a later one without place (50 kg); the current at Smart Fit
// → loadGrams 70_000, lastTime.lastText 'última vez aqui 70 kg × 8'
it('fills and compares from the workouts without place in a workout without place'); // → 50_000, 'última vez …'
it('starts the first workout at a place from the last time elsewhere, naming it, with no arrow');
// the only earlier one at Bluefit Savassi; current at Smart Fit → its load, 'em Bluefit Savassi 70 kg × 8',
// diffs []; canToggleLast false
it('says "última vez sem local" when the reference elsewhere had no place'); // Review Focus 1
it('follows a change of the place of the workout at once'); // setWorkoutPlace + notifyWorkoutsChanged → the
// line and the prefilled load of the set to do change
it('writes a reference elsewhere in the load type of the card'); // (da parte 2, tarefa 8): a per-side exercise
// (setExerciseLoadType), last done elsewhere as 35 kg total → 'em Bluefit Savassi 17,5 kg × 12'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/useLogSet.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** o local na leitura, o `lastElsewhere` do preenchimento e a referência e o `lead` da linha.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/useLogSet.ts src/features/workout/useLogSet.test.tsx
git commit -m "feat: fill and compare a set from the last time at the place of the workout"
```

### Task 13: A folha "Ajustes do aparelho"

Desenho, seção 6: "A folha 'Ajustes do aparelho' abre só para ver: o nome de cada ajuste de um lado, o valor do outro, em linhas simples, sem etiquetas. Embaixo, 'Fechar' e 'Editar'" (decidido); "'Editar' mostra os campos: o valor de cada ajuste, um X para tirá-lo, e 'Adicionar ajuste'. Embaixo, 'Cancelar' e 'Salvar' lado a lado, com um espaço maior entre 'Adicionar ajuste' e os botões. Salvar volta ao modo de ver" (decidido); "Sem nenhum ajuste para mostrar, a folha abre direto nos campos"; "com o aviso 'Do padrão'". Tela 39, quadros 5 (`.v39-vl`, `.v39-btns`), 6 (`.v39-adj`: `.nm.fix` para o nome guardado, `.nm` para o nome novo, `.vl` de 86, o X) e 8; tela 40, quadros 10 ("Do padrão." e "Você ainda não mudou os ajustes deste aparelho neste local. O que mudar aqui vale só para Bluefit Savassi.") e 11. A folha não sabe de treino: a parte 5 a abre da ficha de um local e do cadastro do exercício.

**Files:**

- Create: `src/features/places/useMachineSettings.ts`, `src/features/places/MachineSettingsSheet.tsx`
- Test: `src/features/places/useMachineSettings.test.tsx`, `src/features/places/MachineSettingsSheet.test.tsx`

**Interfaces:**

- Consumes: `getMachineSettings`, `saveMachineSettings` (tarefa 4); `ShownSettings`, `MachineSetting`, `SettingDraft`, `draftsFor`, `newDraft`, `draftsToSettings`, `SETTING_NAME_MAX`, `SETTING_VALUE_MAX` (tarefa 2); `createPlace` (tarefa 3); `Button`, `useKeyboardHeight`, `Icon` (`plus`, `close`, `edit`); `useAttempt`, `reportError`.
- Produces:

```ts
// useMachineSettings.ts
/**
 * The settings of an exercise at a place (null: without place), read on mount and whenever the exercise or the
 * place changes; a read that fails is reported once (screen, 'ler os ajustes do aparelho') and shows nothing.
 * `save` writes through useAttempt(screen) and reads again; it says whether it went through.
 */
export function useMachineSettings(exerciseId: string | null, placeId: string | null, screen: string): {
  shown: ShownSettings;
  save(settings: readonly MachineSetting[]): boolean;
};
// MachineSettingsSheet.tsx
export function MachineSettingsSheet(props: {
  visible: boolean;
  exerciseName: string;
  /** Null: without place (the default itself, never "Do padrão"). */
  placeName: string | null;
  shown: ShownSettings;
  /** Says whether it was saved: the sheet goes back to reading only then. */
  onSave: (settings: MachineSetting[]) => boolean;
  onClose: () => void;
}): JSX.Element;
```

Regras:

- Abre (a cada `visible` verdadeiro) para ver quando `shown.settings` tem algo, senão direto nos campos, com `draftsFor(shown)`.
- O alto: o título "Ajustes do aparelho" (`heading`) e embaixo `` `${exerciseName} · ${placeName}` ``, ou só o nome do exercício sem local (`caption`, `colors.textMuted`).
- Para ver: uma linha por ajuste, o nome à esquerda (`body`, `colors.textSecondary`) e o valor à direita (`body`, `fontFamilies.semiBold`), borda de baixo `colors.line1`, sem etiquetas. Com `shown.fromDefault`, embaixo da lista, "**Do padrão.**" (`caption`, `fontFamilies.semiBold`, `colors.text`) seguido de `` ` Você ainda não mudou os ajustes deste aparelho neste local. O que mudar aqui vale só para ${placeName}.` `` (`caption`, `colors.textMuted`). Embaixo, "Fechar" (`tonal`) e "Editar" (`outline`, ícone `edit`), lado a lado, cada um em `flex: 1`.
- Editando: por linha, uma grade como `.v39-adj`: o nome (texto, se `fixedName`; senão um `TextInput` com `placeholder="Nome do ajuste"`, `maxLength={SETTING_NAME_MAX}`, `accessibilityLabel="Nome do ajuste"`), o valor (um `TextInput` de 86 de largura, centrado, `maxLength={SETTING_VALUE_MAX}`, `placeholder="–"`, `accessibilityLabel` `` `Valor de ${name}` `` ou "Valor do ajuste" para um nome em branco) e, se `removable`, o X (`close` 16, `accessibilityLabel` `` `Tirar ${name || 'ajuste'}` ``; sem ele, um espaço do mesmo tamanho). Os campos têm a borda e o fundo dos campos do app (`TextField`) e ficam amarelos com o cursor. Embaixo, "Adicionar ajuste" (ícone `plus`, `colors.accent`), que acrescenta `newDraft(drafts)`; depois um espaço de `spacing.xl` (maior que o `spacing.sm` entre as linhas) e "Cancelar" (`tonal`) e "Salvar" (`primary`) lado a lado.
- "Salvar" chama `onSave(draftsToSettings(drafts))`; deu: volta ao modo de ver, ou fecha a folha quando não sobrou nada para mostrar. Não deu: fica nos campos, com o que foi digitado. "Cancelar" volta ao modo de ver sem gravar, ou fecha quando a folha abriu direto nos campos.
- A lista rola dentro da folha (`ScrollView` com `keyboardShouldPersistTaps="handled"`) e a folha sobe com o teclado (`paddingBottom` soma `useKeyboardHeight()`).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useMachineSettings.test.tsx — renderHook with the DbProvider wrapper, a seeded exercise, createPlace
it('reads the settings of the exercise at the place, and again when the place changes');
it('saves and reads again, giving true'); // the first save at a place: shown.fromDefault false
it('reports a read that fails and shows nothing'); // jest.spyOn(machineSettingsRepository,
// 'getMachineSettings') throws → shown { settings: [], fromDefault: false }; listErrors(db) has it once
it('reports a save that fails and gives false');
// MachineSettingsSheet.test.tsx
it('opens to read: each name and value, "Fechar" and "Editar", under the exercise and the place'); // frame 5:
// 'Supino articulado · Smart Fit Centro'; without place only 'Supino articulado'
it('says "Do padrão." and that a change stays at this place, for a place still on the default'); // 40, frame 10
it('opens straight on the fields with "Altura do banco", "Encosto" and a row for a name of its own'); // 39,
// frame 8: no X on the two offered rows, one on the blank row
it('edits a value, removes a row with its X and adds one with "Adicionar ajuste"'); // the saved list
it('saves and goes back to reading, and stays on the fields when the save fails');
it('goes back to reading on "Cancelar" without saving, and closes when it opened on the fields');
it('closes after a save that leaves nothing to show');
it('puts "Cancelar" and "Salvar" side by side, with more room above them than between the rows'); // the gap
// above the buttons (spacing.xl) is larger than the margin between rows (spacing.sm)
it('lifts the sheet above the keyboard'); // as in NewPlaceSheet.test.tsx
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/places`. Expected: FAIL.

- [ ] **Step 3: Implementar** `useMachineSettings` e `MachineSettingsSheet`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/places/useMachineSettings.ts src/features/places/useMachineSettings.test.tsx src/features/places/MachineSettingsSheet.tsx src/features/places/MachineSettingsSheet.test.tsx
git commit -m "feat: show and edit the machine settings of an exercise in a sheet"
```

### Task 14: "Ajustes do aparelho" no menu do exercício, e o ponto amarelo

Desenho, seção 2, "O menu do exercício": "O menu tem, nesta ordem: 'Ajustes do aparelho', 'Comparar com a última vez' (uma chave), 'Trocar exercício' e 'Pular exercício'" (decidido); "O botão ganha um ponto amarelo quando o aparelho tem ajustes anotados para o local do treino"; seção 6, "Num treino 'sem local' … o ponto amarelo do botão aparece quando o exercício tem padrão". Tela 39, quadros 3 (`.v39-tool .dot`) e 4 (o local sob o nome no alto do menu, "Ajustes do aparelho" com "3 ajustes neste local"); tela 40, quadro 9 (o ponto com os ajustes do padrão num local novo).

**Files:**

- Modify: `src/features/workout/exerciseMenu.ts`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/features/workout/exerciseMenu.test.ts`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `exerciseMenuOptions`, `ExerciseMenuAction`, o botão `Menu do exercício` com o ícone `exercise-menu-icon`, `menuOpen`, `chooseMenuItem` (da parte 1, tarefa 13); `OptionSheet` com `subtitle` e `Option.description` (da parte 2, tarefa 9); `settingsSummary` (tarefa 2); `useMachineSettings`, `MachineSettingsSheet` (tarefa 13); `Workout.placeId/placeName`, `createPlace`, `startTestWorkout` com `placeId` (tarefa 3); `saveMachineSettings`, `getMachineSettings` (tarefa 4); `Icon` `adjust` (tarefa 7).
- Produces:

```ts
// exerciseMenu.ts
export type ExerciseMenuAction = 'settings' | 'compare' | 'swap' | 'skip';
export function exerciseMenuOptions(input: {
  ended: boolean;
  canCompare: boolean;
  comparing: boolean;
  /** The line under "Ajustes do aparelho": settingsSummary of what the sheet shows. */
  settingsLine: string;
}): Option<ExerciseMenuAction>[];
```

Regras:

- `exerciseMenuOptions` põe primeiro, sempre (também num treino encerrado aberto para correção), `{ value: 'settings', label: 'Ajustes do aparelho', icon: 'adjust', description: settingsLine }`; o resto como a parte 1 deixou. O menu nunca fica vazio, então o botão de menu aparece sempre que a parte 1 o deixava aparecer pelo teclado (escondido com o teclado aberto, como hoje).
- `LogSetScreen`: `useMachineSettings(exercise.exerciseId, workout.placeId, SCREEN)`; `settingsLine = settingsSummary(shown, workout.placeId !== null)`. A folha do menu ganha `subtitle={workout.placeName ?? undefined}` (sem local, nenhum). Escolher `settings` fecha o menu e abre a `MachineSettingsSheet` (`exerciseName`, `placeName={workout.placeName}`, `shown`, `onSave={save}`).
- O ponto: com `shown.settings.length > 0`, um círculo de 8 × 8, `colors.accent`, raio 4, no canto de cima à direita do botão (`position: 'absolute'`, `top: 7`, `right: 7`), `testID="exercise-menu-dot"`, e o botão diz ao leitor de tela `accessibilityValue={{ text: 'com ajustes do aparelho' }}` (o nome "Menu do exercício" não muda). Assim o ponto aparece com a lista do local, com o padrão mostrado num local sem a sua ("Do padrão", tela 40, quadro 9) e, sem local, com o padrão; e não aparece num aparelho sem nada anotado (tela 39, quadro 7).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// exerciseMenu.test.ts — every existing call gains settingsLine: 'nenhum ajuste anotado'; the expectations gain
// 'settings' first ('Ajustes do aparelho', icon 'adjust'); 'is empty in an ended workout with nothing to compare'
// becomes:
it('keeps only the machine settings in an ended workout with nothing to compare'); // values ['settings']
it('writes the summary of the settings under their item'); // description '3 ajustes neste local'

// LogSetScreen.test.tsx, describe 'the exercise menu' — 'opens the menu … the three items in order' becomes the four
// items, "Ajustes do aparelho" first; 'offers only the comparison in an ended workout, and no menu button when
// there is nothing to compare' becomes:
it('offers the machine settings and the comparison in an ended workout, never the swap or the skip');
// and the one with nothing to compare: the button is there, with 'Ajustes do aparelho' only
it('heads the menu with the place of the workout under the exercise name, and nothing without place');
it('opens "Ajustes do aparelho" from the menu, closing the menu'); // the sheet's title and 'Fechar' / 'Editar'
it('saves the first settings of the exercise at the place, and they become its default'); // Review Focus 4:
// type 'Altura do banco' 4 → Salvar → getMachineSettings(db, id, null).settings has it, and at the place
// fromDefault false
it('marks the menu button with the yellow dot when the sheet has settings to show'); // Review Focus 4:
// none → no 'exercise-menu-dot'; saved at the place → the dot; another place on the default → the dot; a
// workout without place with a default → the dot
it('says under "Ajustes do aparelho" how many settings there are and from where'); // '2 ajustes do padrão'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/exerciseMenu.test.ts src/features/workout/LogSetScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** o item no menu, a leitura dos ajustes, a folha, o subtítulo e o ponto na tela.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/exerciseMenu.ts src/features/workout/exerciseMenu.test.ts src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: open the machine settings from the exercise menu and mark the button when there are some"
```

### Task 15: O desenho registra o que o plano decidiu

Só texto. Leia o desenho no HEAD (ele pode ter mudado desde este plano) e só acrescente linhas, marcadas "(proposta, do plano)", sem reescrever as que estão lá.

**Files:**

- Modify: `docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md`

- [ ] **Step 1: Atualizar o texto** — na seção 5: o campo "Local" vale também ao lançar um treino de um dia passado; "o último local usado" é o do treino mais recente que teve local (um treino sem local no meio não muda o que vem marcado); a folha lista os locais pelo último treino, o mais recente primeiro, com "último treino: 30/11", e os nunca usados depois, pelo nome; "Novo local" diz na própria folha um nome repetido (sem diferença de maiúsculas, acentos ou espaços) e não salva um nome em branco; o local de um treino se troca num fato "Local", com o lápis, no treino encerrado e também no "Resumo do treino" durante o treino; nas listas (Hoje, dia do calendário, histórico, não concluídos, análise do treino, lista da evolução) aparece só um local que existe, com o alfinete, e "sem local" aparece no fato do treino encerrado e do resumo; num treino com local a linha diz "última vez aqui"; num treino sem local, "última vez"; a referência de outro lugar é "em Smart Fit Centro 60 kg × 10", ou "última vez sem local 60 kg × 10" quando ela foi sem local, sem seta; a última vez de outro lugar só entra no primeiro treino do exercício no local (havendo um treino ali, mesmo sem aquela série, ela não entra); "Comparar com a última vez" compara só com a última vez aqui; a fileira de locais da evolução é feita com todos os treinos do exercício, não só os do período; o CSV ganha a coluna `local`, logo depois de `variacao`, com o nome ou "sem local"; a lista da evolução põe o local depois do título. Na seção 6: os primeiros ajustes de um exercício num local viram o padrão e ficam também daquele local; tirar todos os ajustes num local volta ao padrão, com o aviso; um nome ou um valor em branco não é guardado; a folha sem nada para mostrar abre com "Altura do banco", "Encosto" e uma linha para um nome próprio; o nome de um ajuste já guardado não se edita (tira-se e acrescenta-se outro); o menu diz sob "Ajustes do aparelho" quantos são e de onde ("3 ajustes neste local", "2 ajustes do padrão", "nenhum ajuste anotado"), e o alto do menu leva o nome do local; o ponto amarelo aparece sempre que a folha tem algo para mostrar, também com o padrão num local sem a sua; o item aparece também num treino encerrado aberto para correção, então o botão de menu está sempre ali. Em "O que muda no banco": as tabelas `places` (nome único sem diferença de maiúsculas e acentos) e `machine_settings` (exercício, local nulo para o padrão, ordem, nome, valor) e a coluna `workouts.place_id`; apagar um local deixa os treinos dele sem local e leva os ajustes dele (a parte 5 acrescenta a ficha).

- [ ] **Step 2: Conferir** — Run: `pnpm format:check`. Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md
git commit -m "docs: record what the plan of part 4 settled in the design after 1.0.0"
```

### Task 16: A versão nova nos celulares (feita pelo orquestrador)

Ver a seção seguinte. A versão anterior é a 1.2.0 da parte 2 (`android.versionCode` 7) (da parte 2, tarefa 11). A parte 3 não libera versão sozinha: se ela sair junto com esta, esta é a **1.3.0** (`versionCode` 8); se a parte 3 já tiver saído como 1.3.0, esta é a **1.4.0** (`versionCode` 9). O orquestrador confirma antes do passo 1.

**Files:**

- Modify: `app.json` (`version`, `android.versionCode`), `package.json` (`version`), `README.md`

- [ ] **Step 1: Subir a versão e rodar todas as verificações** — `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`, e `git diff --stat v1.2.0 -- drizzle src/db/schema.ts`. Expected: PASS, e o `diff` só com a pasta `drizzle/<timestamp>_places/`, `drizzle/migrations.js` e `src/db/schema.ts` (mais nada de banco: a parte 3 não mexe nele).

- [ ] **Step 2: Provar a atualização no emulador (o passo que mais importa)** — o emulador (`bash scripts/emulator.sh`, AVD `fit-track-s23`) com a 1.2.0 e os dados de teste (sem ela, a versão anterior que houver, compilada da etiqueta numa cópia de trabalho fora do repositório em x86_64 e instalada com `adb install -r`), com pelo menos dois treinos encerrados de um mesmo exercício, um não concluído e um lançado para um dia passado. Antes de instalar: capturas do Hoje, do dia de um treino no calendário, do histórico das Análises, da análise de um treino e da evolução de um exercício; `bash .superpowers/tools/dbsnap.sh antes-<versão>`. `FITTRACK_ARCHS=x86_64 bash scripts/build-apk.sh` e copiar `dist/fit-track-<versão>.apk` para `.superpowers/tools/out/fit-track-<versão>-x86_64.apk` (o passo 4 grava o arm64 no mesmo nome); `adb -s emulator-5554 install -r` dessa cópia, que tem de dizer `Success` (falhou por assinatura ou versão: parar, nunca desinstalar); abrir o app; `bash .superpowers/tools/dbsnap.sh depois-<versão>` e `diff` dos dois arquivos. Expected: as únicas linhas diferentes são `count __drizzle_migrations` (uma a mais) e as das duas tabelas novas (`count places` e `count machine_settings`, 0) se o `dbsnap.sh` listar toda tabela; `bash .superpowers/tools/adbx.sh logs` sem queda nem erro de JS. Depois, com o mesmo acesso de root e o mesmo caminho do banco que o `dbsnap.sh` usa (`/data/data/io.github.pleaobraga.fittrack/files/SQLite/`), `select count(*) from workouts where place_id is not null;` e `select count(*) from machine_settings;`. Expected: `0` e `0`: todo treino antigo é "sem local". As mesmas capturas de antes, com os mesmos números e nenhuma linha de local nas listas. Abrir um treino encerrado: o fato "Local" diz "sem local". Repetir a prova partindo da 0.4.0 (`.superpowers/tools/fit-track-0.4.0-x86_64.apk`, num emulador limpo com dados de teste), que é o que um celular ainda na 0.4.0 vai fazer: as duas migrações (tipo de carga e locais) seguidas.

- [ ] **Step 3: Percorrer à mão no emulador** — a lista da seção seguinte, com capturas, numa tela de 360 dp e na do S23.

- [ ] **Step 4: Compilar e instalar** — `bash scripts/build-apk.sh` (arm64, mesma assinatura) e, com o usuário presente, `bash scripts/install-apk.sh <ip:porta>` em cada celular, por cima do que estiver lá. O S23 só respondeu na rede Wi-Fi de 2,4 GHz; no Redmi, "Instalar via USB" ligado e o aviso aceito na tela. Nunca desinstalar.

- [ ] **Step 5: Conferência no aparelho, com o usuário** — a mesma lista, com os dados reais dele: o histórico, a análise e a evolução com os mesmos números de antes, e todo treino antigo "sem local"; ele cria a academia dele na "Conferir o treino", faz o primeiro treino ali (a linha "última vez sem local …" com os números dos treinos antigos), anota os ajustes de um aparelho e vê o ponto amarelo; num treino seguinte noutra academia, os ajustes aparecem "Do padrão".

- [ ] **Step 6: Documentar e publicar** — README: "Released as `v<versão>`", e na linha "After 1.0.0…" a parte 4 (o local do treino, a carga e os ajustes do aparelho por local, a evolução por local), "released as `v<versão>`". `git merge --no-ff` do ramo na `main`, etiqueta `v<versão>` e envio ao GitHub (autorizado pelo usuário ao fim de cada entrega), conferindo antes o e-mail noreply dos commits e que nada de `.superpowers/`, `android/`, `dist/` ou chave vai junto.

- [ ] **Step 7: Lembrar o usuário do que vem** — sem esperar ele pedir: a parte 5 (a tela "Locais", a ficha num local, os ajustes do padrão na ficha e no cadastro do exercício, renomear e apagar um local, a oferta de salvar a ficha para o local), as perguntas em aberto deste plano e, da lista dele para depois da 1.0.0, os dados de teste do emulador, o estudo do Garmin e a rodada de cores.

---

## Para a tarefa 16: o que conferir à mão

No emulador (passo 3) e depois no aparelho (passo 5), cada linha OK / PROBLEMA / NÃO DEU PARA CONFERIR, com o nome da captura:

- Atualização: o Hoje, o calendário, o histórico, a análise de um treino e a evolução mostram os mesmos números de antes e nenhum local; o treino encerrado diz "Local: sem local"; a "última vez" do primeiro treino sem local é a mesma de antes da atualização.
- "Conferir o treino": o campo "Local" com o alfinete entre a linha da ficha e a lista (comparar com a tela 39, quadro 1); a folha "Local do treino" com "último treino: 30/11", "Sem local" e "+ Novo local" (quadro 2); "Novo local" pede só o nome, "Salvar" apagado em branco, um nome repetido avisa na folha (tela 40, quadro 8), e o teclado não cobre o campo; o local novo vem escolhido; o treino seguinte abre com ele marcado; trocar o local não mexe na lista; no lançamento de um dia passado, o mesmo campo.
- Tela de registrar série num local com treino anterior ali: "última vez aqui 60 kg × 10" com a seta (quadro 3); no primeiro treino num local: "em Smart Fit Centro 60 kg × 10" sem seta e o número já preenchido de lá (quadro 7), e "Comparar com a última vez" fora do menu; num treino sem local: "última vez".
- Menu: "Ajustes do aparelho" primeiro, com a linha "nenhum ajuste anotado" / "3 ajustes neste local" / "2 ajustes do padrão", e o nome do local sob o nome do exercício (quadro 4); a folha abre direto nos campos sem ajustes (quadro 8), com o teclado sem cobrir os campos; salvar volta ao modo de ver (quadro 5) e o ponto amarelo aparece no botão (quadro 3); "Editar" mostra os campos, o X e "Adicionar ajuste", com "Cancelar" e "Salvar" lado a lado e o espaço maior acima deles (quadro 6); noutro local, "Do padrão." com a frase (tela 40, quadro 10) e o ponto; salvar ali tira o aviso e o padrão continua o mesmo no primeiro local (quadro 11); num treino sem local, a folha mostra o padrão sem aviso; num treino encerrado aberto pelo calendário, o item está no menu.
- Listas: o alfinete e o nome no cartão do Hoje (em andamento e feito hoje), no dia do calendário, no histórico, nos não concluídos e na análise do treino; nada num treino sem local; um nome longo corta com reticências numa tela de 360 dp.
- Trocar o local: o fato "Local" com o lápis no treino encerrado e no resumo do treino em andamento; trocar no resumo muda a "última vez aqui" da série seguinte; trocar no encerrado leva o treino para a outra lista da evolução.
- Evolução de um exercício feito em dois locais: a fileira sob o período, o local mais recente escolhido e "Todos" por último (quadro 9); os dois gráficos, os números e a lista mudam com a escolha; a lista com "Ficha A · Smart Fit Centro"; o CSV com a coluna `local` e só os treinos do local; um exercício feito num só local não tem fileira.
- O volume da semana (parte 3), a análise do treino e o simulador com os mesmos números, de todos os locais.

---

## Perguntas em aberto para o usuário

Cada linha: o que este plano decidiu, e o que mudaria se a resposta fosse outra.

- **Os primeiros ajustes num local:** viram o padrão e ficam também daquele local, para o aviso "Do padrão" não aparecer logo depois de salvar ali. Efeito: se o padrão mudar depois (na ficha ou no cadastro, parte 5), esse primeiro local não acompanha. Se preferir que ele continue acompanhando o padrão, `settingsWrites` deixa de gravar o local nesse caso.
- **Tirar todos os ajustes num local:** o local volta a mostrar o padrão, com o aviso. Um local não pode ter "nenhum ajuste" se o padrão tiver algum. Se precisar disso (um aparelho sem regulagem naquela academia), a tabela ganha uma marca de "lista vazia" para o local.
- **O último local usado:** é o do treino mais recente que teve local; um treino feito "sem local" no meio não muda o que vem marcado na "Conferir o treino". Se o "Sem local" de um treino devesse vir marcado no seguinte, `lastUsedPlace` passa a olhar só o treino mais recente.
- **"sem local" nas listas:** só aparece no fato "Local" do treino encerrado e do resumo (onde se troca); nas listas, só o nome de um local que existe, porque todo o histórico de antes é sem local. Se quiser "sem local" escrito em cada linha, `PlaceLine` passa a receber `placeLabel(...)`.
- **A linha da última vez:** num treino com local, "última vez aqui"; sem local, "última vez"; a referência de outro lugar é "em Smart Fit Centro 60 kg × 10" (tela 39) e, quando ela foi sem local, "última vez sem local 60 kg × 10". Se quiser outros textos, muda `lastTimeLine`.
- **A última vez de outro lugar:** só entra no primeiro treino do exercício naquele local; havendo um treino ali, uma série que não foi feita ali vem da carga prevista, não do outro local. Se devesse entrar série a série, o `lastAnywhere === null` sai de `prefillSet`.
- **"Comparar com a última vez":** compara só com a última vez aqui; no primeiro treino num local o item some do menu, e a linha mostra a referência do outro local. Se quiser a comparação com a referência, `canToggleLast` e os itens da tabela passam a usá-la, com a data dela no alto da coluna.
- **Trocar o local durante o treino:** além do treino encerrado, o "Resumo do treino" tem o mesmo fato "Local", para acertar um local escolhido errado. Se preferir só no encerrado, sai o fato do resumo.
- **A fileira de locais da evolução:** feita com todos os treinos do exercício, não só os do período; um local sem treino no período mostra "Nenhum treino neste período". Se quiser a fileira só com os locais do período, `placeChoices` recebe as sessões do período.
- **O CSV:** a coluna `local`, logo depois de `variacao`, com o nome do local ou "sem local". Se outro nome ou lugar servir melhor à planilha, muda `CSV_HEADER`.
- **O que não olha o local:** a comparação de trabalho da análise do treino (com a vez anterior da mesma variação, em qualquer local) e o "Usar a última sessão" do simulador (a última em qualquer local), como o volume da semana. Se algum devesse olhar o local, a consulta dele ganha o filtro.
- **Nomes repetidos de ajustes:** dois ajustes com o mesmo nome são guardados como escritos. Se devesse avisar, `cleanSettings` passa a recusar.
- **O nome de um ajuste já guardado:** não se edita (como no desenho, só o valor é campo); para mudar o nome, tira-se e acrescenta-se outro. Se quiser editar, `draftsFor` deixa `fixedName` falso.
- **Tamanhos:** nome do local até 40 letras, nome do ajuste até 30, valor até 20. Se forem curtos, mudam as constantes.

## Contradições e lacunas encontradas nos desenhos

- Tela 40, quadro 9 ("O primeiro treino no local novo"): a linha diz "última vez 62,5 kg × 10 =", com o sinal de igual, e a legenda diz que a carga vem "pelo padrão". A tela 39, quadro 7, e o texto do desenho ("Quando vem de outro local, a linha mostra essa referência, com o nome dele, sem seta") dizem "em Smart Fit Centro 60 kg × 10", sem seta. Vale o texto: "em …", sem seta. A legenda da tela 40 chama de "padrão" a última vez em qualquer lugar, que é o segundo passo da ordem do texto.
- Tela 39, quadro 8: a folha sem ajustes tem uma terceira linha, "Nome do ajuste", e a legenda fala dela; o texto do desenho cita só "Altura do banco" e "Encosto". O texto não a exclui: o plano a põe, como a tela.
- Desenho, seção 2: o ponto amarelo aparece "quando o aparelho tem ajustes anotados para o local do treino"; a tela 40, quadro 9, mostra o ponto num local novo com os ajustes do padrão, e a tela 39, quadro 7, um local novo sem o ponto. O plano põe o ponto sempre que a folha tem algo para mostrar (a lista do local ou o padrão), o que concilia as duas telas (no quadro 7 o aparelho não tinha padrão).
- Desenho, seção 6: "Depois disso, o que se muda num treino vale só para o local daquele treino" e, mais adiante, "Num treino 'sem local', 'Ajustes do aparelho' mostra e muda o próprio padrão". Um treino sem local muda o padrão mesmo depois de ele existir. O plano segue a regra mais específica (sem local muda o padrão).
- Desenho, seção 6: "Os primeiros ajustes … viram o padrão" e "O que for salvo ali passa a ser daquele local, e o aviso some" não dizem se os primeiros ajustes, anotados num local, ficam também daquele local. Decidido acima (ficam).
- Desenho, seção 5: "Trocar o local na 'Conferir o treino' troca na hora a lista mostrada para a ficha daquele local". Sem ficha de local nesta parte, trocar o local não muda a lista; a troca chega com a parte 5, no `selectPlace`.
- Desenho, seção 5: "O número de partida vem … da carga prevista na ficha própria daquele local, se ele tiver uma". A ficha de local é da parte 5; o lugar desse passo fica marcado em `prefillSet`.
- Desenho, seção 5: "Apagar um local … depois de uma confirmação" pede uma tela, que é da parte 5; esta parte só deixa `deletePlace` no repositório, sem confirmação.
- Desenho, seção 5: "O local aparece junto do treino onde ele é listado" não diz o que mostrar num treino sem local, nem se "análises" inclui a análise de um treino e a lista da evolução. Decidido acima (só um local que existe; as duas incluídas).
- Desenho, seção 2: "O item [Comparar] some do menu quando não há treino anterior com que comparar" e a parte 1 tirou o botão de menu quando o menu ficava vazio (treino encerrado sem vez anterior). Com "Ajustes do aparelho" sempre no menu, o botão aparece sempre (com o teclado fechado), e o teste da parte 1 que provava o botão ausente muda.
- Tela 39, quadro 4: "Ajustes do aparelho" tem uma seta "›" à direita. As linhas da `OptionSheet` não têm seta; o plano não a põe (a linha de baixo, "3 ajustes neste local", já diz que ali há mais).
- Desenho, "O que muda no banco": pede guardar "os locais (nome)" e "os ajustes do aparelho: exercício, local (vazio para o padrão), ordem, nome e valor", e deixa a forma ao plano. Decidido na tarefa 1: `places` com nome único (sem diferença de maiúsculas e acentos), `machine_settings` com uma linha por ajuste, e o local do treino só pelo id, com o nome lido por junção, para a troca de nome da parte 5 chegar a todo treino.
- Tela 39, quadro 2: a folha não mostra um local recém-criado, nunca treinado; o plano o lista depois dos treinados, sem a linha "último treino".
