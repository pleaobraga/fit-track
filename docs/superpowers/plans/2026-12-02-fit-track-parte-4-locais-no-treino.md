# fit-track, parte 4 dos ajustes depois da 1.0.0 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Uma migração, a segunda depois da 0.4.0, logo depois da do tipo de carga (parte 2).** Duas tabelas novas e uma coluna acrescentada: `places` (o nome do local), `machine_settings` (uma linha por lista de ajustes de um aparelho: o exercício, o local ou nada para o padrão, e a lista em ordem, com nome e valor de cada ajuste, num texto JSON; uma lista vazia num local é o local deixado vazio de propósito) e `workouts.place_id`, nula em todo treino que já existe. Os treinos antigos ficam "sem local", nenhuma linha antiga muda, e nada é recalculado.

**Revisado depois das respostas do usuário (02/12/2026).** Cinco respostas mudaram o plano: tirar todos os ajustes num local deixa o local vazio, sem voltar ao padrão (tarefas 1, 2, 4, 13 e 14); o local marcado na "Conferir o treino" é o do treino mais recente, mesmo sem local (tarefas 3 e 8); a linha do cartão é sempre "última vez" (tarefas 6 e 12); a fileira de locais da evolução tem só os locais do período (tarefa 11); a análise do treino compara com a vez anterior no mesmo local (tarefas 5 e 9). Ver "Respondido pelo usuário em 02/12/2026", no fim.

**Goal:** Construir a parte 4 dos ajustes pedidos depois da 1.0.0 (seção 5 do desenho, "O local do treino", com "A carga por local" e "A evolução por local"; seção 6, "Os ajustes do aparelho", com "O padrão" dentro do treino; e o que "O que muda no banco" diz dos locais, do local do treino e dos ajustes) e liberá-la numa versão nova nos dois celulares.

**Architecture:** As mesmas três camadas. As regras ficam em funções puras com tabela de teste: `placeLabel` e `placeNameError` (`src/domain/places.ts`); `shownSettings`, `settingsWrites`, `draftsFor` e `settingsSummary` (`src/domain/machineSettings.ts`) decidem que ajustes um treino mostra, o que salvar grava e o que o menu diz; `placeChoices` e `sessionsAt` (`src/domain/analysis/placeFilter.ts`) fazem a fileira de locais da evolução; `prefillSet` ganha a "última vez em outro lugar" (`lastElsewhere`) e `lastTimeLine` ganha de onde a última vez veio (`LastTimeLead`: daqui, com setas, ou de outro lugar, sem setas; o texto é sempre "última vez"). Os repositórios novos são `places.ts` (listar, criar, renomear, apagar, o local do treino mais recente, trocar o local de um treino) e `machineSettings.ts` (ler e salvar os ajustes); o treino guarda só o id do local e o nome é sempre lido por junção, para a troca de nome da parte 5 chegar a toda lista. `getLastTimes` passa a procurar a última vez no mesmo local, e no outro só quando ali não há nenhuma; a vez anterior da análise do treino também passa a ser a do mesmo local. As peças novas de tela ficam em `src/features/places/` (`PlacePicker`, `NewPlaceSheet`, `WorkoutPlaceField`, `MachineSettingsSheet`, `PlaceLine`, `usePlaces`, `useMachineSettings`), para a parte 5 abrir as mesmas folhas de fora do treino.

**Tech Stack:** O da 1.0.0: Expo SDK 58, React Native 0.88, Expo Router, TypeScript estrito (`noUncheckedIndexedAccess`), pnpm, expo-sqlite, Drizzle ORM `1.0.0-rc.6` e drizzle-kit `1.0.0-rc.6`, Jest com better-sqlite3 e `@testing-library/react-native` 14, ícones `lucide-react-native` 1.84 (o `MapPin` e o `SlidersHorizontal` já estão no pacote). Nenhuma dependência nova.

**Spec:** [docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md](../specs/2026-12-02-ajustes-depois-da-1.0-design.md), seções 5 e 6 e "O que muda no banco" ("decidido" foi dito pelo usuário; "proposta" é construída como está escrita). Telas: `telas/39-local-do-treino` (quadro 1, o campo "Local" na "Conferir o treino"; 2, a folha "Local do treino"; 3, o botão de menu com o ponto; 4, o menu aberto; 5, a folha "Ajustes do aparelho" para ver; 6, a mesma em edição; 7, a primeira vez num local novo; 8, sem ajustes, direto nos campos; 9, a evolução com a fileira de locais, opção A, a escolhida; o quadro 10, opção B, não é construído) e `telas/40-locais`, fileira "Um local novo começa pelo padrão", quadros 8 a 11 (o "Novo local" na "Conferir o treino", o primeiro treino no local novo, os ajustes "Do padrão" e depois de mudar no treino). O quadro 12 e as outras fileiras da tela 40 são da parte 5. Onde uma tela discorda do texto, vale o texto. As respostas do usuário às perguntas deste plano (seção "Respondido pelo usuário em 02/12/2026", no fim) já estão nas seções 5 e 6 do desenho e valem sobre o que o plano propunha antes delas; em particular, a linha da última vez é sempre "última vez": os textos "última vez aqui" (quadro 3) e "em Smart Fit Centro" (quadro 7) da tela 39 não são construídos.

As outras seções do desenho são de outras partes. Consequências para esta, decididas pelo orquestrador:

- **A parte 5 não é desta parte, mas não pode ser bloqueada por ela.** Ficam para a parte 5: a tela "Locais" da aba Fichas, o local aberto com as suas fichas, a ficha vista num local, mudar a ficha num local e as séries previstas dela, os ajustes do padrão na tela do exercício da ficha normal e no cadastro do exercício ("Ajustes do aparelho, por local"), renomear e apagar um local por uma tela, e a oferta de salvar a ficha para o local no fim do treino.
- **O número de partida num local sem treino ali.** Esta parte constrói "a última vez em qualquer lugar, e só então a carga prevista da ficha". O primeiro passo da ordem do desenho ("a carga prevista na ficha própria daquele local") chega com a parte 5, que não tem ficha de local ainda: o lugar dele em `prefillSet` fica marcado por um comentário, entre a última vez no mesmo local e a última vez em outro lugar (tarefa 6).
- **Renomear e apagar um local não têm tela nesta parte.** O repositório já ganha `renamePlace` e `deletePlace` com os testes (tarefa 3), para as regras ficarem decididas aqui; a parte 5 só chama.
- **Trocar o local na "Conferir o treino" não troca a lista nesta parte.** `selectPlace` de `useReviewDraft` só muda o local; a parte 5 põe ali a troca para a ficha do local (tarefa 8).
- **O volume da semana (parte 3, já na 1.1.0) soma todo treino, de qualquer local**: nada muda nele, e nenhuma tarefa desta parte mexe na consulta dele (`listWorkSetsBetween` de `analysisQueries.ts`), em `previousWeekRange` (`src/domain/analysis/week.ts`) nem em `src/features/analysis/WeekSection.tsx` ou `useWeekVolume.ts` (conferido no `entrega-5` depois da comparação "em 7 dias": a tarefa 5 mexe em `analysisQueries.ts` só em `listExerciseSessions`, `previousWorkoutId` e `getWorkoutAnalysis`).

## Global Constraints

- Plataforma: só Android (Samsung Galaxy S23 e Redmi Note 15 Pro 5G). Tudo local: nenhuma chamada de rede.
- **Os celulares têm dados reais e esta parte muda o banco.** Nenhuma migração existente (`drizzle/20261130185123_great_puff_adder`, `20261201015513_workouts`, `20261201105230_planning`, `20261201141032_variation_names`, `20261201151152_timed_sets` e a `drizzle/20261202195218_load_type` (da parte 2, tarefa 1)) é editada ou renomeada. A tarefa 1 gera UMA migração nova com `pnpm exec drizzle-kit generate --name places`, e o SQL gerado só pode ter `CREATE TABLE`, `CREATE INDEX`/`CREATE UNIQUE INDEX` e um `ALTER TABLE ... ADD`, nenhuma recriação de tabela (conferido com o drizzle-kit `1.0.0-rc.6` numa cópia fora do repositório em 02/12/2026: ele gera ``ALTER TABLE `workouts` ADD `place_id` text REFERENCES places(id);``). O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando. Os testes de atualização semeiam o banco antigo só com SQL cru (`src/db/testing/legacySeed.ts`): o Drizzle escreve todas as colunas do `schema.ts` em cada INSERT, então `seedDatabase`, `saveTestRoutine` e os repositórios só rodam depois da migração completa. Todo treino que já existe fica com `place_id` nulo ("sem local"); nenhuma outra coluna de nenhuma linha antiga muda. Depois da tarefa 1, nenhuma outra tarefa toca em `drizzle/` nem em `src/db/schema.ts`.
- Repositório público: nenhum dado pessoal, chave ou dado real de treino no git. `.superpowers/`, `android/` e `dist/` ficam fora. Nos testes, os locais têm nomes inventados ("Smart Fit Centro", "Bluefit Savassi", os do desenho).
- Interface em português do Brasil, com vírgula decimal; código inteiro em inglês (identificadores, comentários, nomes de testes, mensagens de commit).
- Tema escuro único; nenhuma cor escrita à mão fora de `src/theme/tokens.ts` (o ponto do botão de menu é `colors.accent`). Os nomes `Plate`, `PlateBar` e `MiniPlates` ficam, embora desenhem halteres deitados.
- Ícones só por `src/ui/Icon.tsx` (o alfinete do local, `map-pin`, e os controles do item "Ajustes do aparelho", `adjust`, entram na tarefa 7). Fontes Barlow e Barlow Condensed.
- Todo erro passa por `reportError`; nenhum `catch` vazio. Toasts: sucesso `toast.show`, aviso `toast.warn` (azul), erro por `reportError`. Toda gravação disparada por uma tela passa por `useAttempt(SCREEN)` de `src/errors/useAttempt.ts`. Leitura que falha passa por `reportError` com a tela e a ação.
- Títulos de treino só por `workoutTitle`, `workoutShortTitle` e `variationMention` (`src/domain/workouts/titles.ts`): **o local não entra no título**, aparece ao lado, e nenhuma dessas funções muda. O rótulo de uma variação só por `variationLabel` / `automaticVariationLabel` / `draftVariationLabels` (`src/domain/routines/recurrence.ts`).
- **Só série de trabalho conta**: a regra de exercício feito existe numa só função, `isExerciseDone` (`src/domain/workouts/progress.ts`), e não muda.
- **O local tem um lugar só.** Um treino guarda só `place_id`; o nome do local é sempre lido por junção (`placeNames`, tarefa 3), nunca copiado para o treino. "sem local" numa frase ou num fato só por `placeLabel`; a escolha "Sem local" só por `NO_PLACE_LABEL`; a chave de "Sem local" numa escolha por texto só por `NO_PLACE_KEY` (`src/domain/places.ts`). `WorkoutPlace` e `placedBefore` de `src/db/repositories/workoutQueries.ts` são o lugar **no tempo** de um treino (o dia e o começo), não o local: não se renomeiam e não se confundem.
- **O que olha o local e o que não olha** (decidido pelo usuário): olham a "última vez" do treino (o número preenchido, as setas e a comparação), a evolução de um exercício e a vez anterior com que a análise de um treino compara o trabalho (a mesma variação no mesmo local; sem local, a anterior sem local). Não olham: o trabalho de cada treino, o histórico, o simulador ("Usar a última sessão", a última em qualquer local) e o volume da semana.
- **A linha da última vez é sempre "última vez"** (decidido pelo usuário): nunca "última vez aqui", nunca o nome de outro local, nunca "sem local". Quando a referência vem de outro local, a linha não tem setas.
- **Os ajustes do aparelho têm um lugar só**: as regras de qual lista mostrar e do que gravar são `shownSettings` e `settingsWrites` (`src/domain/machineSettings.ts`); nenhuma tela ou repositório decide isso por conta própria. Um local tem três estados para um aparelho: nunca salvou nada (mostra o padrão, com "Do padrão" se o padrão tiver algo), tem a sua lista, ou foi deixado vazio de propósito (a lista dele é vazia: não mostra nada, nem o padrão).
- Campos novos nos tipos: obrigatórios onde o repositório preenche (`Workout.placeId`, `Workout.placeName`, `WorkoutListItem.placeName` e com ele `HistoryItem.placeName`, `WorkoutEntry.placeName`, `ExerciseSession.placeId`, `ExerciseSession.placeName`, `EvolutionPoint.placeName`, `WorkoutAnalysis.firstWhere`); opcionais onde uma tela ou um teste monta à mão (`StartWorkoutInput.placeId?`, o `placeId?` da consulta de `getLastTimes`, `PrefillInput.lastElsewhere?`, o terceiro parâmetro `lead?` de `lastTimeLine`, o quarto parâmetro `firstWhere?` de `compareWorkText`), com a ausência dita no comentário de cada um.
- Componentes novos não escrevem `JSX.Element` no tipo de volta (não há namespace `JSX` global): os do app deixam o tipo de fora; onde este plano escreve um tipo de volta, é `ReactElement`, importado como tipo de `'react'`.
- TypeScript estrito, sem `any`. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit: o gancho `.husky/pre-commit` roda os quatro; nunca `--no-verify`.
- Escreva o teste primeiro e veja falhar antes de implementar.
- Outros agentes trabalham nesta mesma cópia: **commit só pelos caminhos da tarefa** (`git add <arquivo> <arquivo> ...`), nunca `git add -A`, `git add .` ou uma pasta inteira; nada de `git stash`, `git reset` ou troca de ramo.
- Telas em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha, sem testes; testes ao lado do arquivo testado; repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()`.
- Datas em testes por componentes locais (`new Date(2026, 10, 26, 18, 20)`), nunca por texto ISO em UTC. Um treino por dia: testes que fazem vários treinos usam dias diferentes.
- Os trechos de teste são esboços: cada teste listado precisa de asserções reais que correspondam ao nome (`await render(...)` / `await renderWithProviders(...)` / `await renderHook(...)` no `@testing-library/react-native` 14). Com `noUncheckedIndexedAccess`, `places[1]` é `PlaceListItem | undefined` e precisa de `?.` ou de uma checagem.
- Fixtures: `seededDb()`, `saveTestRoutine(db, overrides)` (por padrão "Ficha A", descanso 60 s, duas variações, A1 e A2), `exerciseDraft`, `exerciseId`, `warmupSet` (20 kg × 12), `workSet` (80 kg × 10) de `src/testing/routineFixtures.ts`; `startTestWorkout` e `launchTestPastWorkout` de `src/testing/workoutFixtures.ts`; `finishTestWorkout` de `src/testing/analysisFixtures.ts`; `evolutionDb`, `doExercise`, `repSets`, `timeSets` de `src/testing/evolutionFixtures.ts`; `bench`, `repsSet` de `src/domain/analysis/testing/benchSessions.ts`; `legacySeed` de `src/db/testing/legacySeed.ts` e `rowCounts`, `tableNames` de `src/db/testing/tables.ts`; `completeSet`, `getWorkout`, `startWorkout` de `src/db/repositories/workouts.ts`; `finishWorkout` de `src/db/repositories/workoutLifecycle.ts`; `createPastWorkout` de `src/db/repositories/pastWorkouts.ts`; `renderWithProviders` de `src/testing/renderWithProviders.tsx`; `expectWarning` de `src/testing/toastAssertions.ts`; `listErrors` de `src/errors/errorLog.ts`. Um treino ganha local num teste por `startTestWorkout(db, { …, placeId })` (tarefa 3) ou, depois de feito, por `setWorkoutPlace(db, workoutId, placeId)` (tarefa 3), que vale também para um treino encerrado: é assim que os testes põem local nos treinos de `doExercise` e `finishTestWorkout`, que não mudam.
- Nenhuma dependência nova.
- **Leia cada arquivo no HEAD antes de mudar** e não confie nos números de linha: `useLogSet.ts`, `LogSetScreen.tsx`, `SetCard.tsx`, `LogSetFoot.tsx`, `OptionSheet.tsx`, `prefill.ts`, `lastTimeLine.ts`, `evolution.ts`, `csv.ts`, `analysisQueries.ts` e `ExerciseEvolutionScreen.tsx` foram mudados pelas partes 1, 2 e 3; `LogSetFoot.tsx`, `SetCard.tsx` e `src/ui/Segmented.tsx`, também pela 1.2.1.
- **O que a 1.2.1 mudou na tela de registrar série e no cartão da série** (nenhuma tarefa escreve os números de antes): o botão do pé (`LogSetFoot.tsx`) tem 56 de altura, o texto em 18 pt e o ícone em 20 pt; o controle do tipo da série no cartão (`SetCard.tsx`) usa a prop nova `low` do `Segmented` (34 de altura, 44 de toque pela folga). O título do exercício pode ter mudado de tamanho na 1.2.1: não fixe o tamanho dele em teste novo.
- **Uma folha aberta sobre o pé da tela de registrar série entra no `overFoot`** de `LogSetScreen` (hoje `menuOpen || measureOpen || loadTypeOpen || skipAsked || endAsked`), que vai para o `covered` do `LogSetFoot`: o botão de baixo da folha fica onde está o pé, e o segundo toque de um toque duplo nele não pode cair em "Concluir série". Cada folha nova ganha o seu teste em `describe('after a sheet or a question over the foot closes')` de `LogSetScreen.test.tsx`.
- **Nenhuma área que rola mostra a barra de rolagem** (decidido pelo usuário em 02/12/2026, tarefa 0): todo `ScrollView`, `FlatList`, `SectionList` ou `ReorderableList` que esta parte acrescenta (a lista da `MachineSettingsSheet`, a `ChipStrip` das fileiras de chips, a lista da `OptionSheet` e qualquer outro) leva `showsVerticalScrollIndicator={false}`, ou `showsHorizontalScrollIndicator={false}` se for `horizontal`, escrito na própria tag (nunca por um objeto espalhado); o teste `src/ui/scrollIndicators.test.ts` falha sem isso.
- **Esta parte parte da `main` com a 1.2.1** (as partes 1 e 3 na 1.1.0, a parte 2 na 1.2.0; a 1.2.1 mudou só o pé e o cartão da tela de registrar série, sem mexer no banco, e pode ganhar mais uma mudança pequena com o mesmo número). Leia `LogSetFoot.tsx`, `SetCard.tsx` e `Segmented.tsx` no HEAD. Onde uma linha deste plano diz "(da parte N, tarefa M)", o nome vem do plano daquela parte (`2026-12-02-fit-track-parte-1-tela-de-execucao.md`, `2026-12-02-fit-track-parte-2-tipo-de-carga.md`, este último revisado depois das respostas do usuário); confira no código antes de usar.

## Review Focus

1. **A atualização por cima dos dados reais.** Um banco da 0.4.0 / 1.0.0 / 1.1.0 / 1.2.0 / 1.2.1 abre com todo treino "sem local", as mesmas contagens em toda tabela antiga, as duas tabelas novas vazias, nenhum ajuste, e o histórico, a análise de cada treino e a evolução com os mesmos números de antes; a "última vez" do primeiro treino depois da atualização, sem local, é a mesma de antes, e a do primeiro treino num local parte dos treinos antigos, com a linha "última vez …" sem seta; a análise de um treino antigo compara com o mesmo treino anterior de antes (todos sem local). Testes na tarefa 1 (`placesSchema.test.ts`), na tarefa 5 (a vez anterior entre treinos sem local) e na tarefa 6 (`getLastTimes` sobre treinos sem local); prova no emulador na tarefa 16.
2. **Um local que vira outro sem querer.** Um treino sem local nunca toma a última vez de um local, nem o contrário; o primeiro treino num local parte da última vez em outro lugar, sem seta, mas, havendo um treino ali, mesmo sem aquela série, a última vez de outro lugar não entra; a análise de um treino compara com a vez anterior no mesmo local; trocar o local de um treino (em andamento ou encerrado) muda na hora a última vez dele e a dos treinos seguintes, e a comparação da análise. Testes nas tarefas 5, 6, 10 e 12.
3. **Nomes de local em branco ou repetidos.** "  " não salva; "smart fit  centro " é o mesmo que "Smart Fit Centro" e é recusado na folha, com a frase na tela (a folha é um `Modal`, e um toast poderia ficar atrás dela), e no repositório; renomear um local para o próprio nome com outra caixa passa. Testes nas tarefas 2, 3 e 7.
4. **Os ajustes que somem ou que vazam.** Um valor ou um nome em branco não é guardado; os primeiros ajustes de um exercício num local viram o padrão e ficam também daquele local; depois disso, salvar num local não mexe no padrão nem nos outros locais, e salvar num treino sem local muda o padrão sem mexer nos locais que já têm os seus; tirar todos os ajustes num local deixa o local vazio para aquele aparelho, mesmo com padrão (sem aviso, sem ponto, a folha vazia com "Editar"), enquanto um local que nunca salvou nada mostra o padrão com o aviso; salvar nada num local que não mostrava nada não grava nada; apagar um local leva só os ajustes dele. Testes nas tarefas 2, 3, 4, 13 e 14.
5. **A fileira de locais da evolução e o que segue a escolha.** Com dois locais no período (ou um local e treinos sem local), a fileira aparece com "Todos" por último e abre no local do treino mais recente do período; com um só, não aparece; trocar o período tira da fileira os locais sem treino nele, e um local escolhido que sai dela volta ao primeiro da fileira (o do treino mais recente do período), sem voltar sozinho depois; os dois gráficos, os números, as setas, os avisos de posição, a lista e o CSV (do período ou de tudo) mostram só os treinos do local escolhido; o local de um treino trocado depois aparece na lista certa. Testes nas tarefas 5 e 11.

---

## File Structure

```text
src/ui/scrollIndicators.test.ts              nenhuma área que rola mostra a barra de rolagem (tarefa 0, novo)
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
src/db/repositories/analysisQueries.ts       listExerciseSessions com o local; a vez anterior da análise no mesmo local, firstWhere (tarefa 5)
src/domain/analysis/work.ts                  compareWorkText: "primeira vez neste local" / "primeira vez sem local" (tarefa 5)
src/domain/analysis/evolution.ts             ExerciseSession.placeId/placeName, EvolutionPoint.placeName (tarefa 5)
src/domain/analysis/testing/benchSessions.ts as sessões de teste sem local (tarefa 5)
src/domain/workouts/prefill.ts               PrefillInput.lastElsewhere (tarefa 6)
src/domain/workouts/lastTimeLine.ts          LastTimeLead: daqui, com setas; de outro lugar, sem setas; o texto é sempre "última vez" (tarefa 6)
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
src/features/analysis/WorkoutAnalysisScreen.tsx    o local na análise do treino; a comparação no mesmo local (tarefa 9)
src/features/places/WorkoutPlaceField.tsx    o fato "Local" que troca o local de um treino (tarefa 10, novo)
src/features/workout/WorkoutDetailScreen.tsx o local do treino encerrado, trocável (tarefa 10)
src/features/workout/WorkoutSummaryScreen.tsx o local do treino em andamento, trocável (tarefa 10)
src/domain/analysis/placeFilter.ts           ALL_PLACES_KEY, placeChoices, newestPlaceKey, sessionsAt (tarefa 11, novo, puro)
src/domain/analysis/csv.ts                   a coluna local (tarefa 11)
src/features/analysis/useEvolution.ts        places, place, setPlace; as sessões do local (tarefa 11)
src/ui/ChipStrip.tsx                         a fileira de chips que rola de lado, das duas fileiras (tarefa 11, novo)
src/features/exercises/GroupFilterStrip.tsx  desenha por ChipStrip, sem mudar para quem usa (tarefa 11)
src/features/analysis/PlaceFilterStrip.tsx   a fileira de locais, por ChipStrip (tarefa 11, novo)
src/features/analysis/ExerciseEvolutionScreen.tsx  a fileira sob o período (tarefa 11)
src/features/analysis/ChartsView.tsx         o local ao lado do título na lista (tarefa 11)
src/features/workout/useLogSet.ts            a última vez no mesmo local, a de outro lugar como ponto de partida sem setas (tarefa 12)
src/features/places/useMachineSettings.ts    lê e salva os ajustes de um exercício num local (tarefa 13, novo)
src/features/places/MachineSettingsSheet.tsx "Ajustes do aparelho": ver, editar, "Do padrão" (tarefa 13, novo)
src/features/workout/exerciseMenu.ts         + 'settings', primeiro (tarefa 14)
src/features/workout/LogSetScreen.tsx        o item, a folha (no overFoot), o ponto amarelo e o local sob o nome no menu (tarefa 14)
docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md  o que o plano decidiu (tarefa 15)
```

Ordem e grupos. Nunca mais de três frentes ao mesmo tempo; cada frente roda as suas tarefas em sequência, na ordem dada, cada tarefa partindo do commit da anterior, numa cópia de trabalho própria (fora da pasta do repositório, como em 02/12/2026). Frentes da mesma rodada não tocam os mesmos arquivos.

O que cada tarefa precisa das anteriores: 0, 1 e 2, nada; 3, da 1 e da 2; 4, da 1 à 3; 5, da 1 e da 3; 6, da 1, da 3 e da 5 (e mexe nos mesmos arquivos que a 5); 7, da 2 e da 3; 8, da 2, da 3 e da 7; 9, da 3, da 5 e da 7; 10, da 2, da 3 e da 7; 11, da 2, da 3 e da 5 (e mexe em `csv.test.ts` depois da 5); 12, da 3 e da 6; 13, da 2, da 3 e da 4; 14, da 2, da 4, da 7 e da 13; 15 e 16, de todas.

1. **Tronco, uma cópia, em sequência: tarefas 0, 1, 2 e 3.** Juntadas no ramo antes de tudo. A tarefa 0 vai primeiro e sozinha: ela mexe em `ReviewWorkoutScreen.tsx` (tarefa 8), `IncompleteWorkoutsScreen.tsx` (tarefa 9) e `ExerciseEvolutionScreen.tsx` (tarefa 11), e o teste dela passa a vigiar toda área que rola criada depois.
2. **Três frentes, partindo do tronco:**
   - **Frente A, as leituras: tarefas 5, 6, 12 e 11**, nessa ordem. Arquivos: `workoutQueries.ts`, `planning.ts`, `analysisQueries.ts`, `work.ts`, `evolution.ts`, `benchSessions.ts`, `csv.ts`, `prefill.ts`, `lastTimeLine.ts`, `useLogSet.ts`, `placeFilter.ts`, `useEvolution.ts`, `src/ui/ChipStrip.tsx`, `GroupFilterStrip.tsx`, `PlaceFilterStrip.tsx`, `ExerciseEvolutionScreen.tsx`, `ChartsView.tsx` e os testes deles, mais `comparison.test.ts`, `WeekView.test.tsx`, `MonthView.test.tsx` e `IncompleteBanner.test.tsx`.
   - **Frente B, a folha do local e onde ele se escolhe: tarefas 7, 8 e 10**, nessa ordem. Arquivos: `Icon.tsx`, `OptionSheet.tsx`, `usePlaces.ts`, `NewPlaceSheet.tsx`, `PlacePicker.tsx`, `WorkoutPlaceField.tsx`, `useReviewDraft.ts`, `ReviewWorkoutScreen.tsx`, `WorkoutDetailScreen.tsx`, `WorkoutSummaryScreen.tsx` e os testes deles.
   - **Frente C, os ajustes do aparelho: tarefas 4 e 13**, nessa ordem. Arquivos: `src/db/repositories/machineSettings.ts`, `useMachineSettings.ts`, `MachineSettingsSheet.tsx` e os testes deles.
   - Nenhum arquivo é de duas frentes (B e C criam arquivos em `src/features/places/`, com nomes diferentes). Juntar no ramo nesta ordem: A, B, C.
3. **Duas frentes, partindo do ramo com A, B e C: a tarefa 9** (`PlaceLine`, as cinco telas de lista e `WorkoutAnalysisScreen`) **e a tarefa 14** (`exerciseMenu.ts`, `LogSetScreen.tsx` e os testes deles). Nenhum arquivo em comum. Juntar a 9, depois a 14.
4. **Tarefa 15** (o desenho registra o que o plano decidiu) no ramo; **tarefa 16** (a versão nos celulares) por último, feita pelo orquestrador.

---

### Task 0: Nenhuma tela mostra a barra de rolagem

Pedido do usuário em 02/12/2026 (noite): "não mostrar barra de rolagem ao rolar a tela, a tela ser possível rolar mas a barra de rolagem não precisa aparecer"; ele decidiu que entra na 1.3.0. Vale para toda área que rola, vertical ou horizontal, nas telas de hoje e em toda tela nova (as desta parte e as da parte 5). Nada mais muda: as telas continuam rolando como hoje, com os mesmos estilos, o mesmo `keyboardShouldPersistTaps` e as mesmas referências (`ref`).

**Roda primeiro, sozinha, e é juntada no ramo antes de qualquer outra tarefa.** Ela muda uma linha de `ReviewWorkoutScreen.tsx` (que a tarefa 8 também muda), de `IncompleteWorkoutsScreen.tsx` (tarefa 9) e de `ExerciseEvolutionScreen.tsx` (tarefa 11); e o teste que ela cria passa a barrar, já durante as outras tarefas, a lista da `MachineSettingsSheet` (tarefa 13), a `ChipStrip` da fileira de locais (tarefa 11) e a lista da `OptionSheet` (tarefa 7) se nascerem mostrando a barra.

**O caminho escolhido: a propriedade escrita em cada área que rola, e um teste que lê o código-fonte e falha quando uma área que rola não a tem.** Um componente compartilhado foi considerado e deixado de lado: o app usa cinco formas de área que rola (o `ScrollView` do React Native, o `ScrollView` do `react-native-gesture-handler` dentro da lista que se arrasta, a `FlatList` com tipo genérico, a `SectionList` e a `ReorderableList`), várias com `ref` tipada (`ScrollViewInstance` em `PlateBar.tsx` e `SimulatorSection.tsx`, `FlatList<RoutineExerciseDraft>` em `RoutineEditorScreen.tsx` e `EditorExerciseList.tsx`); um invólucro para cada uma mudaria os imports de uns vinte arquivos e ainda precisaria de uma trava para quem importasse a original. A trava (o teste) é necessária de qualquer jeito, e com ela a propriedade na tag é a mudança menor. O invólucro de tela que já existe, `Screen` (`src/ui/Screen.tsx`), ganha a propriedade no seu `ScrollView`, e com isso as quatro telas que rolam por `<Screen scroll>` (`SettingsScreen.tsx:106`, `CalendarScreen.tsx:49`, `ExerciseForm.tsx:160`, `TodayScreen.tsx:117`) ficam cobertas sem mudar.

As áreas que rolam hoje em `src/` (nenhuma em `app/`, que só reexporta), conferidas no `entrega-7` (6f179cd, e de novo depois da 1.2.1, b66c981, que não mexeu em nenhuma):

| Arquivo:linha | Componente | Direção | Hoje |
| --- | --- | --- | --- |
| `src/ui/Screen.tsx:40` | `ScrollView` (de `<Screen scroll>`) | vertical | mostra a barra |
| `src/features/analysis/ExercisesSection.tsx:47` | `FlatList` | vertical | mostra a barra |
| `src/features/analysis/HistorySection.tsx:68` | `SectionList` | vertical | mostra a barra |
| `src/features/analysis/SimulatorSection.tsx:165` | `ScrollView` | vertical | mostra a barra |
| `src/features/exercises/ArchivedExercisesScreen.tsx:33` | `FlatList` | vertical | mostra a barra |
| `src/features/exercises/ExerciseListScreen.tsx:36` | `FlatList` | vertical | mostra a barra |
| `src/features/exercises/ExercisePickerScreen.tsx:108` | `FlatList` | vertical | mostra a barra |
| `src/features/routines/ArchivedRoutineScreen.tsx:123` | `ScrollView` | vertical | mostra a barra |
| `src/features/routines/ArchivedRoutinesScreen.tsx:36` | `FlatList` | vertical | mostra a barra |
| `src/features/routines/EditorExerciseList.tsx:30` | `ReorderableList` | vertical | mostra a barra |
| `src/features/routines/PlannedSetsScreen.tsx:100` | `ScrollView` | vertical | mostra a barra |
| `src/features/routines/RoutineHistoryScreen.tsx:87` | `ScrollView` | vertical | mostra a barra |
| `src/features/routines/RoutineListScreen.tsx:26` | `FlatList` | vertical | mostra a barra |
| `src/features/workout/IncompleteWorkoutsScreen.tsx:62` | `FlatList` | vertical | mostra a barra |
| `src/features/workout/ReviewWorkoutScreen.tsx:158` | `ReorderableList` | vertical | mostra a barra |
| `src/features/analysis/ExerciseEvolutionScreen.tsx:188` | `FlatList<NumberRow>` | vertical | esconde, mas por `{...listProps}` (linha 167), que o teste não lê |
| `src/features/analysis/ExerciseEvolutionScreen.tsx:200` | `FlatList<WorkoutRowData>` | vertical | idem |
| `src/features/analysis/WeekSection.tsx:123` | `ScrollView` | vertical | esconde |
| `src/features/analysis/WorkoutAnalysisScreen.tsx:58` | `ScrollView` | vertical | esconde |
| `src/features/exercises/GroupFilterStrip.tsx:17` | `ScrollView` | horizontal | esconde |
| `src/features/routines/VariationTabs.tsx:37` | `ScrollView` | horizontal | esconde |
| `src/features/workout/LogSetScreen.tsx:368` | `ScrollView` | vertical | esconde |
| `src/features/workout/PlateBar.tsx:441` | `ScrollView` | horizontal | esconde |
| `src/features/workout/ReviewWorkoutScreen.tsx:196` | `ScrollView` (do `react-native-gesture-handler`) | horizontal | esconde |
| `src/features/workout/WorkoutDetailScreen.tsx:166` | `ScrollView` | vertical | esconde |
| `src/features/workout/WorkoutSummaryScreen.tsx:230` | `ReorderableList` | vertical | esconde |
| `src/features/workout/WorkoutSummaryScreen.tsx:272` | `ScrollView` | vertical | esconde |

**Files:**

- Create: `src/ui/scrollIndicators.test.ts`
- Modify: `src/ui/Screen.tsx`, `src/features/analysis/ExercisesSection.tsx`, `src/features/analysis/HistorySection.tsx`, `src/features/analysis/SimulatorSection.tsx`, `src/features/analysis/ExerciseEvolutionScreen.tsx`, `src/features/exercises/ArchivedExercisesScreen.tsx`, `src/features/exercises/ExerciseListScreen.tsx`, `src/features/exercises/ExercisePickerScreen.tsx`, `src/features/routines/ArchivedRoutineScreen.tsx`, `src/features/routines/ArchivedRoutinesScreen.tsx`, `src/features/routines/EditorExerciseList.tsx`, `src/features/routines/PlannedSetsScreen.tsx`, `src/features/routines/RoutineHistoryScreen.tsx`, `src/features/routines/RoutineListScreen.tsx`, `src/features/workout/IncompleteWorkoutsScreen.tsx`, `src/features/workout/ReviewWorkoutScreen.tsx`
- Test: `src/ui/scrollIndicators.test.ts`

**Interfaces:**

- Consumes: nada.
- Produces: a regra, guardada pelo teste: toda área que rola em `src/` e `app/` tem, na própria tag, `showsVerticalScrollIndicator={false}` (ou `showsHorizontalScrollIndicator={false}` numa `horizontal`).

Regras:

- A propriedade vai escrita na própria tag, nunca por um objeto espalhado: o teste lê só a tag. Em `ExerciseEvolutionScreen.tsx`, `showsVerticalScrollIndicator: false` sai de `listProps` (linha 167) e é escrito nas duas `FlatList` (linhas 188 e 200).
- Uma área vertical leva `showsVerticalScrollIndicator={false}`; uma `horizontal`, `showsHorizontalScrollIndicator={false}` (a barra que ela teria). As que já escondem ficam como estão.
- A `ReorderableList` aceita as propriedades da `FlatList` (`WorkoutSummaryScreen.tsx:230` já passa `showsVerticalScrollIndicator={false}`).
- Nenhum outro valor de nenhuma tag muda.
- Uma área que rola nunca é importada com outro nome (`import { ScrollView as … }`): o teste recusa, porque não a veria. Uma biblioteca nova que rola entra com o nome dela em `SCROLLERS`, no mesmo commit.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// src/ui/scrollIndicators.test.ts
import fs from 'node:fs';
import path from 'node:path';

/** The root of the repository: the scan reads its `src/` and `app/`. */
const ROOT = path.resolve(__dirname, '../..');

/** Every component that scrolls, by the name it is written with in JSX (`Animated.` ones too). */
const SCROLLERS = [
  'ScrollView',
  'FlatList',
  'SectionList',
  'VirtualizedList',
  'ReorderableList',
  'FlashList',
  'KeyboardAwareScrollView',
];
/** `<FlatList`, `<FlatList<Row>`, `<Animated.ScrollView`; not `useRef<FlatList<Row>>`, which is a type. */
const OPENING = new RegExp(
  `(?<![\\w.$])<((?:Animated\\.)?(?:${SCROLLERS.join('|')}))\\b(?:<[^<>]*>)?`,
  'g',
);
const RENAMED = new RegExp(`\\b(?:${SCROLLERS.join('|')})\\s+as\\s+\\w+`);

function sourceFiles(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const SOURCES = ['src', 'app'].flatMap((folder) => sourceFiles(path.join(ROOT, folder)));

/**
 * The attributes of the opening tag that starts at `from`, as written, leaving out the values that
 * hold JSX (a list header with a scrolling row of its own), so theirs are not taken for the tag's.
 */
function ownAttributes(text: string, from: number): string {
  let depth = 0;
  let own = '';
  let group = '';
  for (const char of text.slice(from)) {
    if (depth === 0) {
      if (char === '>') return own;
      if (char === '{') {
        depth = 1;
        group = char;
      } else {
        own += char;
      }
    } else {
      group += char;
      if (char === '{') depth += 1;
      else if (char === '}') {
        depth -= 1;
        if (depth === 0 && !group.includes('<')) own += group;
      }
    }
  }
  return own;
}

/** Each scrolling area of the app, where it is, and whether its tag hides the bar of its axis. */
function scrollers(): { where: string; hidden: boolean }[] {
  return SOURCES.flatMap((file) => {
    const text = fs.readFileSync(file, 'utf8');
    return [...text.matchAll(OPENING)].map((match) => {
      const own = ownAttributes(text, match.index + match[0].length);
      const horizontal = /(^|\s)horizontal(\s|$|=\{true\})/.test(own);
      const prop = horizontal ? 'showsHorizontalScrollIndicator' : 'showsVerticalScrollIndicator';
      const line = text.slice(0, match.index).split('\n').length;
      return {
        where: `${path.relative(ROOT, file)}:${line}`,
        hidden: own.includes(`${prop}={false}`),
      };
    });
  });
}

describe('scroll bars', () => {
  it('finds the scrolling areas: plain, horizontal, typed lists and the screen wrapper', () => {
    const files = scrollers().map((item) => item.where.replace(/:\d+$/, ''));
    expect(files).toEqual(
      expect.arrayContaining([
        'src/ui/Screen.tsx',
        'src/features/workout/PlateBar.tsx',
        'src/features/analysis/ExerciseEvolutionScreen.tsx',
        'src/features/workout/ReviewWorkoutScreen.tsx',
      ]),
    );
  });

  it('hides the scroll bar of every scrolling area', () => {
    expect(
      scrollers()
        .filter((item) => !item.hidden)
        .map((item) => item.where),
    ).toEqual([]);
  });

  it('refuses a scrolling component imported under another name, which the scan would not see', () => {
    expect(SOURCES.filter((file) => RENAMED.test(fs.readFileSync(file, 'utf8')))).toEqual([]);
  });
});
```

O primeiro teste prova que a leitura acha os quatro jeitos que o app escreve (um `ScrollView` simples, um horizontal, uma `FlatList` com tipo e uma área dentro do cabeçalho de outra), para o segundo não passar por não achar nada.

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/ui/scrollIndicators.test.ts`. Expected: FAIL em 'hides the scroll bar of every scrolling area', com as 17 linhas da tabela que não dizem "esconde" (as 15 que mostram a barra e as duas de `ExerciseEvolutionScreen.tsx`, por `listProps`); os outros dois testes passam.

- [ ] **Step 3: Implementar** — `showsVerticalScrollIndicator={false}` em cada uma das 17 tags (em `ExerciseEvolutionScreen.tsx`, tirado de `listProps`); nada mais.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS, e nenhum outro teste mudou.

- [ ] **Step 5: Commit**

```bash
git add src/ui/scrollIndicators.test.ts src/ui/Screen.tsx src/features/analysis/ExercisesSection.tsx src/features/analysis/HistorySection.tsx src/features/analysis/SimulatorSection.tsx src/features/analysis/ExerciseEvolutionScreen.tsx src/features/exercises/ArchivedExercisesScreen.tsx src/features/exercises/ExerciseListScreen.tsx src/features/exercises/ExercisePickerScreen.tsx src/features/routines/ArchivedRoutineScreen.tsx src/features/routines/ArchivedRoutinesScreen.tsx src/features/routines/EditorExerciseList.tsx src/features/routines/PlannedSetsScreen.tsx src/features/routines/RoutineHistoryScreen.tsx src/features/routines/RoutineListScreen.tsx src/features/workout/IncompleteWorkoutsScreen.tsx src/features/workout/ReviewWorkoutScreen.tsx
git commit -m "feat: hide the scroll bar of every scrolling screen and list"
```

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
 * The whole list of adjustments of the machine of an exercise at a place, or the exercise's default
 * when `placeId` is null: one row per list. A place with no row never saved anything (it shows the
 * default); a place whose list is empty was left empty on purpose (it shows nothing).
 */
export const machineSettings = sqliteTable(
  'machine_settings',
  {
    ...entityColumns,
    exerciseId: text('exercise_id').notNull().references(() => exercises.id),
    /** Null: the default of the exercise, the base of every place that has no list of its own. */
    placeId: text('place_id').references(() => places.id),
    /** JSON array of { name, value }, in order: '[{"name":"Altura do banco","value":"4"}]'; '[]' at a place left empty. */
    settings: text('settings').notNull(),
  },
  (table) => [
    // One list per exercise and place. SQLite lets NULLs repeat, so the one default per exercise is
    // kept by the repository (it replaces the row in a transaction).
    uniqueIndex('machine_settings_exercise_id_place_id_unique').on(table.exerciseId, table.placeId),
    index('machine_settings_place_id_idx').on(table.placeId),
  ],
);
```

Regras:

- **A forma de "vazio de propósito" (resposta 2 do usuário).** Uma linha por lista, com a lista num texto JSON, como `routines.weekdays` e `routine_versions.snapshot` já fazem: a lista vazia de um local é o próprio estado "deixado vazio", sem coluna de marca nem linha falsa, e "nunca salvou" é não ter linha. Uma linha por ajuste (nome e valor em colunas) não teria como dizer "vazio" sem uma segunda tabela ou uma marca; nada consulta um ajuste pelo nome, então a lista inteira num texto basta. O padrão nunca é guardado vazio: tirar todos os ajustes do padrão apaga a linha dele.
- Sem `ON DELETE CASCADE`, como toda chave do esquema (o comentário de `exercises` diz por quê). Apagar um local é do repositório (tarefa 3): numa transação, os treinos dele ficam com `place_id` nulo, as linhas de `machine_settings` dele são apagadas, e depois a linha de `places`. A parte 5 acrescenta ali a ficha do local.
- O nome repetido é barrado pelo índice único de `name_normalized` (`normalizeText` de `src/domain/text.ts`) e, antes, pelo repositório, com a frase para a tela.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// src/db/placesSchema.test.ts — same pattern as src/db/timedSetsSchema.test.ts:
// OLD_MIGRATIONS = the six folders before this one: the five of loadTypeSchema.test.ts plus
// '20261202195218_load_type' (part 2), copied to a temp folder with fs.mkdtempSync + cpSync, applied with migrateWithForeignKeysOff; then the whole drizzle/ folder.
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
// placeId null, settings '[{"name":"Altura do banco","value":"4"}]') and (same exercise, 'p1', settings '[]')
// → read back as written; a second row for (same exercise, 'p1') throws (one list per place); a
// machine_settings row with placeId 'missing' throws (foreign key)
```

O banco antigo é semeado só por `legacySeed` e por SQL cru. A contagem "uma migração por pasta" já está em `src/db/migrate.test.ts`: não se escreve outra.

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/placesSchema.test.ts`. Expected: FAIL (`place_id` e as tabelas não existem depois de migrar tudo).

- [ ] **Step 3: Declarar e gerar** — as duas tabelas e a coluna em `schema.ts`; `pnpm exec drizzle-kit generate --name places`. Conferir que o SQL gerado tem só ``CREATE TABLE `machine_settings` ``, ``CREATE TABLE `places` ``, ``ALTER TABLE `workouts` ADD `place_id` text REFERENCES places(id);`` e os quatro índices (`places_name_normalized_unique`, `workouts_place_id_idx`, `machine_settings_exercise_id_place_id_unique`, `machine_settings_place_id_idx`), nenhuma recriação de tabela, e que `drizzle/migrations.js` importa a pasta nova depois da `20261202195218_load_type`. Acertar as contagens dos outros testes de atualização e a linha inteira de `workouts` em `workoutsSchema.test.ts`.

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
/**
 * What the sheet shows: the list; whether it is the default shown in a place that never saved its own;
 * and whether the place was left empty on purpose (its own list is empty: nothing shows, not even the default).
 */
export type ShownSettings = { settings: MachineSetting[]; fromDefault: boolean; leftEmpty: boolean };
/** The two adjustments a machine with nothing noted is offered (mockup 39, frame 8). */
export const OFFERED_SETTING_NAMES: readonly string[] = ['Altura do banco', 'Encosto'];
export const SETTING_NAME_MAX = 30;
export const SETTING_VALUE_MAX = 20;
/**
 * The list of a workout: without place, the default, never marked. In a place: its own list when it saved
 * one (`own` not null); an empty own list is the place left empty (`leftEmpty`, nothing shown); a place
 * that never saved (`own` null) shows the default, marked `fromDefault` when the default has anything.
 */
export function shownSettings(input: {
  placeId: string | null;
  /** The place's own list; null when it never saved one. Ignored without place. */
  own: readonly MachineSetting[] | null;
  defaults: readonly MachineSetting[];
}): ShownSettings;
/** Names and values with cleanName; a row whose name or value is then empty is dropped. Order kept. */
export function cleanSettings(list: readonly MachineSetting[]): MachineSetting[];
/**
 * What saving writes; null leaves it alone. `place`: the place's own list, [] being the place left empty.
 * `default`: the default's list, [] deleting it (the default is never stored empty).
 */
export type SettingsWrites = { place: MachineSetting[] | null; default: MachineSetting[] | null };
export function settingsWrites(input: {
  placeId: string | null;
  hasDefault: boolean;
  /** The place has a list of its own (maybe empty). Ignored without place. */
  hasOwn: boolean;
  edited: readonly MachineSetting[];
}): SettingsWrites;
/** One row of the sheet in edit mode. A stored or offered name is plain text; a new one is a field. */
export type SettingDraft = { key: string; name: string; value: string; fixedName: boolean; removable: boolean };
/**
 * The rows the edit mode opens with: the list shown, each removable, with fixed names; with nothing
 * shown (nothing noted, or a place left empty), the two offered names (fixed, not removable) and one
 * blank row for a name of its own.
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

- `shownSettings`: sem local → `{ settings: defaults, fromDefault: false, leftEmpty: false }`; num local com `own` não nulo → `{ settings: own, fromDefault: false, leftEmpty: own.length === 0 }`; num local com `own` nulo → `{ settings: defaults, fromDefault: defaults.length > 0, leftEmpty: false }`.
- `settingsWrites`, sobre `cleanSettings(edited)` (os limpos):
  - sem local → `{ place: null, default: limpos }` (limpos vazios apagam o padrão; os locais com lista própria, vazia ou não, ficam);
  - num local, limpos com algo → `{ place: limpos, default: !hasDefault ? limpos : null }`: os primeiros ajustes de um exercício num local viram o padrão **e** a lista daquele local (respondido pelo usuário: confirmado); depois, um local só grava a sua lista;
  - num local, limpos vazios, e o local mostrava algo (`hasOwn || hasDefault`) → `{ place: [], default: null }`: o local fica vazio de propósito, mesmo com padrão (resposta 2 do usuário);
  - num local, limpos vazios, e o local não mostrava nada (`!hasOwn && !hasDefault`) → `{ place: null, default: null }`: salvar a folha sem nada escrito num aparelho sem nada não marca o local como vazio (um padrão anotado depois, em outro lugar, ainda chega a ele).
- `settingsSummary`: `n` = quantidade, `ajuste`/`ajustes` pelo número; `leftEmpty` → `nenhum ajuste neste local`; `n === 0` → `nenhum ajuste anotado`; `fromDefault` → `` `${n} ajustes do padrão` ``; `atPlace` → `` `${n} ajustes neste local` `` (quadro 4 da tela 39); senão `` `${n} ajustes` ``.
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
const shown = (settings: MachineSetting[], fromDefault = false, leftEmpty = false) => ({ settings, fromDefault, leftEmpty });
it.each([
  [null, null, [a], shown([a])], // without place: the default, no notice
  [null, [b], [a], shown([a])], // a place's list never shows without place
  ['p1', [b], [a], shown([b])], // the place's own list
  ['p1', null, [a], shown([a], true)], // never saved here: "Do padrão"
  ['p1', [], [a], shown([], false, true)], // left empty on purpose, even with a default: Review Focus 4
  ['p1', null, [], shown([])], // nothing at all
] as const)('shows, at %s, own %j and default %j, as %j', (placeId, own, defaults, expected) => {
  expect(shownSettings({ placeId, own, defaults })).toEqual(expected);
});
expect(cleanSettings([{ name: ' Altura do banco ', value: ' furo  3 ' }, { name: 'Encosto', value: ' ' }, { name: '', value: '2' }]))
  .toEqual([{ name: 'Altura do banco', value: 'furo 3' }]); // Review Focus 4
it.each([
  // placeId, hasDefault, hasOwn, edited → writes
  [null, false, false, [a], { place: null, default: [a] }],
  [null, true, false, [a], { place: null, default: [a] }],
  [null, true, false, [], { place: null, default: [] }], // the default cleared
  ['p1', false, false, [a], { place: [a], default: [a] }], // the first settings ever: Review Focus 4
  ['p1', true, false, [a], { place: [a], default: null }],
  ['p1', true, false, [], { place: [], default: null }], // the default removed here: left empty
  ['p1', false, true, [], { place: [], default: null }], // its own list removed: left empty
  ['p1', true, true, [{ name: 'Encosto', value: '  ' }], { place: [], default: null }],
  ['p1', false, false, [], { place: null, default: null }], // nothing to remove: nothing written
] as const)('writes, at %s with a default %s and an own list %s, %j as %j', (placeId, hasDefault, hasOwn, edited, expected) => {
  expect(settingsWrites({ placeId, hasDefault, hasOwn, edited })).toEqual(expected);
});
it('opens the edit mode on the list shown, every row removable with its name fixed');
it('offers "Altura do banco" and "Encosto", not removable, and a blank row of its own when nothing is shown');
// draftsFor(shown([])) and draftsFor(shown([], false, true)) → names ['Altura do banco', 'Encosto', ''], fixedName
// [true, true, false], removable [false, false, true], values all ''
it('gives each new row a key no other row has'); // newDraft over keys 's0', 's2' → a key that is neither
expect(draftsToSettings([{ key: 's0', name: 'Pegada', value: 'neutra', fixedName: false, removable: true }]))
  .toEqual([{ name: 'Pegada', value: 'neutra' }]);
it.each([
  [shown([a, b, a]), true, '3 ajustes neste local'],
  [shown([a]), true, '1 ajuste neste local'],
  [shown([a, b], true), true, '2 ajustes do padrão'],
  [shown([a, b]), false, '2 ajustes'],
  [shown([]), true, 'nenhum ajuste anotado'],
  [shown([], false, true), true, 'nenhum ajuste neste local'], // left empty on purpose
] as const)('sums up %j (at a place: %s) as %s', (value, atPlace, text) => {
  expect(settingsSummary(value, atPlace)).toBe(text);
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

Desenho, seção 5: "Um local é uma academia, com um nome"; "Novo local, que pede só o nome"; "O local que vem marcado na 'Conferir o treino' é o do treino mais recente, também quando ele foi 'sem local'" (decidido pelo usuário); "Pode ser trocado depois, ao corrigir o treino"; "Apagar um local não apaga os treinos feitos nele; eles ficam 'sem local'. Os ajustes … somem com ele".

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
/**
 * The place of the most recent workout (any status, by date then start): null when that workout was
 * "sem local", or when there is no workout. Only the latest workout counts.
 */
export function lastUsedPlace(db: Db): Place | null;
/**
 * Puts a workout of any status at a place (null: "sem local"). ValidationError('place',
 * 'Este local não está disponível.') for an unknown place; Error for an unknown workout.
 */
export function setWorkoutPlace(db: Db, workoutId: string, placeId: string | null): void;
/**
 * Throws ValidationError('place', 'Este local não está disponível.') for a place id that does not exist;
 * nothing for null. The only place that sentence is written.
 */
export function assertPlaceExists(tx: Db, placeId: string | null): void;
/**
 * The names of the places among `placeIds`: the distinct ids that are not null, in one query bound by
 * place (never by workout); no query at all when no id is left.
 */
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

- `places.ts` exporta `assertPlaceExists(tx, placeId)`, que lança `ValidationError('place', 'Este local não está disponível.')` para um id que não existe (nada para `null`); `setWorkoutPlace` e `insertWorkoutCopy` a chamam, e a frase existe uma vez só.
- `placeNames` lê os ids distintos e não nulos, e não faz consulta nenhuma quando não sobra nenhum: os testes de `analysisQueries.test.ts` que contam as consultas de `listExerciseSessions` ('reads in three statements, however many workouts there are' e o outro que espera três) e 'binds no id per workout, so the limit of bound parameters cannot be reached', e 'reads the sets of all listed workouts in one query, however many there are' de `workoutQueries.test.ts`, continuam passando na tarefa 5, porque os treinos deles são sem local; com locais, é uma consulta a mais, com um parâmetro por local, não por treino.
- `insertWorkoutCopy` confere o local por `assertPlaceExists` antes de escrever e grava `placeId: input.placeId ?? null`; `startWorkout` e `createPastWorkout` passam o input como hoje, então o lançamento de um dia passado leva o local também.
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
it('gives the place of the most recent workout, and none when that one was without place');
// workout at 'Smart Fit Centro' on 20/11 → Smart Fit Centro; one without place on 22/11 → null (not Smart Fit);
// one at 'Bluefit Savassi' on 23/11 → Bluefit; two on one day (withSecondWorkoutOn) → the later start's; no
// workout → null
it('looks at a workout in progress and at one launched for a past day by their date'); // the in-progress one at
// Bluefit today wins over yesterday's; a past day launched later at Smart Fit, dated before them, does not
it('moves a workout to a place and back to none, in progress or ended, touching nothing else'); // Review Focus 2
// status, startedAt, endedAt, elapsedMs and every set as before
it('refuses an unknown place for a workout, and throws for an unknown workout');
it('deletes a place leaving its workouts without place and taking its settings only'); // Review Focus 4
// two places; machine settings rows inserted straight into machineSettings (settings '[…]' JSON) for the
// default and for each place, one of them '[]' →
// deletePlace(first) → its workouts' placeId null and still there; only the first place's rows gone; places has
// the second only
it('throws when deleting or renaming an unknown place');
it('reads the names of the places of a list of ids in one query, ignoring nulls and repeated ids');
it('makes no query for a list with no place id'); // a spy on the client's prepare, as statementsOf of analysisQueries.test.ts → 0 calls
it('says "Este local não está disponível." for an unknown place, and nothing for none'); // assertPlaceExists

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
/** The settings a workout at `placeId` (null: without place) shows for the exercise, in order (shownSettings). */
export function getMachineSettings(db: Db, exerciseId: string, placeId: string | null): ShownSettings;
/**
 * Saves what the sheet edited, all or nothing, by settingsWrites: a list for the place replaces its row
 * ('[]' stays, the place left empty); a list for the default replaces the default's row, and [] deletes it.
 * Error for an unknown exercise or place.
 */
export function saveMachineSettings(
  db: Db,
  input: { exerciseId: string; placeId: string | null; settings: readonly MachineSetting[] },
): void;
```

Regras:

- O padrão é a linha com `place_id` nulo (`isNull`), nunca a de um local; `hasDefault` é "o exercício tem a linha do padrão" (ela nunca é guardada vazia); `hasOwn` é "o exercício tem uma linha naquele local", vazia ou não; `own` de `shownSettings` é a lista dessa linha, ou `null` sem linha.
- A coluna `settings` é escrita com `JSON.stringify` de uma lista de `{ name, value }` e lida por um leitor privado que confere a forma (uma lista de objetos com `name` e `value` texto) e lança `Error` para outra coisa: um texto estragado não vira uma lista vazia, que seria lida como "deixado vazio".
- Trocar a linha de um local ou do padrão é apagar a linha (`exerciseId` e `placeId`, ou `isNull`) e inserir a nova, na mesma transação.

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
it('leaves a place empty when every setting it showed is removed, even with a default'); // Review Focus 4:
// Smart Fit saves [] after showing its own list → { settings: [], fromDefault: false, leftEmpty: true }, the
// default unchanged; Bluefit, still on the default, saves [] → left empty too; a third place still shows the
// default "Do padrão"
it('fills a place left empty again with what is saved there, without touching the default');
it('writes nothing when a place that showed nothing saves nothing'); // no default, no list: save [] at Smart Fit →
// no row; a default saved later shows there with "Do padrão"
it('clears the default when every setting is removed without place, keeping the places\' own lists, empty or not');
it('refuses a stored list that is not a list of settings'); // a row written by hand with settings 'x' →
// getMachineSettings throws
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

### Task 5: O local nas leituras que listam treinos, e a vez anterior da análise no mesmo local

Desenho, seção 5: "O local aparece junto do treino onde ele é listado"; "A evolução por local"; "A análise de um treino compara o trabalho com a vez anterior da mesma variação no mesmo local (um treino sem local, com a anterior sem local)" (decidido pelo usuário). Só as leituras, os tipos e o texto da comparação; as telas são das tarefas 9 e 11.

**Files:**

- Modify: `src/db/repositories/workoutQueries.ts` (`WorkoutListItem`, `toListItems`, `atPlace`), `src/db/repositories/planning.ts` (`WorkoutEntry`, `getCalendarDays`), `src/db/repositories/analysisQueries.ts` (`listExerciseSessions`, `previousWorkoutId`, `WorkoutAnalysis`, `getWorkoutAnalysis`; `listWorkSetsBetween` não muda), `src/domain/analysis/work.ts` (`compareWorkText`), `src/domain/analysis/evolution.ts` (`ExerciseSession`, `EvolutionPoint`, `evolutionPoints`), `src/domain/analysis/testing/benchSessions.ts` (`benchSession` dá `placeId: null, placeName: null`); os testes que montam `ExerciseSession`, `EvolutionPoint`, `WorkoutListItem` ou `WorkoutEntry` à mão ganham os campos nulos (os que `pnpm typecheck` apontar, entre eles `evolution.test.ts`, `csv.test.ts`, `comparison.test.ts`, `src/features/calendar/WeekView.test.tsx` e `src/features/calendar/MonthView.test.tsx` (`WorkoutEntry`) e `src/features/today/IncompleteBanner.test.tsx` (`WorkoutListItem`)); os `toEqual` de um item inteiro (`workoutQueries.test.ts`, `incomplete[0]`; `planning.test.ts`, os `day?.entries` com um treino) ganham `placeName: null`
- Test: `src/db/repositories/workoutQueries.test.ts`, `src/db/repositories/planning.test.ts`, `src/db/repositories/analysisQueries.test.ts`, `src/domain/analysis/evolution.test.ts`, `src/domain/analysis/work.test.ts`

**Interfaces:**

- Consumes: `placeNames`, `setWorkoutPlace`, `createPlace`, `renamePlace` (tarefa 3); `workouts.placeId` (tarefa 1).
- Produces:

```ts
// workoutQueries.ts
/** Workouts at that place, for `where`: `isNull(workouts.placeId)` for null ("sem local"). */
export function atPlace(placeId: string | null): SQL;
// workoutQueries.ts — WorkoutListItem (and so HistoryItem)
/** The place's name now; null for "sem local". */
placeName: string | null;
// analysisQueries.ts — WorkoutAnalysis
/**
 * `previousWork` is the previous time of the variation AT THE SAME PLACE. When there is none but the
 * variation was ended before at another place: 'place' (this workout has a place) or 'none' (it has
 * none); null otherwise (there is a previous time here, or none anywhere). Passed as is to compareWorkText.
 */
firstWhere: 'place' | 'none' | null;
// work.ts
/**
 * As today; with `previous` null and `firstWhere` given (the variation was done before, only elsewhere),
 * 'primeira vez neste local' ('place') or 'primeira vez sem local' ('none'). Absent or null: today's sentences.
 */
export function compareWorkText(current: number, previous: number | null, source: TitleSource, firstWhere?: 'place' | 'none' | null): string;
// planning.ts — WorkoutEntry
placeName: string | null;
// evolution.ts — ExerciseSession
placeId: string | null;
placeName: string | null;
// evolution.ts — EvolutionPoint
placeName: string | null; // copied from its session
```

Regras:

- `toListItems`, `getCalendarDays` e `listExerciseSessions` leem os nomes por `placeNames` sobre os treinos que já leram (sem consulta quando nenhum tem local: tarefa 3); nenhuma dessas consultas filtra por local, e a ordem e os filtros de hoje não mudam. `getLastRepsSession` (o simulador), `workOfWorkouts`, `listWorkSetsBetween` (o volume da semana) e o trabalho não mudam.
- `previousWorkoutId` ganha `atPlace(workout.placeId)` no seu `where`: a vez anterior é a da mesma ficha e variação no mesmo local, e, para um treino sem local, a anterior sem local. `firstWhere` é dado quando não há essa vez anterior e há uma vez anterior da mesma variação em qualquer local (a consulta de hoje, sem o filtro): `'place'` para um treino com local, `'none'` para um sem local. Com a vez anterior no mesmo local, ou sem vez anterior em lugar nenhum, `firstWhere` é `null` e a frase é a de hoje.
- `compareWorkText` com `previous` nulo: com `firstWhere` `'place'` ou `'none'`, `'primeira vez neste local'` ou `'primeira vez sem local'`; sem ele (ausente ou `null`), as frases de hoje ("primeira vez desta variação", "primeira vez da A2", "primeira vez desta ficha"), que diriam uma coisa falsa quando a variação já foi feita em outro local. Com `previous`, nada muda. A tela passa `analysis.firstWhere` como está (tarefa 9): a escolha da frase não fica na tela.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// workoutQueries.test.ts
it('gives the place of each listed workout, null for one without'); // listIncompleteWorkouts,
// listFinishedWorkoutsOn and listWorkoutHistory
it('lists a workout under the new name of its place after a rename');
// planning.test.ts
it('gives the place of the workouts of a calendar day');
// analysisQueries.test.ts — the existing previousWork tests keep passing unchanged (every workout is without place)
it('gives the place of each session of an exercise, null for one without');
it('compares the work with the previous time of the variation at the same place'); // Review Focus 2: A1 at
// Smart Fit on 20/11 (1.000 kg), at Bluefit on 22/11 (800 kg), at Smart Fit on 24/11 → previousWork of the 24/11
// one is 1_000_000, firstWhere null
it('compares a workout without place with the previous one without place'); // Review Focus 1
it('gives no previous work, and says the variation was done elsewhere, at a place where it never was');
// the 22/11 one at Bluefit → previousWork null, firstWhere 'place'; one without place whose variation was only
// done at a place → null, 'none'; the very first workout → null, null
it('follows a change of the place of the previous workout'); // setWorkoutPlace on the 20/11 one → the comparison changes
// work.test.ts — with the file's a1 and b2
expect(compareWorkText(900_000, null, a1, 'place')).toBe('primeira vez neste local');
expect(compareWorkText(900_000, null, a1, 'none')).toBe('primeira vez sem local');
it("keeps today's sentences without firstWhere, and with a previous time", () => {
  expect(compareWorkText(1960000, null, b2)).toBe('primeira vez da B2');
  expect(compareWorkText(1960000, null, b2, null)).toBe('primeira vez da B2');
  expect(compareWorkText(5634000, 5420000, a1, 'place')).toBe('214 kg a mais que na A1 anterior');
});
// evolution.test.ts
it('carries the place of each session into its point'); // bench with one session at placeName 'Smart Fit Centro'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories src/domain/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar** os campos, as leituras dos nomes, `atPlace`, a vez anterior no mesmo local com `firstWhere` na análise, e `firstWhere` em `compareWorkText`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS, com os testes do volume da semana (parte 3) passando sem mudar.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/workoutQueries.ts src/db/repositories/workoutQueries.test.ts src/db/repositories/planning.ts src/db/repositories/planning.test.ts src/db/repositories/analysisQueries.ts src/db/repositories/analysisQueries.test.ts src/domain/analysis/work.ts src/domain/analysis/work.test.ts src/domain/analysis/evolution.ts src/domain/analysis/evolution.test.ts src/domain/analysis/testing/benchSessions.ts src/domain/analysis/csv.test.ts src/domain/analysis/comparison.test.ts src/features/calendar/WeekView.test.tsx src/features/calendar/MonthView.test.tsx src/features/today/IncompleteBanner.test.tsx
git commit -m "feat: read the place of listed workouts and compare a workout's work at the same place"
```

Se o `pnpm typecheck` apontou mais algum teste, ele entra no `git add` pelo caminho.

### Task 6: A última vez no mesmo local, e a de outro lugar como ponto de partida

Desenho, seção 5, "A carga por local": "O número preenchido e as setas olham o último treino feito no mesmo local" (decidido); "A frase continua sendo só 'última vez', nunca 'última vez aqui'" (decidido pelo usuário); "O número de partida vem, nesta ordem: da carga prevista na ficha própria daquele local, se ele tiver uma; da última vez em qualquer lugar; e só então da carga prevista na ficha padrão. Quando vem de outro local, a linha mostra essa referência sem seta … 'última vez 60 kg × 10', sem o nome do outro local e sem 'sem local'" (decidido pelo usuário); "Uma série sem equivalente no último treino feito neste local vem da carga prevista da ficha" (decidido pelo usuário); "Num treino 'sem local', a 'última vez' olha os treinos sem local". Tela 39, quadros 3 e 7, só no que o texto não mudou: a seta no quadro 3, nenhuma seta no quadro 7; os textos "última vez aqui" e "em Smart Fit Centro" não são construídos.

As consultas que hoje acham o treino anterior de um exercício são estas, e o que cada uma faz nesta parte:

| Consulta | Onde | Nesta parte |
| --- | --- | --- |
| `findLastTime` (as duas chamadas de `getLastTimes`: mesma variação e qualquer ficha) | `workoutQueries.ts` | passa a olhar só o mesmo local (ou só os sem local); e ganha a terceira, em outro lugar, só quando ali não há nenhuma |
| `previousWorkoutId` (a vez anterior da mesma variação, para o trabalho da análise do treino) | `analysisQueries.ts` | passa a olhar só o mesmo local (ou só os sem local): tarefa 5 (decidido pelo usuário) |
| `listExerciseSessions` (a evolução) | `analysisQueries.ts` | não filtra; a evolução escolhe o local sobre as sessões (tarefa 11) |
| `getLastRepsSession` ("Usar a última sessão" do simulador) | `analysisQueries.ts` | não muda: a última em qualquer local |
| `lastDoneAtByExercise`, `listAnalysisExercises` (a data do último treino nas listas de exercícios) | `exercises.ts`, `analysisQueries.ts` | não mudam |

**Files:**

- Modify: `src/db/repositories/workoutQueries.ts` (`findLastTime`, `getLastTimes`), `src/domain/workouts/prefill.ts`, `src/domain/workouts/lastTimeLine.ts`; os `toEqual({ sameVariation: null, anywhere: null })` de `workoutQueries.test.ts` ganham `elsewhere: null`
- Test: `src/db/repositories/workoutQueries.test.ts`, `src/domain/workouts/prefill.test.ts`, `src/domain/workouts/lastTimeLine.test.ts`

**Interfaces:**

- Consumes: `workouts.placeId` (tarefa 1); `createPlace`, `setWorkoutPlace` (tarefa 3); `atPlace` (tarefa 5); `lastTimeLine` com `current.loadType?` e a conversão da última vez, `LastValues.loadType?` (da parte 2, tarefa 7).
- Produces:

```ts
// workoutQueries.ts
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
  elsewhere: LastTime | null;
};
// prefill.ts — PrefillInput
/**
 * The last time of the exercise in another place. It counts only while `lastAnywhere` is null (the first
 * workout of the exercise at this place), after the last times here and before the planned load.
 * Absent: null.
 */
lastElsewhere?: LastTime | null;
// lastTimeLine.ts
/**
 * Where the last time of the line comes from: 'here' (the same place, or none for a workout without
 * place), with arrows; 'elsewhere' (another place, the first workout of the exercise here), a reference
 * without arrows. The text is "última vez …" either way.
 */
export type LastTimeLead = 'here' | 'elsewhere';
export function lastTimeLine(
  current: { measure: Measure; loadType?: LoadType; loadGrams: number | null; reps: number | null; seconds: number | null }, // (da parte 2, tarefa 7)
  last: LastValues | null,
  /** Absent: 'here', the line of today. */
  lead?: LastTimeLead,
): LastTimeLine;
```

Regras:

- `findLastTime` recebe o filtro do local junto com o de hoje: `atPlace(placeId ?? null)` (tarefa 5). `elsewhere` usa `findLastTime` sem filtro de local nem de ficha, com o mesmo `excludeWorkoutId` e o mesmo `before`; quando `anywhere` existe, `elsewhere` é `null` sem consulta. O nome do outro local não é lido: a linha não o mostra.
- `prefillSet`, na ordem de `resolve`: a previsão mudou desde a mesma variação aqui (`plan-changed`, como hoje) → a mesma variação aqui → qualquer ficha aqui → **o comentário** `// Part 5: the planned load of the place's own routine comes here, before the last time elsewhere.` → a última vez em outro lugar (`from: 'last'`, com `last: lastElsewhere`, para a diferença de hoje valer também) só quando `lastAnywhere === null` → a carga prevista → a série anterior de hoje. As repetições seguem a mesma ordem (é o mesmo `resolve`). `prefillSeconds` ganha o mesmo passo: `timedSeconds(lastSameVariation) ?? timedSeconds(lastAnywhere) ?? (lastAnywhere === null ? timedSeconds(lastElsewhere) : null) ?? planned.seconds`.
- `lastTimeLine`: o texto e o falado são sempre os de hoje ("última vez 65 kg × 10"; "última vez --" sem série equivalente), num treino com local, sem local, ou com a referência de outro lugar (decidido pelo usuário). `'here'` (ou ausente) traz as setas como hoje; `'elsewhere'` traz `diffs: []` e o falado sem o "; hoje …". A conversão da parte 2 (a última vez escrita no tipo de `current`) vale igual nos dois casos: ela vem antes do texto.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// workoutQueries.test.ts — createPlace(db, 'Smart Fit Centro') = A, 'Bluefit Savassi' = B; ended workouts of
// "Ficha A", variation 0, with a done set of the exercise: at A on 20/11, without place on 22/11, at B on 23/11
it('finds the last times among the workouts at the place of the workout'); // placeId A → sameVariation and
// anywhere on 20/11, elsewhere null
it('finds the last times among the workouts without place for a workout without place'); // Review Focus 1, 2:
// placeId null (and placeId absent) → 22/11
it('gives the last time elsewhere only when the place has none'); // a third place C → sameVariation and anywhere
// null, elsewhere the 23/11 one (at B); for A, elsewhere null
it('takes a workout without place as the last time elsewhere of a place'); // only the 22/11 workout exists →
// elsewhere is it: Review Focus 1
it('reads no last time elsewhere when the exercise was done here in another routine'); // Review Focus 2
it('bounds the last time elsewhere by `before`, as the others'); // a workout ended at C on 21/11, opened to be
// corrected → elsewhere is the 20/11 one at A, not the later ones

// prefill.test.ts — with the file's own builders of LastTime and WorkoutSet
it('starts a first workout at a place from the last time elsewhere, before the planned load');
// lastAnywhere null, lastElsewhere done 70_000 × 8, planned 80_000 × 10 → { loadGrams: 70_000, reps: 8 }
it('takes nothing from elsewhere once the exercise was done here, even without that set'); // Review Focus 2,
// answer 6 of the user
// lastAnywhere with only a warm-up done, lastElsewhere done 70_000 for work 1, planned 80_000 → 80_000
it('keeps the last time here before the last time elsewhere');
it('applies today\'s difference to a load that came from elsewhere');
it('opens the time pad of a first workout at a place on the time done elsewhere'); // prefillSeconds
it('reads an input without lastElsewhere as before'); // lastSameVariation and lastAnywhere null, planned
// 80_000 × 10 (and a timed one, 45 s): prefillSet and prefillSeconds give the planned values with lastElsewhere
// absent and with lastElsewhere null, the same in both; the existing tests pass unchanged

// lastTimeLine.test.ts
expect(lastTimeLine(
  { measure: 'reps', loadGrams: 62_500, reps: 10, seconds: null },
  { measure: 'reps', loadGrams: 60_000, reps: 10, seconds: null },
  'here',
)).toMatchObject({ lastText: 'última vez 60 kg × 10', diffs: [{ field: 'load', direction: 'up', text: '2,5 kg' }] }); // frame 3, without "aqui"
expect(lastTimeLine(
  { measure: 'reps', loadGrams: 62_500, reps: 10, seconds: null },
  { measure: 'reps', loadGrams: 60_000, reps: 10, seconds: null },
  'elsewhere',
)).toMatchObject({ lastText: 'última vez 60 kg × 10', diffs: [] }); // frame 7, without the name: no arrow even with a change
it('speaks a reference elsewhere without the comparison'); // 'elsewhere' → spoken 'última vez 60 kg, 10 repetições'
// (no '; hoje …'); 'here' → '…; hoje 2,5 kg a mais', as today
it('writes "última vez --" whatever the lead when there is no equivalent set');
it('writes a reference elsewhere in the load type of the card'); // (da parte 2, tarefa 7): current per_side,
// last total 35_000, 'elsewhere' → 'última vez 17,5 kg × 12', no diffs
it('never writes "aqui", a place name or "sem local"'); // over every case above, lastText and spoken match
// /^(última vez )/ and contain neither 'aqui' nor 'local'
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
}): ReactElement;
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
}): ReactElement;
```

Regras:

- `PlacePicker` é uma `OptionSheet` com `title="Local do treino"`, `subtitle="Vem marcado o último local em que você treinou."`, `value={placeKey(value)}`, uma opção por local (`label` o nome, `description` `` `último treino: ${formatIsoDayMonth(lastWorkoutDate)}` `` quando há data), depois `{ value: NO_PLACE_KEY, label: NO_PLACE_LABEL }`, `action={{ label: 'Novo local', icon: 'plus', onPress }}` e o "Cancelar" de sempre. Escolher fecha e chama `onChoose` com o local (ou `null`, por `placeIdOf`). "Novo local" troca a folha pela `NewPlaceSheet`; salvar cria por `usePlaces.create` e, se deu, fecha as duas e chama `onChoose` com o local novo; "Cancelar" da `NewPlaceSheet` volta à lista.
- `NewPlaceSheet`: um `Modal` como a `OptionSheet` (fundo que fecha, folha embaixo), título "Novo local", a linha "Só o nome. As fichas, as cargas e os ajustes começam pelo padrão." (`caption`, `colors.textMuted`), `TextField` `label="Nome do local"`, `autoFocus`, `maxLength={PLACE_NAME_MAX}`, com `error` = `PLACE_NAME_TAKEN` quando `placeNameError` diz isso (nada para o campo vazio); "Cancelar" (`tonal`) e "Salvar" (`primary`) lado a lado, cada um em `flex: 1`; "Salvar" apagado enquanto `placeNameError(name, takenNames) !== null`. O fundo da folha sobe com o teclado: `paddingBottom` = `spacing.xl` + o recuo de baixo da área segura (`useContext(SafeAreaInsetsContext)?.bottom ?? 0`, como a `OptionSheet`) + `useKeyboardHeight()`. O campo começa vazio a cada vez que a folha abre. É o primeiro `Modal` do app com um campo de texto: a conferência à mão da tarefa 16 olha o teclado nele.
- A frase do nome repetido fica na folha, e não num toast: a folha é um `Modal` por cima de tudo. O `ValidationError` de `createPlace` (dois toques, ou um local criado em outra tela) ainda passa por `useAttempt`.
- `OptionSheet`: `action` é uma linha `accessibilityRole="button"`, embaixo das opções e antes do botão de fechar, com o ícone e o texto em `colors.accent`; tocar chama `onPress` (a folha não fecha sozinha). As folhas que não passam `action` não mudam.
- `OptionSheet`: as opções (e a linha de `action`) ficam num `ScrollView` com `maxHeight` de 60% da altura da tela (`useWindowDimensions`) e `showsVerticalScrollIndicator={false}`, para uma lista de muitos locais (uns oito já passam numa tela de 360 dp) não empurrar o título para fora; o título, o subtítulo e o botão de fechar ficam fora dele. Uma folha curta fica como hoje.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// Icon.test.tsx
it('has the map-pin of the place and the sliders of the machine settings'); // 'lucide lucide-map-pin',
// 'lucide lucide-sliders-horizontal'
// OptionSheet.test.tsx
it('draws an action row under the options, not a choice, and reports its press without closing');
it('keeps the title and the close button out of the scrolling options'); // a sheet of ten options: the
// ScrollView holds the options and the action, not the title nor 'Cancelar'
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

Desenho, seção 5: "Na 'Conferir o treino' entra o campo 'Local', já preenchido com o último local usado" (decidido); "O local que vem marcado na 'Conferir o treino' é o do treino mais recente, também quando ele foi 'sem local'" (decidido pelo usuário). Tela 39, quadro 1 (o rótulo "Local" e o campo com o alfinete, o nome e a seta, entre a linha da ficha e a lista).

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

- O local fica num estado próprio do gancho (`useState<Place | null>`, lido com `lastUsedPlace(db)` na primeira leitura, junto com `openRoutine`), e `review` o junta ao resto: `selectRoutine` e `selectVariation`, que refazem o `Review` inteiro por `openRoutine` (que não sabe do local), não o perdem.
- `ReviewWorkoutScreen`: no `ListHeaderComponent`, depois da linha dos fatos, o rótulo "Local" (`caption`, `colors.textMuted`) e o campo: `Pressable` de altura 52, borda 1 `colors.line2`, raio `radius.md`, `paddingHorizontal: spacing.md`, o ícone `map-pin` 16 `colors.textSecondary`, o nome (`body`, uma linha) ou `NO_PLACE_LABEL`, e `chevron-down` 16 `colors.textMuted` à direita; `accessibilityRole="button"`, `accessibilityLabel` `` `Local: ${placeLabel(review.place?.name ?? null)}` ``. Tocar abre o `PlacePicker` (`value={review.place?.id ?? null}`, `screen={SCREEN}`); escolher chama `draft.selectPlace`. Vale também no modo de lançar um dia passado.
- `start` e `launch` passam `review.place?.id ?? null` a `toStartInput`. Trocar o local não muda a lista, a ordem nem os exercícios trocados (parte 5).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useReviewDraft.test.ts — the existing toStartInput calls gain null as the 4th argument
it('opens on the place of the most recent workout, and without place when that one had none');
// at Smart Fit on 20/11 then without place on 22/11 → place null; then at Bluefit on 23/11 → Bluefit
it('changes the place, keeping the list as changed'); // a removed exercise stays removed after selectPlace
it('keeps the place when another variation or routine is chosen'); // selectPlace(Bluefit), then
// selectRoutine(another routine) → review.place is still Bluefit; the same after selectVariation(1)
it('puts the place in the input that starts the workout'); // toStartInput(…, 'p1').placeId === 'p1'

// ReviewWorkoutScreen.test.tsx
it('shows the field "Local" with the place of the last workout'); // getByRole('button', { name:
// 'Local: Smart Fit Centro' }); a database with no place, or whose last workout had none → 'Local: sem local'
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

### Task 9: O local junto do treino nas listas, e a comparação da análise no mesmo local

Desenho, seção 5: "O local aparece junto do treino onde ele é listado: Hoje, calendário, treino encerrado, histórico das análises" (proposta); "Nas listas de treinos, um treino sem local não mostra nada: só aparece o nome de um local que existe" (decidido pelo usuário); "A análise de um treino compara o trabalho com a vez anterior da mesma variação no mesmo local" (decidido pelo usuário); o local "aparece ao lado" do título, sem entrar nele ("Para quem for construir"). O treino encerrado é da tarefa 10, onde o local também se troca.

O que cada tela mostra. Nas listas, só um local que existe: um treino "sem local" não ganha linha.

| Tela | Onde | O que mostra |
| --- | --- | --- |
| Hoje, "Em andamento" e "Feito hoje" (`WorkoutCard`) | logo abaixo da linha do relógio | `PlaceLine` com o nome |
| Calendário, um dia (`DayView`, `WorkoutBlock`) | abaixo do título, antes da linha dos horários (também no treino em andamento) | `PlaceLine` com o nome |
| Histórico das Análises (`HistoryRow`) | na linha de baixo, ao lado da duração e de "não concluído" | `PlaceLine` em `caption` |
| Treinos não concluídos (`IncompleteWorkoutsScreen`) | a linha do dia | `` `${whenText(item)} · ${item.placeName}` `` |
| Análise de um treino (`WorkoutAnalysisScreen`) | abaixo da linha da situação e do dia | `PlaceLine` com o nome; e a nota do "Trabalho total" comparando com a vez anterior no mesmo local |

A nota do "Trabalho total" passa a chamar `compareWorkText(work, previousWork, workout, analysis.firstWhere)` (tarefa 5; a escolha da frase vem pronta da leitura): com a vez anterior no mesmo local, as frases de hoje ("50 kg a mais que na vez anterior"); sem ela, mas com a variação feita antes em outro local, "primeira vez neste local" (ou "primeira vez sem local", num treino sem local); sem nenhuma vez anterior, a frase de hoje ("primeira vez desta variação").

**Files:**

- Create: `src/features/places/PlaceLine.tsx`
- Modify: `src/features/today/WorkoutCard.tsx`, `src/features/today/TodayScreen.tsx`, `src/features/calendar/DayView.tsx`, `src/features/analysis/HistoryRow.tsx`, `src/features/workout/IncompleteWorkoutsScreen.tsx`, `src/features/analysis/WorkoutAnalysisScreen.tsx`
- Test: `src/features/places/PlaceLine.test.tsx`, `src/features/today/TodayScreen.test.tsx`, `src/features/calendar/DayView.test.tsx`, `src/features/analysis/HistorySection.test.tsx`, `src/features/workout/IncompleteWorkoutsScreen.test.tsx`, `src/features/analysis/WorkoutAnalysisScreen.test.tsx`

**Interfaces:**

- Consumes: `Workout.placeName`, `Workout.placeId` (tarefa 3); `WorkoutListItem.placeName`, `HistoryItem.placeName`, `WorkoutEntry.placeName`, `WorkoutAnalysis.firstWhere`, `compareWorkText` com `firstWhere` (tarefa 5); `createPlace`, `setWorkoutPlace` (tarefa 3); `Icon` `map-pin` (tarefa 7).
- Produces:

```ts
// PlaceLine.tsx
/** The pin and the name of a workout's place, on one line (cut with an ellipsis). */
export function PlaceLine(props: { name: string; variant?: 'label' | 'caption' }): ReactElement; // default 'label'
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
it('compares the work with the previous time at the same place'); // Review Focus 2: A1 at Smart Fit on 20/11
// (1.000 kg), at Bluefit on 22/11 (800 kg), at Smart Fit on 24/11 (1.200 kg) → the 24/11 note says '200 kg a mais
// que na A1 anterior' ("Ficha A" names its variations), not 400 against Bluefit's
it('says "primeira vez neste local" when the variation was only done elsewhere'); // and 'primeira vez sem local'
// for a workout without place whose variation was only done at a place
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/places src/features/today src/features/calendar src/features/analysis src/features/workout/IncompleteWorkoutsScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** `PlaceLine` e o local em cada tela da tabela.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/places/PlaceLine.tsx src/features/places/PlaceLine.test.tsx src/features/today/WorkoutCard.tsx src/features/today/TodayScreen.tsx src/features/today/TodayScreen.test.tsx src/features/calendar/DayView.tsx src/features/calendar/DayView.test.tsx src/features/analysis/HistoryRow.tsx src/features/analysis/HistorySection.test.tsx src/features/workout/IncompleteWorkoutsScreen.tsx src/features/workout/IncompleteWorkoutsScreen.test.tsx src/features/analysis/WorkoutAnalysisScreen.tsx src/features/analysis/WorkoutAnalysisScreen.test.tsx
git commit -m "feat: show the place of a workout wherever workouts are listed, and compare its work at that place"
```

### Task 10: Trocar o local de um treino

Desenho, seção 5: "Pode ser trocado depois, ao corrigir o treino" (proposta). O treino encerrado mostra o local (também "sem local", porque é ali que se troca), num fato tocável como o "Horário"; o "Resumo do treino" do treino em andamento ganha o mesmo fato, para um local escolhido errado na "Conferir o treino" ser acertado antes da série seguinte ("O local de um treino se troca no treino encerrado e também no 'Resumo do treino', durante o treino": decidido pelo usuário).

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
}): ReactElement;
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

Desenho, seção 5, "A evolução por local": "uma fileira deixa escolher o local, com 'Todos' no fim. A tela abre no local do treino mais recente daquele exercício" (decidido, opção A); "os dois gráficos, os números, as setas, os avisos de posição, a lista e o CSV mostram só os treinos daquele local"; "'Sem local' conta como um local nessa fileira … A fileira só aparece quando há mais de uma escolha além de 'Todos'"; "A fileira tem só os locais com treino do exercício no período escolhido" (decidido pelo usuário); "O CSV ganha a coluna `local`, logo depois de `variacao`" (decidido pelo usuário). Tela 39, quadro 9 (a fileira sob o período: o local escolhido em branco, "Todos" por último; na lista, "Ficha A · Smart Fit Centro").

**Files:**

- Create: `src/domain/analysis/placeFilter.ts`, `src/ui/ChipStrip.tsx`, `src/features/analysis/PlaceFilterStrip.tsx`
- Modify: `src/domain/analysis/csv.ts`, `src/features/analysis/useEvolution.ts`, `src/features/analysis/ExerciseEvolutionScreen.tsx`, `src/features/analysis/ChartsView.tsx`, `src/features/exercises/GroupFilterStrip.tsx`
- Test: `src/domain/analysis/placeFilter.test.ts`, `src/ui/ChipStrip.test.tsx`, `src/domain/analysis/csv.test.ts`, `src/features/analysis/useEvolution.test.tsx`, `src/features/analysis/ExerciseEvolutionScreen.test.tsx`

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
/** The row of places; empty: no row. Built from the sessions IN THE PERIOD (decided by the user). */
places: PlaceChoice[];
/**
 * The key shown: the one chosen while it is in `places`; else the row's first (newestPlaceKey of the
 * period's sessions); ALL_PLACES_KEY with no row.
 */
place: string;
setPlace(key: string): void;
/** Now: every ended workout with the exercise AT THE PLACE SHOWN, oldest first, whatever the period. */
sessions: ExerciseSession[];
// src/ui/ChipStrip.tsx
/** A horizontal row of chips, one chosen, in the order given; the bar of the scroll hidden. */
export function ChipStrip(props: {
  testID: string;
  choices: readonly { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
}): ReactElement;
// PlaceFilterStrip.tsx — draws through ChipStrip
export function PlaceFilterStrip(props: { choices: PlaceChoice[]; value: string; onChange: (key: string) => void }): ReactElement;
// csv.ts — CSV_HEADER gains 'local' right after 'variacao'; each row writes the place's name, or 'sem local'
```

Regras:

- `useEvolution`: `noPeríodo` = as sessões lidas dentro do período; `places = placeChoices(noPeríodo)`; `place` como no comentário acima; `sessions` (o que a tela recebe) = `sessionsAt(lidas, place)` e as do período = `sessionsAt(noPeríodo, place)`. As medidas, os pontos, a posição de sempre e a seleção saem das do período, então os gráficos, os números, as setas, os avisos de posição, a lista e o CSV (do período e de tudo, que já usam `sessions`) seguem o local sem mudar. `setPlace` limpa a seleção, como `setPeriod`. `neverDone` continua `sessions.length === 0` (com local escolhido, ele tem treino no período; com `ALL_PLACES_KEY`, são todas).
- **Um local escolhido que sai da fileira ao trocar o período** (decidido aqui, consequência da resposta 9): o que aparece é o primeiro da fileira do período novo, o local do treino mais recente nele, como quando a tela abre (tela 39, quadro 9: a fileira abre no local do treino mais recente, "Todos" por último); e a escolha é esquecida: `setPeriod` limpa a escolha guardada quando ela não está em `placeChoices` das sessões do período novo, então voltar ao período antigo não a traz de volta sozinha. Escolhido "Todos", ele fica enquanto houver fileira. Sem fileira no período novo (um local só), `ALL_PLACES_KEY`, que mostra os treinos daquele único local; nesse caso o CSV de "tudo" sai com todos os locais.
- **Uma fileira de chips só.** O `ScrollView` horizontal de `GroupFilterStrip` (com os estilos dele, `keyboardShouldPersistTaps="handled"` e `showsHorizontalScrollIndicator={false}`) passa para `ChipStrip` (`src/ui/ChipStrip.tsx`), um `Chip` por escolha, na ordem dada. `GroupFilterStrip` desenha por ela ("Todos" primeiro, com uma chave própria para `null`), sem mudar as suas props nem o `testID="group-filter"`: as três telas que a usam e os testes delas não mudam.
- A fileira (`PlaceFilterStrip`, por `ChipStrip` com `testID="place-filter"`, "Todos" por último) fica logo abaixo do período (e da medida, quando ela aparece), só quando `places.length > 0`.
- `WorkoutRow` (`ChartsView.tsx`): a legenda vira `` `${point.title} · ${point.placeName}` `` quando há local; sem local, o título como hoje.
- CSV: `textCell(session.placeName ?? 'sem local')` na coluna `local`; nenhuma outra coluna muda.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// ChipStrip.test.tsx
it('draws a chip per choice in the order given, the chosen one selected, and reports a press');
// placeFilter.test.ts — sessions built from `bench` with placeId/placeName set
it('offers the places by their newest session, "Sem local" among them, and "Todos" last'); // Review Focus 5
it('offers nothing when every session was at one place, or every one without place');
it('opens on the place of the newest session, "Sem local" included');
expect(sessionsAt(sessions, ALL_PLACES_KEY)).toHaveLength(sessions.length);
it('keeps only the sessions of the place, or of none for NO_PLACE_KEY');
// csv.test.ts — HEADER gains 'local' after 'variacao'; every expected row gains 'sem local' there
it('writes the place of each workout'); // a session at 'Smart Fit Centro' → that name in the column
// useEvolution.test.tsx — evolutionDb(), doExercise; createPlace; setWorkoutPlace; today fixed on 01/12 as the
// file does. Workouts: Bluefit on 10/08, Smart Fit on 18/11 and 26/11
it('opens on the place of the newest workout and keeps only its workouts');
it('shows every workout under "Todos", and none of another place under one');
it('offers only the places with a workout in the period'); // Review Focus 5: '3m' → places [] and place
// ALL_PLACES_KEY (only Smart Fit in it); 'all' → ['Smart Fit Centro', 'Bluefit Savassi', 'Todos']
it('goes back to the first place of the row when the chosen one leaves it, and forgets the choice'); // Review
// Focus 5: plus one without place on 28/11. 'all', setPlace(Bluefit) → '3m': places ['Sem local', 'Smart Fit
// Centro', 'Todos'], place NO_PLACE_KEY (the newest of the period, first of the row) → back to 'all': place
// NO_PLACE_KEY again, not Bluefit
it('keeps the place chosen across a period change while it stays in the row'); // Smart Fit chosen at 'all' →
// '3m' → still Smart Fit
// ExerciseEvolutionScreen.test.tsx
it('shows the row of places under the period, with "Todos" last, only with more than one place in the period'); // Review Focus 5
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
git add src/domain/analysis/placeFilter.ts src/domain/analysis/placeFilter.test.ts src/domain/analysis/csv.ts src/domain/analysis/csv.test.ts src/features/analysis/useEvolution.ts src/features/analysis/useEvolution.test.tsx src/ui/ChipStrip.tsx src/ui/ChipStrip.test.tsx src/features/exercises/GroupFilterStrip.tsx src/features/analysis/PlaceFilterStrip.tsx src/features/analysis/ExerciseEvolutionScreen.tsx src/features/analysis/ExerciseEvolutionScreen.test.tsx src/features/analysis/ChartsView.tsx
git commit -m "feat: show the evolution of an exercise by place"
```

### Task 12: A última vez no mesmo local, na tela de registrar série

Desenho, seção 5, "A carga por local", o mesmo da tarefa 6, agora na tela; "'Comparar com a última vez' compara só com a última vez no mesmo local; no primeiro treino num local, o item sai do menu" (decidido pelo usuário). Tela 39, quadros 3 e 7, sem os textos "aqui" e "em …" (a linha é sempre "última vez"). Só o estado da tela: as regras são da tarefa 6.

**Files:**

- Modify: `src/features/workout/useLogSet.ts`
- Test: `src/features/workout/useLogSet.test.tsx`

**Interfaces:**

- Consumes: `getLastTimes` com `placeId` e `elsewhere`, `PrefillInput.lastElsewhere`, `LastTimeLead`, `lastTimeLine(current, last, lead)` (tarefa 6); `Workout.placeId` (tarefa 3); `createPlace`, `setWorkoutPlace` (tarefa 3); no hook, `lastRead`, `last`, `lastValues`, `lastTimeFor`, `items` de hoje; `loadType`, `lastTimeIn` (da parte 2, tarefas 7 e 8).
- Produces: nada novo em `LogSet`: `lastTime` e `lastTimeWith` passam a vir da última vez no mesmo local, ou da referência de outro lugar, sem setas.

Regras:

- `lastRead` passa `placeId: workout?.placeId ?? null` a `getLastTimes` e guarda `elsewhere`; `workout?.placeId` entra nas dependências, então trocar o local de um treino (tarefa 10) troca a última vez na hora.
- `last` (a mesma variação aqui, senão qualquer ficha aqui) continua sendo o da tabela de comparação, de `lastLabel` e de `canToggleLast`: "Comparar com a última vez" compara só com a última vez no mesmo local, e o item some no primeiro treino de um local (decidido pelo usuário).
- O número preenchido: o `PrefillInput` ganha `lastElsewhere: lastTimeIn(lastRead.elsewhere, loadType)`, ao lado das duas que a parte 2 já converte.
- Os ajudantes do teste: `finishEarlierWorkout(db, routineId)` usa hoje um dia fixo (26/11) e cargas fixas, e `startWorkout(db, { afterEarlier? })` não recebe local; os dois ganham opções (no Step 1), e os testes que já existem não mudam.
- A linha: a referência é `last ?? lastRead.elsewhere ?? null`, com `lead` = `'here'` quando `last` existe ou não há `elsewhere`, senão `'elsewhere'`; `currentLast` (o que `lastTimeFor` compara) sai de `lastTimeValues(slots, referência)`. Os itens da fileira continuam com `lastValues` de `last`. O texto é sempre "última vez …" (tarefa 6).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useLogSet.test.tsx — the file's startWorkout / finishEarlierWorkout / renderLogSet; places by createPlace.
// finishEarlierWorkout gains the options { day?: Date; workLoad?: number; placeId?: string | null } (without them,
// today's: 26/11, the same loads, no place) and startWorkout the option placeId; the existing tests do not change.
// Earlier workouts on different days (one workout per day); setWorkoutPlace moves one after it is done.
it('fills and compares from the last time at the place of the workout'); // Review Focus 2
// an earlier workout at Smart Fit (70 kg on work 1), a later one without place (50 kg); the current at Smart Fit
// → loadGrams 70_000, lastTime.lastText 'última vez 70 kg × 8'; setLoad(72_500) → a load diff 'up'
it('fills and compares from the workouts without place in a workout without place'); // → 50_000, 'última vez 50 kg × 8'
it('starts the first workout at a place from the last time elsewhere, with no arrow'); // Review Focus 2
// the only earlier one at Bluefit Savassi; current at Smart Fit → its load, lastText 'última vez 70 kg × 8';
// setLoad(72_500) → diffs still []; canToggleLast false
it('starts from a reference elsewhere without place, written "última vez"'); // Review Focus 1: the only earlier
// one without place; current at Smart Fit → 'última vez 70 kg × 8', diffs [] after setLoad(72_500)
it('follows a change of the place of the workout at once'); // setWorkoutPlace + notifyWorkoutsChanged → the
// line and the prefilled load of the set to do change
it('writes a reference elsewhere in the load type of the card'); // (da parte 2, tarefa 3: setExerciseLoadType;
// tarefa 8: the card's loadType): a per-side exercise, last done elsewhere as 35 kg total → 'última vez 17,5 kg × 12'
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
}): ReactElement;
```

Regras:

- Abre (a cada `visible` verdadeiro) para ver quando `shown.settings` tem algo **ou** `shown.leftEmpty`; senão direto nos campos, com `draftsFor(shown)`.
- **Um local deixado vazio** (`shown.leftEmpty`, resposta 2 do usuário): para ver, no lugar das linhas, "Nenhum ajuste anotado neste local." (`body`, `colors.textMuted`), sem o aviso "Do padrão", com "Fechar" e "Editar"; "Editar" abre os campos de `draftsFor(shown)` ("Altura do banco", "Encosto" e a linha de nome próprio, vazios).
- O alto: o título "Ajustes do aparelho" (`heading`) e embaixo `` `${exerciseName} · ${placeName}` ``, ou só o nome do exercício sem local (`caption`, `colors.textMuted`).
- Para ver: uma linha por ajuste, o nome à esquerda (`body`, `colors.textSecondary`) e o valor à direita (`body`, `fontFamilies.semiBold`), borda de baixo `colors.line1`, sem etiquetas. Com `shown.fromDefault`, embaixo da lista, "**Do padrão.**" (`caption`, `fontFamilies.semiBold`, `colors.text`) seguido de `` ` Você ainda não mudou os ajustes deste aparelho neste local. O que mudar aqui vale só para ${placeName}.` `` (`caption`, `colors.textMuted`). Embaixo, "Fechar" (`tonal`) e "Editar" (`outline`, ícone `edit`), lado a lado, cada um em `flex: 1`.
- Editando: por linha, uma grade como `.v39-adj`: o nome (texto, se `fixedName`; senão um `TextInput` com `placeholder="Nome do ajuste"`, `maxLength={SETTING_NAME_MAX}`, `accessibilityLabel="Nome do ajuste"`), o valor (um `TextInput` de 86 de largura, centrado, `maxLength={SETTING_VALUE_MAX}`, `placeholder="–"`, `accessibilityLabel` `` `Valor de ${name}` `` ou "Valor do ajuste" para um nome em branco) e, se `removable`, o X (`close` 16, `accessibilityLabel` `` `Tirar ${name || 'ajuste'}` ``; sem ele, um espaço do mesmo tamanho). Os campos têm a borda e o fundo dos campos do app (`TextField`) e ficam amarelos com o cursor. Embaixo, "Adicionar ajuste" (ícone `plus`, `colors.accent`), que acrescenta `newDraft(drafts)`; depois um espaço de `spacing.xl` (maior que o `spacing.sm` entre as linhas) e "Cancelar" (`tonal`) e "Salvar" (`primary`) lado a lado.
- "Salvar" chama `onSave(draftsToSettings(drafts))`; deu: volta ao modo de ver (com o `shown` lido de novo: num local onde tudo foi tirado, a frase do local vazio), ou fecha a folha quando não sobrou nada para mostrar e o local não ficou vazio de propósito (sem local, ao tirar todo o padrão; ou salvando nada num aparelho sem nada). Não deu: fica nos campos, com o que foi digitado. "Cancelar" volta ao modo de ver sem gravar, ou fecha quando a folha abriu direto nos campos.
- A lista rola dentro da folha (`ScrollView` com `keyboardShouldPersistTaps="handled"` e `showsVerticalScrollIndicator={false}`) e a folha sobe com o teclado: `paddingBottom` = `spacing.xl` + o recuo de baixo da área segura (`useContext(SafeAreaInsetsContext)?.bottom ?? 0`, como a `OptionSheet`) + `useKeyboardHeight()`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useMachineSettings.test.tsx — renderHook with the DbProvider wrapper, a seeded exercise, createPlace
it('reads the settings of the exercise at the place, and again when the place changes');
it('saves and reads again, giving true'); // the first save at a place: shown.fromDefault false
it('reports a read that fails and shows nothing'); // jest.spyOn(machineSettingsRepository,
// 'getMachineSettings') throws → shown { settings: [], fromDefault: false, leftEmpty: false }; listErrors(db) has it once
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
it('opens a place left empty to read, empty, with "Fechar" and "Editar" and no "Do padrão"'); // Review Focus 4:
// shown { settings: [], fromDefault: false, leftEmpty: true } → 'Nenhum ajuste anotado neste local.', no 'Do padrão.',
// no field until 'Editar'
it('goes back to reading, empty, after every setting of a place is removed and saved');
it('closes after a save that leaves nothing to show and no place left empty');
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

Desenho, seção 2, "O menu do exercício": "O menu tem, nesta ordem: 'Ajustes do aparelho', 'Comparar com a última vez' (uma chave), 'Trocar exercício' e 'Pular exercício'" (decidido); "O botão ganha um ponto amarelo quando o aparelho tem ajustes anotados para o local do treino"; seção 6, "Num treino 'sem local' … o ponto amarelo do botão aparece quando o exercício tem padrão"; "O ponto amarelo do botão de menu aparece sempre que a folha tem algo para mostrar … não aparece sem nenhum ajuste, nem num local deixado vazio" (decidido pelo usuário). Tela 39, quadros 3 (`.v39-tool .dot`) e 4 (o local sob o nome no alto do menu, "Ajustes do aparelho" com "3 ajustes neste local"); tela 40, quadro 9 (o ponto com os ajustes do padrão num local novo).

**Files:**

- Modify: `src/features/workout/exerciseMenu.ts`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/features/workout/exerciseMenu.test.ts`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `exerciseMenuOptions`, `ExerciseMenuAction`, o botão `Menu do exercício` com o ícone `exercise-menu-icon`, `menuOpen`, `chooseMenuItem` (da parte 1, tarefa 13); `overFoot` e o `covered` do `LogSetFoot`, e, em `LogSetScreen.test.tsx`, `describe('after a sheet or a question over the foot closes')` com `openPastTheGuard`, `written` e `ACTION_CHANGE_GUARD_MS` (da onda de correções da parte 1, já no `entrega-5`); `OptionSheet` com `subtitle` e `Option.description` (da parte 2, tarefa 9); `settingsSummary` (tarefa 2); `useMachineSettings`, `MachineSettingsSheet` (tarefa 13); `Workout.placeId/placeName`, `createPlace`, `startTestWorkout` com `placeId` (tarefa 3); `saveMachineSettings`, `getMachineSettings` (tarefa 4); `Icon` `adjust` (tarefa 7).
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
- `LogSetScreen`: `useMachineSettings(exercise?.exerciseId ?? null, workout?.placeId ?? null, SCREEN)` e o `useState` de `settingsOpen` vão com os outros ganchos, antes do `return` cedo da tela (o que sai enquanto `exercise` ou `workout` é nulo); `settingsLine = settingsSummary(shown, workout.placeId !== null)`. A folha do menu ganha `subtitle={workout.placeName ?? undefined}` (sem local, nenhum). Escolher `settings` fecha o menu e abre a `MachineSettingsSheet` (`exerciseName`, `placeName={workout.placeName}`, `shown`, `onSave={save}`), com o estado `settingsOpen`.
- **A folha dos ajustes entra no `overFoot`**: `overFoot` passa a ser `menuOpen || settingsOpen || measureOpen || loadTypeOpen || skipAsked || endAsked`: os botões de baixo da folha ("Fechar" / "Editar", "Cancelar" / "Salvar") ficam onde está o pé, e o segundo toque de um toque duplo neles não pode cair em "Concluir série".
- O ponto: com `shown.settings.length > 0` (nunca num local deixado vazio, que tem `settings` vazio), um círculo de 8 × 8, `colors.accent`, raio 4, no canto de cima à direita do botão (`position: 'absolute'`, `top: 7`, `right: 7`), `testID="exercise-menu-dot"`, e o botão diz ao leitor de tela `accessibilityValue={{ text: 'com ajustes do aparelho' }}` (o nome "Menu do exercício" não muda). O botão, o pé e o cartão da série são os da 1.2.1 (Global Constraints: o pé de 56, o tipo da série `low`, de 34; o título do exercício pode ter mudado de tamanho): nenhum teste novo fixa o tamanho deles. Assim o ponto aparece com a lista do local, com o padrão mostrado num local sem a sua ("Do padrão", tela 40, quadro 9) e, sem local, com o padrão; e não aparece num aparelho sem nada anotado (tela 39, quadro 7).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// exerciseMenu.test.ts — every existing call gains settingsLine: 'nenhum ajuste anotado'; the expectations gain
// 'settings' first ('Ajustes do aparelho', icon 'adjust'); 'carries the state of the comparison on its switch
// only' finds the options by `value`, not by position; 'is empty in an ended workout with nothing to compare'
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
// workout without place with a default → the dot; the place left empty (save with every row removed) → no dot,
// even with a default
it('says under "Ajustes do aparelho" how many settings there are and from where'); // '2 ajustes do padrão';
// a place left empty → 'nenhum ajuste neste local'
// inside describe 'after a sheet or a question over the foot closes', with openPastTheGuard, written and
// ACTION_CHANGE_GUARD_MS:
it('ignores a tap on "Concluir série" 100 ms after "Fechar" of the machine settings sheet'); // a seeded default
// so the sheet opens to read: open the menu, choose 'Ajustes do aparelho', clock.wait(ACTION_CHANGE_GUARD_MS)
// (the sheet is read), press 'Fechar', clock.wait(100), press 'Concluir série' → not written; wait the rest of
// ACTION_CHANGE_GUARD_MS → written. Without the first wait, the guard started when the menu closed would cover
// the tap, and the test would pass without `settingsOpen` in `overFoot`; with it, it fails without.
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

Só texto. Leia o desenho no HEAD (ele pode ter mudado desde este plano) e só acrescente linhas, marcadas "(proposta, do plano)", sem reescrever as que estão lá. As respostas do usuário de 02/12/2026 já estão nas seções 5 e 6, marcadas "(decidido pelo usuário em 02/12/2026)": não se repetem.

**Files:**

- Modify: `docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md`

- [ ] **Step 1: Atualizar o texto** — na seção 2, depois das linhas do ponto amarelo e do botão do menu que some sem itens (que ficam como estão), acrescentar: "Com 'Ajustes do aparelho' sempre no menu (parte 4), o botão do menu aparece sempre, também num treino encerrado sem vez anterior; o ponto amarelo segue a seção 6. (proposta, do plano)". Na seção 5: o campo "Local" vale também ao lançar um treino de um dia passado; a folha lista os locais pelo último treino, o mais recente primeiro, com "último treino: 30/11", e os nunca usados depois, pelo nome; "Novo local" diz na própria folha um nome repetido (sem diferença de maiúsculas, acentos ou espaços) e não salva um nome em branco; o local de um treino se troca num fato "Local", com o lápis, e "sem local" aparece nesse fato; a lista da evolução põe o local depois do título; um local escolhido na evolução que sai da fileira ao trocar o período volta ao primeiro da fileira (o do treino mais recente do período) e a escolha é esquecida; sem a vez anterior no mesmo local, a análise do treino diz "primeira vez neste local" (ou "primeira vez sem local") quando a variação já foi feita em outro local, e a frase de sempre quando nunca foi. Na seção 6: um nome ou um valor em branco não é guardado, e dois ajustes com o mesmo nome ficam como escritos; nome do local até 40 letras, nome do ajuste até 30, valor até 20; a folha sem nada para mostrar abre com "Altura do banco", "Encosto" e uma linha para um nome próprio; a folha de um local deixado vazio diz "Nenhum ajuste anotado neste local." e, com "Editar", oferece os mesmos campos; salvar a folha sem nada escrito num aparelho que não mostrava nada não deixa o local vazio de propósito (um padrão anotado depois ainda chega a ele); tirar todo o padrão num treino sem local deixa sem nada os locais que nunca salvaram os seus; o menu diz sob "Ajustes do aparelho" quantos são e de onde ("3 ajustes neste local", "2 ajustes do padrão", "nenhum ajuste anotado", "nenhum ajuste neste local"), e o alto do menu leva o nome do local; o item aparece também num treino encerrado aberto para correção, então o botão de menu está sempre ali. Em "O que muda no banco": as tabelas `places` (nome único sem diferença de maiúsculas e acentos) e `machine_settings` (uma linha por exercício e local, ou local nulo para o padrão, com a lista de nome e valor num texto JSON; a lista vazia de um local é o local deixado vazio, e o padrão nunca fica vazio) e a coluna `workouts.place_id`; apagar um local deixa os treinos dele sem local e leva os ajustes dele (a parte 5 acrescenta a ficha).

- [ ] **Step 2: Conferir** — Run: `pnpm format:check`. Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md
git commit -m "docs: record what the plan of part 4 settled in the design after 1.0.0"
```

### Task 16: A versão nova nos celulares (feita pelo orquestrador)

Ver a seção seguinte. A versão anterior é a última 1.2.x, a 1.2.1 (`android.versionCode` 8, b66c981: só o pé e o cartão da tela de registrar série, sem mudar o banco; ela pode ganhar mais uma mudança pequena com o mesmo número), por cima da 1.2.0 da parte 2 (`versionCode` 7) e da 1.1.0, que levou as partes 1 e 3; esta sai sozinha como **1.3.0** (`versionCode` 9). O S23 está na 1.2.1 (instalada em 02/12/2026) e o Redmi na 0.4.0: o usuário diz quando instala cada versão.

**Files:**

- Modify: `app.json` (`version` `1.3.0`, `android.versionCode` `9`), `package.json` (`version` `1.3.0`), `README.md`

- [ ] **Step 1: Subir a versão e rodar todas as verificações** — `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`, e `git diff --stat v1.2.0 -- drizzle src/db/schema.ts` (o último esquema publicado: a 1.2.1 não mudou o banco; se a etiqueta `v1.2.1` existir, use ela). Expected: PASS, e o `diff` só com a pasta `drizzle/<timestamp>_places/`, `drizzle/migrations.js` e `src/db/schema.ts`.

- [ ] **Step 2: Provar a atualização no emulador (o passo que mais importa)** — o emulador (`bash scripts/emulator.sh`, AVD `fit-track-s23`) com a última 1.2.x (1.2.1), que é o caminho do S23, e os dados de teste (sem ela, a versão anterior que houver, compilada da etiqueta numa cópia de trabalho fora do repositório em x86_64 e instalada com `adb install -r`), com pelo menos dois treinos encerrados de um mesmo exercício, um não concluído e um lançado para um dia passado. Antes de instalar: capturas do Hoje, do dia de um treino no calendário, do histórico das Análises, da análise de um treino e da evolução de um exercício; `bash .superpowers/tools/dbsnap.sh antes-1.3.0`. `FITTRACK_ARCHS=x86_64 bash scripts/build-apk.sh` e copiar `dist/fit-track-1.3.0.apk` para `.superpowers/tools/out/fit-track-1.3.0-x86_64.apk` (o passo 4 grava o arm64 no mesmo nome); `adb -s emulator-5554 install -r` dessa cópia, que tem de dizer `Success` (falhou por assinatura ou versão: parar, nunca desinstalar); abrir o app; `bash .superpowers/tools/dbsnap.sh depois-1.3.0` e `diff` dos dois arquivos. Expected: a única linha diferente é `count __drizzle_migrations`, de 6 para 7 (o `dbsnap.sh` lista um conjunto fixo de tabelas, sem `places` e `machine_settings`: só as consultas à mão abaixo as conferem); `bash .superpowers/tools/adbx.sh logs` sem queda nem erro de JS. Depois, com o mesmo acesso de root e o mesmo caminho do banco que o `dbsnap.sh` usa (`/data/data/io.github.pleaobraga.fittrack/files/SQLite/`), `select count(*) from workouts where place_id is not null;`, `select count(*) from places;` e `select count(*) from machine_settings;`. Expected: `0`, `0` e `0`: todo treino antigo é "sem local". As mesmas capturas de antes, com os mesmos números e nenhuma linha de local nas listas. Abrir um treino encerrado: o fato "Local" diz "sem local". Repetir a prova partindo da 1.1.0, com os dados de `.superpowers/tools/seed-emulator/rebuild.sh` (que monta os dados nela), e partindo da 0.4.0 (`.superpowers/tools/fit-track-0.4.0-x86_64.apk`, num emulador limpo com dados de teste), que é o que o Redmi, ainda na 0.4.0, vai fazer: nas duas, as duas migrações (tipo de carga e locais) seguidas, `count __drizzle_migrations` de 5 para 7, e, além das três consultas acima, `select count(*) from exercises where load_type <> 'total';` e `select count(*) from workout_sets where load_type <> 'total';`, as duas `0`.

- [ ] **Step 3: Percorrer à mão no emulador** — a lista da seção seguinte, com capturas, numa tela de 360 dp e na do S23.

- [ ] **Step 4: Compilar e instalar** — `bash scripts/build-apk.sh` (arm64, mesma assinatura) e, com o usuário presente, `bash scripts/install-apk.sh <ip:porta>` em cada celular, por cima do que estiver lá. O S23 só respondeu na rede Wi-Fi de 2,4 GHz; no Redmi, "Instalar via USB" ligado e o aviso aceito na tela. Nunca desinstalar.

- [ ] **Step 5: Conferência no aparelho, com o usuário** — a mesma lista, com os dados reais dele: o histórico, a análise e a evolução com os mesmos números de antes, e todo treino antigo "sem local"; ele cria a academia dele na "Conferir o treino", faz o primeiro treino ali (a linha "última vez …", sem seta, com os números dos treinos antigos), anota os ajustes de um aparelho e vê o ponto amarelo; num treino seguinte noutra academia, os ajustes aparecem "Do padrão"; tirando todos ali, o aparelho fica vazio naquela academia, sem ponto.

- [ ] **Step 6: Documentar e publicar** — README: "Released as `v1.3.0`", e na linha "After 1.0.0…" a parte 4 (o local do treino, a carga e os ajustes do aparelho por local, a evolução por local), "released as `v1.3.0`". `git merge --no-ff` do ramo na `main`, etiqueta `v1.3.0` e envio ao GitHub (autorizado pelo usuário ao fim de cada entrega), conferindo antes o e-mail noreply dos commits e que nada de `.superpowers/`, `android/`, `dist/` ou chave vai junto.

- [ ] **Step 7: Lembrar o usuário do que vem** — sem esperar ele pedir: a parte 5 (a tela "Locais", a ficha num local, os ajustes do padrão na ficha e no cadastro do exercício, renomear e apagar um local, a oferta de salvar a ficha para o local), as perguntas em aberto deste plano e, da lista dele para depois da 1.0.0, os dados de teste do emulador, o estudo do Garmin e a rodada de cores.

---

## Para a tarefa 16: o que conferir à mão

No emulador (passo 3) e depois no aparelho (passo 5), cada linha OK / PROBLEMA / NÃO DEU PARA CONFERIR, com o nome da captura:

- Atualização: o Hoje, o calendário, o histórico, a análise de um treino (com a mesma comparação com a vez anterior) e a evolução mostram os mesmos números de antes e nenhum local; o treino encerrado diz "Local: sem local"; a "última vez" do primeiro treino sem local é a mesma de antes da atualização.
- "Conferir o treino": o campo "Local" com o alfinete entre a linha da ficha e a lista (comparar com a tela 39, quadro 1); a folha "Local do treino" com "último treino: 30/11", "Sem local" e "+ Novo local" (quadro 2); "Novo local" pede só o nome, "Salvar" apagado em branco, um nome repetido avisa na folha (tela 40, quadro 8), e o teclado não cobre o campo; o local novo vem escolhido; o treino seguinte abre com ele marcado, e, depois de um treino "sem local", com "Sem local"; trocar o local não mexe na lista; no lançamento de um dia passado, o mesmo campo.
- Tela de registrar série num local com treino anterior ali: "última vez 60 kg × 10" com a seta, sem "aqui" (quadro 3, menos o "aqui"); no primeiro treino num local: "última vez 60 kg × 10" sem seta, sem o nome do outro local, e o número já preenchido de lá (quadro 7, menos o "em Smart Fit Centro"), e "Comparar com a última vez" fora do menu; num treino sem local: "última vez", olhando só os treinos sem local.
- Menu: "Ajustes do aparelho" primeiro, com a linha "nenhum ajuste anotado" / "3 ajustes neste local" / "2 ajustes do padrão" / "nenhum ajuste neste local", e o nome do local sob o nome do exercício (quadro 4); a folha abre direto nos campos sem ajustes (quadro 8), com o teclado sem cobrir os campos; salvar volta ao modo de ver (quadro 5) e o ponto amarelo aparece no botão (quadro 3); "Editar" mostra os campos, o X e "Adicionar ajuste", com "Cancelar" e "Salvar" lado a lado e o espaço maior acima deles (quadro 6); noutro local, "Do padrão." com a frase (tela 40, quadro 10) e o ponto; salvar ali tira o aviso e o padrão continua o mesmo no primeiro local (quadro 11); tirar todos os ajustes num local deixa a folha vazia, com "Nenhum ajuste anotado neste local.", "Editar", sem "Do padrão." e sem o ponto; num treino sem local, a folha mostra o padrão sem aviso; num treino encerrado aberto pelo calendário, o item está no menu; um toque duplo em "Fechar" da folha não conclui a série.
- Listas: o alfinete e o nome no cartão do Hoje (em andamento e feito hoje), no dia do calendário, no histórico, nos não concluídos e na análise do treino; nada num treino sem local; um nome longo corta com reticências numa tela de 360 dp.
- Análise de um treino: o "Trabalho total" comparado com a vez anterior no mesmo local; o primeiro treino de uma variação num local novo diz "primeira vez neste local".
- Trocar o local: o fato "Local" com o lápis no treino encerrado e no resumo do treino em andamento; trocar no resumo muda a "última vez" da série seguinte; trocar no encerrado leva o treino para a outra lista da evolução e muda a comparação da análise.
- Evolução de um exercício feito em dois locais: a fileira sob o período, só com os locais que têm treino no período, o local mais recente escolhido e "Todos" por último (quadro 9); trocar para um período sem treino no local escolhido volta ao primeiro da fileira; os dois gráficos, os números e a lista mudam com a escolha; a lista com "Ficha A · Smart Fit Centro"; o CSV com a coluna `local` e só os treinos do local; um exercício feito num só local no período não tem fileira.
- O volume da semana (parte 3) e o simulador com os mesmos números, de todos os locais.
- Tipo de carga e local: num exercício "Cada lado" feito antes só em outro local, o primeiro treino no local novo vem com o número por lado e a linha "última vez 17,5 kg × 12" (de 35 kg no total), sem seta; trocar o tipo ali continua sem seta.
- Evolução por local de um exercício "Cada lado": a linha "carga de cada lado; o trabalho conta os dois lados" sob o nome, a fileira de locais sob o período, a lista convertida com "· Smart Fit Centro"; o CSV com `local` depois de `variacao` e `tipo_carga` depois de `carga_kg`.
- Pé da tela (56 de altura, da 1.2.1): um toque duplo em "Salvar", "Cancelar" ou "Fechar" da folha "Ajustes do aparelho" não conclui a série.
- Teclado nas duas folhas novas ("Novo local" e "Ajustes do aparelho" em edição): a folha sobe uma vez só, sem espaço vazio sobrando entre ela e o teclado, e o fundo dela não fica atrás da barra de navegação.
- Resumo do treino: o fato "Local" numa fileira própria, com o alfinete e o lápis, abaixo dos três fatos (Início, Tempo, Descanso), que não têm ícone.
- "Local do treino" com muitos locais (uns oito, numa tela de 360 dp): o título fica na tela e a lista rola, sem barra.
- Rolagem (tarefa 0): nenhuma tela mostra a barra de rolagem ao rolar, vertical ou horizontal (Hoje, calendário, Ajustes, fichas e a ficha arquivada, o histórico da ficha, as séries previstas, exercícios e o seletor de exercícios, as três seções das Análises, a evolução, a análise de um treino, os não concluídos, "Conferir o treino", o resumo, o treino encerrado, a tela de registrar série com a fileira de halteres, a folha "Ajustes do aparelho" e a fileira de locais da evolução), e todas continuam rolando até o fim.

---

## Respondido pelo usuário em 02/12/2026

O que mudou o plano (2, 3, 5, 9, 11) e o que ele confirmou como estava (o resto). Tudo isto já está nas seções 5 e 6 do desenho, marcado "(decidido pelo usuário em 02/12/2026)". Os números são os das perguntas que ele respondeu.

1. **Os primeiros ajustes num local:** viram o padrão e ficam também daquele local. (Confirmado.)
2. **Tirar todos os ajustes de um aparelho num local:** o local fica vazio para aquele aparelho, mesmo com padrão; não volta ao padrão. (Mudou: o plano propunha voltar ao padrão, com o aviso. Tarefas 1, 2, 4, 13 e 14.)
3. **O local marcado na "Conferir o treino":** o do treino mais recente, também quando ele foi "sem local". (Mudou: o plano propunha o do treino mais recente que teve local. Tarefas 3 e 8.)
4. **"sem local" nas listas:** um treino sem local não mostra nada; só aparece o nome de um local que existe. (Confirmado.)
5. **A linha da última vez no cartão:** sempre "última vez", nunca "última vez aqui", nunca o nome de outro local, nunca "sem local"; a referência de outro local não tem seta. (Mudou: o plano propunha "última vez aqui", "em Smart Fit Centro …" e "última vez sem local …", como a tela 39. Tarefas 6 e 12.)
6. **Uma série sem equivalente no último treino neste local:** vem da carga prevista da ficha, não de outro local. (Confirmado.)
7. **"Comparar com a última vez":** compara só com a última vez no mesmo local; no primeiro treino num local, o item sai do menu. (Confirmado.)
8. **Trocar o local de um treino:** no treino encerrado e também no "Resumo do treino" durante o treino. (Confirmado.)
9. **A fileira de locais da evolução:** só os locais com treino do exercício no período escolhido. (Mudou: o plano propunha todos os locais em que o exercício foi feito. Tarefa 11.)
10. **O CSV:** a coluna `local`, logo depois de `variacao`, com o nome do local ou "sem local". (Confirmado.)
11. **O que olha o local nas análises:** a análise de um treino compara o trabalho com a vez anterior da mesma variação no mesmo local (sem local, com a anterior sem local); o "Usar a última sessão" do simulador continua pegando a última sessão em qualquer local, e o volume da semana soma todos os locais. (Mudou: o plano propunha a vez anterior em qualquer local. Tarefas 5 e 9.)
12. **Nomes repetidos de ajustes:** guardados como escritos. (Decidido pelo orquestrador como o plano propunha; não perguntado.)
13. **O nome de um ajuste já guardado:** só o valor se edita; para mudar o nome, tira-se e acrescenta-se outro. (Confirmado.)
14. **Tamanhos:** nome do local até 40 letras, nome do ajuste até 30, valor até 20. (Decidido pelo orquestrador como o plano propunha; não perguntado.)
- **O ponto amarelo:** aparece sempre que a folha tem algo para mostrar (os ajustes do local ou os do padrão), também num local novo; não aparece sem nenhum ajuste nem num local deixado vazio. (Confirmado, com o caso da resposta 2.)

## Perguntas em aberto para o usuário

Nenhuma pergunta nova. Consequências das respostas, decididas pelo plano a partir delas (cada linha: o que foi decidido, e o que mudaria se ele preferir outra coisa):

- **Como guardar "vazio de propósito" (resposta 2):** uma linha por lista de ajustes, com a lista num texto JSON; a lista vazia de um local é o local deixado vazio, e "nunca salvou" é não ter linha (tarefa 1). Não muda nada na tela.
- **Voltar ao padrão um local deixado vazio (resposta 2):** nesta parte não há botão para isso; ele anota os valores de novo ali. Se quiser um "Voltar ao padrão" na folha, `saveMachineSettings` ganha um jeito de apagar a linha do local (a parte 5 pode pôr esse botão). Respondido em 02/12/2026 (noite): fica assim.
- **Salvar a folha sem nada escrito num aparelho que não mostrava nada (resposta 2):** não deixa o local vazio de propósito; um padrão anotado depois, em outro lugar, ainda chega a ele. Só tirar o que estava à mostra deixa o local vazio. Se devesse marcar o local vazio também nesse caso, muda uma linha de `settingsWrites`.
- **Tirar todo o padrão num treino sem local:** o padrão some; os locais com lista própria (cheia ou vazia) ficam como estão, e os que nunca salvaram passam a não mostrar nada.
- **O local escolhido na evolução que sai da fileira ao trocar o período (resposta 9):** volta ao primeiro da fileira (o local do treino mais recente do período, como a tela abre) e a escolha é esquecida; voltando ao período antigo, não volta sozinha. Sem fileira no período (um local só), aparecem os treinos daquele local, e o CSV de "tudo" sai com todos os locais. Se preferir que a escolha volte quando o local voltar à fileira, `setPeriod` deixa de esquecê-la.
- **A análise sem vez anterior no mesmo local (resposta 11):** quando a variação já foi feita em outro local, a nota do "Trabalho total" diz "primeira vez neste local" (ou "primeira vez sem local", num treino sem local), no lugar de "primeira vez desta variação", que seria falso; sem nenhuma vez anterior, a frase de sempre. Se preferir só um traço, muda `compareWorkText`. Respondido em 02/12/2026 (noite): fica assim.
- **A referência de outro local, falada (resposta 5):** o leitor de tela diz "última vez 60 kg, 10 repetições", sem o "hoje … a mais", como a linha sem seta.

## Contradições e lacunas encontradas nos desenhos

- Tela 39, quadros 3 ("última vez aqui 60 kg × 10") e 7 ("em Smart Fit Centro 60 kg × 10", sem seta), e a tela 40, quadro 9 ("última vez 62,5 kg × 10 =", com o sinal de igual): o usuário decidiu em 02/12/2026 que a linha é sempre "última vez", e que a referência de outro local não tem seta (resposta 5). Vale a resposta, já escrita na seção 5 do desenho e no `telas/README.md`: nem "aqui", nem o nome do local, nem o "=" da tela 40. A legenda da tela 40 chama de "padrão" a última vez em qualquer lugar, que é o segundo passo da ordem do texto.
- Tela 39, quadro 8: a folha sem ajustes tem uma terceira linha, "Nome do ajuste", e a legenda fala dela; o texto do desenho cita só "Altura do banco" e "Encosto". O texto não a exclui: o plano a põe, como a tela.
- Desenho, seção 2: o ponto amarelo aparece "quando o aparelho tem ajustes anotados para o local do treino"; a tela 40, quadro 9, mostra o ponto num local novo com os ajustes do padrão, e a tela 39, quadro 7, um local novo sem o ponto. O usuário confirmou a regra do plano (o ponto sempre que a folha tem algo para mostrar), que concilia as duas telas (no quadro 7 o aparelho não tinha padrão); a seção 2 do desenho, que esta revisão não toca, ainda diz só "ajustes anotados para o local".
- Desenho, seção 6: "Depois disso, o que se muda num treino vale só para o local daquele treino" e, mais adiante, "Num treino 'sem local', 'Ajustes do aparelho' mostra e muda o próprio padrão". Um treino sem local muda o padrão mesmo depois de ele existir. O plano segue a regra mais específica (sem local muda o padrão).
- Desenho, seção 6: "Os primeiros ajustes … viram o padrão" e "O que for salvo ali passa a ser daquele local, e o aviso some" não diziam se os primeiros ajustes, anotados num local, ficam também daquele local. Respondido pelo usuário (ficam).
- Desenho, seção 6: "Sem nenhum ajuste para mostrar, a folha abre direto nos campos" e a resposta 2 (a folha de um local deixado vazio abre vazia, para ver, com "Editar"). A linha do desenho ganhou a exceção ("salvo num local deixado vazio de propósito").
- Desenho, seção 5: "Trocar o local na 'Conferir o treino' troca na hora a lista mostrada para a ficha daquele local". Sem ficha de local nesta parte, trocar o local não muda a lista; a troca chega com a parte 5, no `selectPlace`.
- Desenho, seção 5: "O número de partida vem … da carga prevista na ficha própria daquele local, se ele tiver uma". A ficha de local é da parte 5; o lugar desse passo fica marcado em `prefillSet`.
- Desenho, seção 5: "Apagar um local … depois de uma confirmação" pede uma tela, que é da parte 5; esta parte só deixa `deletePlace` no repositório, sem confirmação.
- Desenho, seção 5: "O local aparece junto do treino onde ele é listado" não diz o que mostrar num treino sem local, nem se "análises" inclui a análise de um treino e a lista da evolução. Decidido acima (só um local que existe; as duas incluídas).
- Desenho, seção 2: "O item [Comparar] some do menu quando não há treino anterior com que comparar" e a parte 1 tirou o botão de menu quando o menu ficava vazio (treino encerrado sem vez anterior). Com "Ajustes do aparelho" sempre no menu, o botão aparece sempre (com o teclado fechado), e o teste da parte 1 que provava o botão ausente muda.
- Tela 39, quadro 4: "Ajustes do aparelho" tem uma seta "›" à direita. As linhas da `OptionSheet` não têm seta; o plano não a põe (a linha de baixo, "3 ajustes neste local", já diz que ali há mais).
- Desenho, "O que muda no banco": pede guardar "os locais (nome)" e "os ajustes do aparelho: exercício, local (vazio para o padrão), ordem, nome e valor", e deixa a forma ao plano. Decidido na tarefa 1: `places` com nome único (sem diferença de maiúsculas e acentos), `machine_settings` com uma linha por lista de ajustes (exercício e local, ou nulo para o padrão) e a lista em ordem, com nome e valor, num texto JSON, porque a resposta 2 pede guardar "vazio de propósito", que uma linha por ajuste não diz; e o local do treino só pelo id, com o nome lido por junção, para a troca de nome da parte 5 chegar a todo treino.
- Tela 39, quadro 2: a folha não mostra um local recém-criado, nunca treinado; o plano o lista depois dos treinados, sem a linha "último treino".
