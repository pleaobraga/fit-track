# fit-track, parte 5 dos ajustes depois da 1.0.0 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **ANTES DE EXECUTAR (pedido do usuário em 04/12/2026): este plano é anterior ao redesign da interface, e a parte 5 segue o redesign.**
> - Primeiro vem a validação da branch `feat/ui-ux-redesign` (refatoração da interface inteira, telas 74 em diante, temas Oceano e Clássico). Cada inconsistência é levada ao usuário, que decide se é bug ou esperado, porque ali alguns requisitos mudaram a pedido dele.
> - A parte 5 é construída sobre essa base (a branch, ou a `main` depois que ela for juntada), com os componentes de `src/ui/`, os tokens de `src/theme/` e os dois temas. O novo design não muda: nenhum componente volta ao jeito antigo e nenhum componente compartilhado do redesign é alterado para a parte 5 caber.
> - Antes de começar, revisar este plano e as telas da parte 5 contra o redesign. Onde uma tela antiga não bater com o visual novo, desenhar uma tela nova numerada e esperar a escolha do usuário antes de construir.
> - A parte 5 continua parada até o usuário mandar começar.

**Uma migração, a terceira depois da 0.4.0, logo depois da dos locais (parte 4).** Três tabelas novas, só criadas: `place_routines` (um local tem a sua própria lista para uma variação de uma ficha), `place_routine_exercises` (os exercícios dessa lista, em ordem) e `place_planned_sets` (as séries previstas de cada um). Nenhuma coluna é acrescentada e nenhuma linha antiga muda: depois da atualização nenhum local tem lista própria, e toda ficha, em todo local, é a ficha padrão.

**Revisado depois das respostas do usuário (02/12/2026) e das revisões dos planos das partes 2 e 4.** Três respostas mudaram o plano: a tela de um local lista todas as fichas ativas, na ordem da aba Fichas, e só as feitas ali dizem o último treino (tarefas 3 e 10); a frase da oferta do fim do treino diz "esta ficha" (tarefas 5 e 15); o botão amarelo da aba Fichas passa a se chamar "Nova" (tarefa 9). As partes revisadas tiraram daqui: a conversão das cargas previstas ao trocar o tipo de carga (não há mais `convertPlannedLoads`: tarefas 3 e 4); os ajustes do aparelho numa linha por lista, com o local que pode ficar vazio de propósito (tarefas 1, 8, 12, 13 e 14); a linha da última vez, sempre "última vez …" e sem o nome do outro local (tarefa 6); o local marcado na "Conferir o treino", que é o do treino mais recente, também sem local (tarefa 7); a versão, que é a 1.4.0 (tarefa 17). Ver "Respondido pelo usuário em 02/12/2026", no fim.

**Goal:** Construir a parte 5, a última, dos ajustes pedidos depois da 1.0.0 (seção 7 do desenho, "Os locais fora do treino, e a ficha em cada local", com "A ficha diferente num local"; o que a seção 6 diz do padrão mostrado e mudado fora do treino; o último item de "O que muda no banco", a ficha de um local; e as três coisas que a parte 4 deixou para esta: trocar o local na "Conferir o treino" troca a lista para a ficha daquele local, o primeiro passo do número de partida, e a confirmação antes de apagar um local) e liberá-la numa versão nova nos dois celulares.

**Architecture:** As mesmas três camadas. As regras ficam em funções puras com tabela de teste, em `src/domain/routines/placeRoutine.ts`: `listChanges` (o que mudou entre duas listas de exercícios: trocados, tirados, acrescentados, outra ordem, séries mudadas), as três formas de dizer isso (`changesSentence` na oferta do fim do treino, `placeNotice` no aviso da ficha do local, `changeRows` nas linhas da oferta), `sameExerciseList`, `listAfterWorkout` (a lista que "Salvar" grava no fim do treino) e `variationMoves` (para onde vão as listas dos locais quando uma variação da ficha padrão é tirada ou duplicada); `validateExerciseList` sai de `validateRoutine` para valer também na lista de um local; `prefillSet` ganha o passo que a parte 4 deixou marcado (`plannedAtPlace`). O repositório novo é `placeRoutines.ts` (a ficha num local, salvar e voltar ao padrão a lista de um local, as fichas de um local, a oferta e o "Salvar" do fim do treino), com as linhas em `placeRoutineRows.ts`, que `routines.ts` e `places.ts` também usam sem ciclo de importação. As telas novas ficam em `src/features/places/`: "Locais", "Local", "Ficha no local", "Ficha A neste local" e o exercício nela, a seção "Ajustes do aparelho, por local" do cadastro e a folha "Salvar esta ficha para este local?". A tela do exercício da ficha normal e a do local são uma só peça, `PlannedSetsView`, com a caixa dos ajustes do aparelho e o "Salvar". Os ajustes do aparelho são os da parte 4 como ela ficou: uma lista por exercício e local, que num local pode estar vazia de propósito (`ShownSettings.leftEmpty`); nada desta parte decide por conta própria que lista mostrar.

**Tech Stack:** O da 1.0.0: Expo SDK 58, React Native 0.88, Expo Router, TypeScript estrito (`noUncheckedIndexedAccess`), pnpm, expo-sqlite, Drizzle ORM `1.0.0-rc.6` e drizzle-kit `1.0.0-rc.6`, Jest com better-sqlite3 e `@testing-library/react-native` 14, ícones `lucide-react-native` 1.84, `react-native-reorderable-list` (já usada na edição da ficha). Nenhuma dependência nova e nenhum ícone novo: o alfinete (`map-pin`) entra pela parte 4; o lápis (`edit`), a seta (`chevron-down`, `chevron-right`), o `plus`, o `trash` e o `grip` já existem.

**Spec:** [docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md](../specs/2026-12-02-ajustes-depois-da-1.0-design.md), seção 7 inteira, seção 6 ("O padrão"), seção 5 (os três pontos que a parte 4 deixou) e "O que muda no banco" ("decidido" foi dito pelo usuário; "proposta" é construída como está escrita). Tela: `telas/40-locais`, quadros 1 a 4 (a aba Fichas, os locais, um local aberto, a ficha num local), 5 e 6 (os ajustes de um exercício pela ficha de um local, para ver e editando), 7 e 12 (os ajustes no cadastro do exercício, com o padrão), 13 a 18 (a ficha num local, mudar só ali, o exercício com ajustes, séries e peso, a caixa dos ajustes, a ficha normal com o padrão, o aviso depois de mudar) e 19 (a oferta no fim do treino). Os quadros 8 a 11 são da parte 4. Onde uma tela discorda do texto, vale o texto. As respostas do usuário às perguntas deste plano (seção "Respondido pelo usuário em 02/12/2026", no fim) já estão na seção 7 do desenho e valem sobre o que o plano propunha antes delas e sobre a tela; em particular, o quadro 3 não é construído como está ("Fichas feitas aqui", só as fichas feitas ali) e a frase do quadro 19 diz "esta ficha", não "a Ficha A".

Consequências para esta parte, decididas pelo orquestrador:

- **Esta parte parte do ramo com as partes 1, 2 e 4 inteiras.** Ela usa a tabela `places`, os ajustes do aparelho, o local do treino, a folha do local, a folha dos ajustes e a última vez no mesmo local da parte 4 (a regra; na tela a linha é sempre "última vez …"), e o tipo de carga da parte 2 (o tipo do exercício e de cada série, e `convertLoad`; trocar o tipo não converte nenhuma carga prevista). A parte 3 pode estar junta ou não: nada desta parte depende dela nem toca nos arquivos dela.
- **A lista de um local é por variação e é inteira.** Uma linha de `place_routines` diz "este local tem a sua própria lista para esta variação desta ficha"; sem linha, o local acompanha a ficha padrão. Salvar uma lista igual à da ficha padrão apaga a do local (ele volta a acompanhar); mudar a ficha padrão nunca apaga a lista de um local, mesmo que as duas fiquem iguais.
- **Nada disto aparece na tela de registrar série** ("mas não nessa tela, é claro"): a tela do treino só ganha o número de partida da ficha do local (tarefa 6), que já vem pela carga prevista copiada ao começar.

## Global Constraints

- Plataforma: só Android (Samsung Galaxy S23 e Redmi Note 15 Pro 5G). Tudo local: nenhuma chamada de rede.
- **Os celulares têm dados reais e esta parte muda o banco.** Nenhuma migração existente (`drizzle/20261130185123_great_puff_adder`, `20261201015513_workouts`, `20261201105230_planning`, `20261201141032_variation_names`, `20261201151152_timed_sets`, a `drizzle/<timestamp>_load_type` (da parte 2, tarefa 1) e a `drizzle/<timestamp>_places` (da parte 4, tarefa 1)) é editada ou renomeada. A tarefa 1 gera UMA migração nova com `pnpm exec drizzle-kit generate --name place_routines`, e o SQL gerado só pode ter `CREATE TABLE` e `CREATE INDEX`/`CREATE UNIQUE INDEX`: nenhum `ALTER TABLE`, nenhuma recriação de tabela. O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando. Os testes de atualização semeiam o banco antigo só com SQL cru (`src/db/testing/legacySeed.ts`): o Drizzle escreve todas as colunas do `schema.ts` em cada INSERT, então `seedDatabase`, `saveTestRoutine` e os repositórios só rodam depois da migração completa. Depois da tarefa 1, nenhuma outra tarefa toca em `drizzle/` nem em `src/db/schema.ts`.
- Repositório público: nenhum dado pessoal, chave ou dado real de treino no git. `.superpowers/`, `android/` e `dist/` ficam fora. Nos testes, os locais têm os nomes inventados do desenho ("Smart Fit Centro", "Bluefit Savassi") e os exercícios são os do banco semeado.
- Interface em português do Brasil, com vírgula decimal; código inteiro em inglês (identificadores, comentários, nomes de testes, mensagens de commit).
- Tema escuro único; nenhuma cor escrita à mão fora de `src/theme/tokens.ts`. Ícones só por `src/ui/Icon.tsx`. Fontes Barlow e Barlow Condensed.
- Todo erro passa por `reportError`; nenhum `catch` vazio. Toasts: sucesso `toast.show`, aviso `toast.warn` (azul), erro por `reportError`. Toda gravação disparada por uma tela passa por `useAttempt(SCREEN)` de `src/errors/useAttempt.ts`. Leitura que falha passa por `reportError` com a tela e a ação.
- Títulos de treino e de ficha só por `workoutTitle`, `workoutShortTitle` e `variationMention` (`src/domain/workouts/titles.ts`); o rótulo de uma variação só por `variationLabel` / `automaticVariationLabel` / `draftVariationLabels` (`src/domain/routines/recurrence.ts`). O nome de um local só por junção (`placeNames`, `listPlaces`, `getPlace`), nunca copiado; "sem local" só por `placeLabel` (da parte 4, tarefa 2).
- **Só série de trabalho conta**: a regra de exercício feito existe numa só função, `isExerciseDone` (`src/domain/workouts/progress.ts`), e não muda. Nada nesta parte conta séries ou trabalho.
- **A ficha num local tem um lugar só.** A ficha como ela é num local só por `getRoutineDraftAt` (tarefa 3); o que mudou entre duas listas só por `listChanges` (tarefa 2); gravar a lista de um local só por `savePlaceVariation` (tarefa 3). A lista de um local nunca entra em `routine_versions`, em `RoutineListItem` (grupos, rótulos, contagem de treinos), em `listRoutinesUsingExercise` ("Usado em" do cadastro) nem no Hoje ou no calendário, que continuam mostrando a ficha padrão.
- **A carga prevista de uma lista de local é como a da ficha padrão** (decidido pelo usuário na parte 2): um número que ninguém converte e que vale no tipo que o exercício tem quando é lido. Trocar o tipo de carga de um exercício (`setExerciseLoadType` ou `saveExercise`, da parte 2, tarefa 3) não toca em `place_planned_sets`, como não toca em `planned_sets`; não existe `convertPlannedLoads`. `convertLoad` entra nesta parte só em `listAfterWorkout` (as séries feitas de um exercício novo, anotadas no tipo de cada série, viram cargas previstas no tipo do exercício).
- **Os ajustes do aparelho são os da parte 4** (`machine_settings`: uma linha por exercício e local, ou local nulo para o padrão, com a lista num texto JSON; a lista vazia de um local é o local deixado vazio de propósito, que não mostra nada, nem o padrão; o padrão nunca é guardado vazio). O que mostrar é sempre `shownSettings` / `getMachineSettings` (`{ settings, fromDefault, leftEmpty }`), e o que gravar, `saveMachineSettings`; esta parte só lê a lista inteira de cada linha (tarefa 14) e nunca escreve em `machine_settings` por conta própria.
- **Nada desta parte se apoia no que a parte 4 decidiu para as análises**: a análise de um treino compara com a vez anterior no mesmo local, e a fileira de locais da evolução tem só os locais do período; nenhuma tarefa daqui lê uma das duas.
- **Nenhuma folha desta parte abre sobre o pé da tela de registrar série.** Se uma vier a abrir, ela entra no `overFoot` de `LogSetScreen` (hoje `menuOpen || measureOpen || skipAsked || endAsked`, mais o `settingsOpen` da parte 4, tarefa 14, e o `loadTypeOpen` da parte 2, tarefa 9), que vai para o `covered` do `LogSetFoot`, com o seu teste em `describe('after a sheet or a question over the foot closes')` de `LogSetScreen.test.tsx`. A folha da oferta (tarefa 15) abre sobre o treino encerrado, não sobre o pé.
- Campos novos nos tipos: opcionais onde uma tela ou um teste monta à mão (`PrefillInput.plannedAtPlace?`, `ListItem.sets?`, o `variationOrigins?` de `saveRoutine`, os props novos de `PlacePicker`, `NewPlaceSheet`, `MachineSettingsSheet` e `HeaderButton`, o `leftEmpty?` de `SettingsValues`), com a ausência dita no comentário de cada um.
- Componentes novos não escrevem `JSX.Element` no tipo de volta (não há namespace `JSX` global): onde este plano escreve um tipo de volta, é `ReactElement`, importado como tipo de `'react'`.
- TypeScript estrito, sem `any`. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit: o gancho `.husky/pre-commit` roda os quatro; nunca `--no-verify`.
- Escreva o teste primeiro e veja falhar antes de implementar.
- Outros agentes trabalham nesta mesma cópia: **commit só pelos caminhos da tarefa** (`git add <arquivo> <arquivo> ...`), nunca `git add -A`, `git add .` ou uma pasta inteira; nada de `git stash`, `git reset` ou troca de ramo.
- Telas em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha, sem testes; testes ao lado do arquivo testado; repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()`.
- Datas em testes por componentes locais (`new Date(2026, 10, 26, 18, 20)`), nunca por texto ISO em UTC. Um treino por dia: testes que fazem vários treinos usam dias diferentes.
- Os trechos de teste são esboços: cada teste listado precisa de asserções reais que correspondam ao nome (`await render(...)` / `await renderWithProviders(...)` / `await renderHook(...)` no `@testing-library/react-native` 14). Com `noUncheckedIndexedAccess`, `draft.variations[1]` é `VariationDraft | undefined` e precisa de `?.` ou de uma checagem.
- Fixtures: `seededDb()`, `saveTestRoutine(db, overrides)` (por padrão "Ficha A", descanso 60 s, duas variações: A1 com 'Leg press 45°', 'Remada curvada com barra', 'Puxada alta pela frente' e 'Rosca direta com barra', A2 com 'Agachamento livre'), `routineDraft`, `exerciseDraft`, `exerciseId`, `warmupSet` (20 kg × 12), `workSet` (80 kg × 10) de `src/testing/routineFixtures.ts`; `startTestWorkout` (com `placeId` (da parte 4, tarefa 3), e lendo a lista do local, tarefa 3 desta) e `launchTestPastWorkout` de `src/testing/workoutFixtures.ts`; `finishTestWorkout` de `src/testing/analysisFixtures.ts`; `legacySeed` de `src/db/testing/legacySeed.ts` e `rowCounts`, `tableNames` de `src/db/testing/tables.ts`; `startWorkout`, `completeSet`, `getWorkout`, `getActiveWorkout`, `replaceWorkoutExercise`, `setExerciseSkipped` de `src/db/repositories/workouts.ts`; `finishWorkout` de `src/db/repositories/workoutLifecycle.ts`; `createPlace`, `setWorkoutPlace`, `listPlaces` (da parte 4, tarefa 3); `saveMachineSettings`, `getMachineSettings` (da parte 4, tarefa 4); `setExerciseLoadType` (da parte 2, tarefa 3); `savePlaceVariation` (tarefa 3), que é como os testes desta parte dão a um local a sua lista; `renderWithProviders` de `src/testing/renderWithProviders.tsx`; `deliverPickedIds` de `src/features/exercises/pickerResult.ts`; `expectWarning` de `src/testing/toastAssertions.ts`; `listErrors` de `src/errors/errorLog.ts`. As telas mocam `expo-router` como `PlannedSetsScreen.test.tsx` faz (`useRouter`, `useLocalSearchParams`, e `useFocusEffect` quando a tela o usa).
- Nenhuma dependência nova.
- **Leia cada arquivo no HEAD antes de mudar** e não confie nos números de linha: `routines.ts`, `useRoutineEditor.ts`, `PlannedSetsScreen.tsx`, `PlannedSetRow.tsx`, `routineDraftOps.ts`, `ExerciseForm.tsx`, `useReviewDraft.ts`, `ReviewWorkoutScreen.tsx`, `prefill.ts`, `useLogSet.ts`, `WorkoutDetailScreen.tsx`, `LogSetScreen.test.tsx`, `WorkoutTopBar.test.tsx` e `OptionSheet.tsx` foram mudados pelas partes 1, 2 e 4, e `places.ts`, `machineSettings.ts`, `PlacePicker.tsx`, `NewPlaceSheet.tsx` e `MachineSettingsSheet.tsx` nasceram na parte 4. Onde uma linha deste plano diz "(da parte N, tarefa M)", o nome vem do plano daquela parte (`2026-12-02-fit-track-parte-2-tipo-de-carga.md`, `2026-12-02-fit-track-parte-4-locais-no-treino.md`, os dois revisados depois das respostas do usuário); confira no código antes de usar.

## Review Focus

1. **A atualização por cima dos dados reais.** Um banco da versão da parte 4 (com locais, treinos com local e ajustes do aparelho) abre com as três tabelas novas vazias, as mesmas contagens em toda tabela antiga e as fichas, os locais, os treinos e os ajustes como estavam; toda ficha, em todo local, é lida igual à ficha padrão, e a "Conferir o treino" em qualquer local mostra a mesma lista de antes. Testes na tarefa 1 (`placeRoutinesSchema.test.ts`) e na tarefa 3 (`getRoutineDraftAt` sem lista própria é `getRoutineDraft`); prova no emulador na tarefa 17.
2. **Uma ficha de local que vaza ou que some.** Mudar a ficha num local não mexe na ficha padrão, nos outros locais, na versão nem no histórico; mudar a ficha padrão chega aos locais que a acompanham e não aos que têm a sua; tirar uma variação leva as listas dela, e as listas das variações seguintes continuam na variação certa; duplicar uma variação ou uma ficha não copia listas; arquivar mantém; trocar o tipo de carga de um exercício não muda as cargas previstas das listas dos locais (como não muda as da ficha); apagar um local leva as listas e os ajustes dele, e só depois da confirmação. Testes nas tarefas 3, 4 e 10.
3. **A oferta do fim do treino.** Aparece só ao encerrar um treino em andamento que tem local e cuja lista de exercícios ficou diferente da lista com que ele começou (trocado, tirado, acrescentado ou em outra ordem); não aparece por um exercício pulado, por séries a mais ou a menos nem por cargas diferentes, nem ao abrir um treino antigo; "Agora não" não grava nada; "Salvar" mantém as séries previstas dos exercícios que já estavam e dá a um exercício novo as séries como foram feitas, no tipo de carga do exercício. Testes nas tarefas 2, 5 e 15.
4. **O número de partida e a lista da "Conferir o treino".** No primeiro treino num local, a carga prevista da lista própria do local vem antes da última vez em outro lugar, e a última vez no mesmo local vem antes das duas; sem lista própria, a ordem da parte 4 não muda; a linha do cartão continua "última vez …", sem seta e sem o nome do outro local, mesmo quando o número veio da lista do local. A "Conferir o treino" abre na lista do local do treino mais recente (nenhum, se ele foi sem local); trocar o local mostra a lista daquele local e começa a lista de novo só quando a lista mostrada muda; a vez da variação é a mesma em qualquer local. Testes nas tarefas 6 e 7.
5. **"Salvar" na tela do exercício da ficha, e o padrão fora do treino.** Na ficha normal, "Salvar" grava a ficha na hora e volta (uma versão nova), e numa ficha nunca salva só volta, com os ajustes do aparelho gravados mesmo assim; na ficha de um local, grava só a lista daquele local; a caixa dos ajustes muda o padrão na ficha normal e a lista do local na ficha do local, e num local deixado vazio de propósito não mostra o padrão; mudar o padrão pelo cadastro do exercício não mexe nos locais que já têm os seus, nem nos deixados vazios. Testes nas tarefas 8, 12, 13 e 14.

---

## File Structure

```text
drizzle/<timestamp>_place_routines/          migração gerada: place_routines, place_routine_exercises, place_planned_sets (tarefa 1)
drizzle/migrations.js                        regenerado (tarefa 1)
src/db/schema.ts                             + placeRoutines, placeRoutineExercises, placePlannedSets (tarefa 1)
src/db/placeRoutinesSchema.test.ts           a prova da atualização (tarefa 1, novo)
src/db/*Schema.test.ts                       as contagens depois de migrar tudo ganham as três tabelas novas (tarefa 1)
src/domain/routines/placeRoutine.ts          listChanges, changesSentence, placeNotice, changeRows, sameExerciseList, listAfterWorkout, variationMoves (tarefa 2, novo, puro)
src/domain/routines/validate.ts              validateExerciseList, que validateRoutine passa a usar (tarefa 2)
src/domain/places.ts                         + workoutCountLine (tarefa 2)
src/db/repositories/placeRoutineRows.ts      as linhas das listas dos locais: ler, gravar, mover, apagar (tarefa 3, novo)
src/db/repositories/placeRoutines.ts         getRoutineDraftAt, hasPlaceVariation, savePlaceVariation, resetPlaceVariation, listPlaceRoutines (tarefa 3, novo); placeRoutineOffer, saveWorkoutListAtPlace (tarefa 5)
src/db/repositories/routines.ts              exporta fitToMeasures (tarefa 3); saveRoutine com variationOrigins, deleteRoutine com as listas (tarefa 4)
src/testing/workoutFixtures.ts               startTestWorkout lê a lista do local (tarefa 3)
src/db/repositories/places.ts                + getPlace; deletePlace leva as listas (tarefa 4)
src/features/routines/useRoutineEditor.ts    a origem de cada variação vai para saveRoutine (tarefa 4)
src/domain/workouts/prefill.ts               PrefillInput.plannedAtPlace (tarefa 6)
src/features/workout/useLogSet.ts            lê se a lista do treino é a do local (tarefa 6)
src/features/workout/useReviewDraft.ts       a lista do local na "Conferir o treino", selectPlace troca a lista (tarefa 7)
src/ui/HeaderButton.tsx                      + variant 'outline' (tarefa 8)
src/features/places/PlacePicker.tsx          + title, subtitle, withoutPlace (tarefa 8)
src/features/places/NewPlaceSheet.tsx        + title, message, initialName, onDelete (tarefa 8)
src/features/places/MachineSettingsSheet.tsx + opensOnFields (tarefa 8)
src/features/places/PlaceChip.tsx            o alfinete e o nome numa pílula, com a seta quando troca (tarefa 8, novo)
src/features/places/SettingsBox.tsx          SettingsValues e a caixa dos ajustes com o lápis (tarefa 8, novo)
src/features/routines/RoutineListScreen.tsx  o botão "Locais"; "Nova ficha" vira "Nova" (tarefa 9)
src/features/places/PlacesScreen.tsx         "Locais" (tarefa 9, novo)
app/places/index.tsx                         rota (tarefa 9, novo)
src/features/places/PlaceScreen.tsx          "Local": nome, as fichas ativas, trocar o nome, apagar (tarefa 10, novo)
app/places/[id]/index.tsx                    rota (tarefa 10, novo)
src/features/places/usePlaceRoutine.ts       a ficha num local, lida ao ganhar o foco (tarefa 11, novo)
src/features/places/PlaceRoutineScreen.tsx   "Ficha no local" (tarefa 11, novo)
app/places/[id]/routine/[routineId].tsx      rota (tarefa 11, novo)
src/features/routines/PlannedSetsView.tsx    a tela do exercício da ficha, com a caixa dos ajustes e "Salvar" (tarefa 12, novo)
src/features/routines/PlannedSetsScreen.tsx  usa a PlannedSetsView; "Salvar" grava a ficha (tarefa 12)
src/features/places/usePlaceRoutineEditor.ts a lista de um local sendo mudada (tarefa 13, novo)
src/features/places/PlaceRoutineEditorContext.tsx  o provedor do rascunho (tarefa 13, novo)
src/features/places/PlaceRoutineEditorLayout.tsx   o layout das duas telas de mudar (tarefa 13, novo)
src/features/places/PlaceRoutineEditorScreen.tsx   "Ficha A neste local" (tarefa 13, novo)
src/features/places/PlaceExerciseScreen.tsx  o exercício na ficha do local (tarefa 13, novo)
app/place-routine/[placeId]/[routineId]/[variation]/_layout.tsx, index.tsx, exercise/[itemId].tsx  rotas (tarefa 13, novas)
src/db/repositories/machineSettings.ts       + listExerciseSettings, a lista de cada linha (tarefa 14)
src/features/places/useExerciseSettings.ts   os ajustes de um exercício por local (tarefa 14, novo)
src/features/places/ExerciseSettingsSection.tsx  "Ajustes do aparelho, por local" (tarefa 14, novo)
src/features/exercises/ExerciseForm.tsx      a seção, no fim do formulário (tarefa 14)
src/features/places/PlaceRoutineOfferSheet.tsx  "Salvar esta ficha para este local?" (tarefa 15, novo)
src/features/workout/useFinishWorkout.ts     abre o treino encerrado com a oferta (tarefa 15)
src/features/workout/WorkoutScreen.tsx       passa a oferta ao treino encerrado (tarefa 15)
src/features/workout/WorkoutDetailScreen.tsx a folha da oferta (tarefa 15)
docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md  o que o plano decidiu (tarefa 16)
```

Ordem e grupos. Cada grupo roda em sequência, na ordem numérica, cada tarefa partindo do commit da anterior; grupos diferentes não tocam os mesmos arquivos e podem rodar em cópias de trabalho paralelas (fora da pasta do repositório, como em 02/12/2026), juntadas no ramo antes da tarefa 16.

- **Grupo A, o banco, as regras e os repositórios:** tarefas 1, 3, 4 e 5, em sequência. A **tarefa 2** (puras) pode rodar em paralelo com a 1; a 3 consome `validateExerciseList` e `sameExerciseList` dela, a 4 consome `variationMoves`, a 5 consome `listChanges` e `listAfterWorkout`. Nenhuma tarefa do grupo toca em `exercises.ts`.
- **Tarefa 8** (as peças de tela: o botão contornado, os props novos das três folhas da parte 4, a pílula do local e a caixa dos ajustes) a qualquer momento, em paralelo com o grupo A: ela só depende da parte 4.
- **Grupo B, o número de partida:** tarefa 6, depois da 3. Só `prefill.ts`, `useLogSet.ts` e os testes deles.
- **Grupo C, a "Conferir o treino":** tarefa 7, depois da 3.
- **Grupo D, a lista dos locais:** tarefa 9, depois da 2 e da 8.
- **Grupo E, um local aberto:** tarefa 10, depois da 4 e da 8.
- **Grupo F, a ficha num local:** tarefa 11, depois da 4 (`getPlace`) e da 8.
- **Grupo G, as telas do exercício da ficha e a mudança num local:** tarefas 12 e 13, em sequência; a 12 depois da 8, a 13 depois da 12 e da 4 (`getPlace`). A 12 mexe em `PlannedSetsScreen.tsx` e cria `PlannedSetsView.tsx`; a 13 só cria arquivos.
- **Grupo H, o cadastro do exercício:** tarefa 14, depois da 8.
- **Grupo I, a oferta do fim do treino:** tarefa 15, depois da 5. Além dos seus arquivos, ela muda um caminho esperado em `WorkoutTopBar.test.tsx` e em `LogSetScreen.test.tsx`, que nenhuma outra tarefa desta parte toca.
- **Tarefa 16** (o desenho registra o que o plano decidiu) depois de todos os grupos juntos; **tarefa 17** (a versão nos celulares) por último, feita pelo orquestrador.

Os quadros da tela 40 e a tarefa que constrói cada um: 1 e 2, tarefa 9; 3, tarefa 10; 4, 5, 6, 13 e 18, tarefa 11 (a folha dos quadros 5 e 6 é a da parte 4); 7 e 12, tarefa 14; 14, 15 e 16, tarefa 13 (a tela do 15 é a `PlannedSetsView` da 12, e o 16 é o `opensOnFields` da 8); 17, tarefa 12; 19, tarefa 15. Os quadros 8 a 11 são da parte 4.

---

### Task 1: As tabelas da ficha de um local

Desenho, "O que muda no banco", último item: "a ficha de um local: para uma variação de uma ficha e um local, a lista de exercícios com as séries previstas, quando ela foi alterada"; seção 7: "Qualquer mudança … faz o local passar a ter a sua própria ficha: uma cópia inteira da variação, com todos os exercícios e séries". Procedimento da tarefa 1 da parte 4 (`placesSchema.test.ts`) e da tarefa que criou `absences` (`planningSchema.test.ts`).

**Files:**

- Modify: `src/db/schema.ts`; os testes de atualização que comparam `rowCounts` depois de migrar tudo: `src/db/planningSchema.test.ts`, `src/db/variationNamesSchema.test.ts`, `src/db/timedSetsSchema.test.ts`, `src/db/loadTypeSchema.test.ts` (da parte 2, tarefa 1) e `src/db/placesSchema.test.ts` (da parte 4, tarefa 1): cada objeto esperado ganha `place_routines: 0, place_routine_exercises: 0, place_planned_sets: 0` (`toEqual(before)` vira `toEqual({ ...before, place_routines: 0, place_routine_exercises: 0, place_planned_sets: 0 })`, e os que já espalham `before` ganham as três chaves)
- Create: `drizzle/<timestamp>_place_routines/` (gerado), `drizzle/migrations.js` regenerado
- Test: `src/db/placeRoutinesSchema.test.ts`

**Interfaces:**

- Consumes: `migrateWithForeignKeysOff` de `src/db/migrate.ts`; `legacySeed`, `rowCounts`, `tableNames`; `places`, `machineSettings`, `workouts.placeId` (da parte 4, tarefa 1).
- Produces:

```ts
// schema.ts — at the end, after machineSettings (da parte 4, tarefa 1)
/**
 * A place's own list of exercises for one variation of a routine, once the list was changed for that
 * place. Without a row the place follows the routine's variation.
 */
export const placeRoutines = sqliteTable(
  'place_routines',
  {
    ...entityColumns,
    placeId: text('place_id')
      .notNull()
      .references(() => places.id),
    routineId: text('routine_id')
      .notNull()
      .references(() => routines.id),
    /** Zero-based position of the routine variation this list stands for at the place. */
    variationPosition: integer('variation_position').notNull(),
  },
  (table) => [
    uniqueIndex('place_routines_place_routine_variation_unique').on(
      table.placeId,
      table.routineId,
      table.variationPosition,
    ),
    index('place_routines_routine_id_idx').on(table.routineId),
  ],
);

/** One exercise of a place's own list, like routine_exercises. */
export const placeRoutineExercises = sqliteTable(
  'place_routine_exercises',
  {
    ...entityColumns,
    placeRoutineId: text('place_routine_id')
      .notNull()
      .references(() => placeRoutines.id),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    position: integer('position').notNull(),
  },
  (table) => [
    index('place_routine_exercises_place_routine_id_idx').on(table.placeRoutineId),
    index('place_routine_exercises_exercise_id_idx').on(table.exerciseId),
  ],
);

/** One planned set of an exercise of a place's own list, like planned_sets. */
export const placePlannedSets = sqliteTable(
  'place_planned_sets',
  {
    ...entityColumns,
    placeRoutineExerciseId: text('place_routine_exercise_id')
      .notNull()
      .references(() => placeRoutineExercises.id),
    kind: text('kind', { enum: ['warmup', 'work'] }).notNull(),
    position: integer('position').notNull(),
    /** Load in grams, in the exercise's load type, as in planned_sets; null when not planned. */
    loadGrams: integer('load_grams'),
    reps: integer('reps'),
    /** Planned seconds of a timed set; null for a repetitions one. */
    seconds: integer('seconds'),
  },
  (table) => [
    index('place_planned_sets_place_routine_exercise_id_idx').on(table.placeRoutineExerciseId),
    check('place_planned_sets_kind_check', sql`${table.kind} in ('warmup', 'work')`),
  ],
);
```

Regras:

- Sem `ON DELETE CASCADE`, como toda chave do esquema. As listas de um local são apagadas pelos repositórios (tarefas 3 e 4): ao voltar ao padrão, ao tirar uma variação da ficha, ao apagar a ficha nunca usada e ao apagar o local.
- A variação é guardada pela posição, e não pelo id de `routine_variations`: `saveRoutine` apaga e recria as variações a cada versão (`deleteChildren` / `insertChildren`), e um id ficaria órfão. Quem muda as posições das variações (tirar, duplicar) move as listas junto (tarefa 4).
- O `CHECK` nasce com a tabela (é `CREATE TABLE`, não `ALTER TABLE`).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// src/db/placeRoutinesSchema.test.ts — same pattern as src/db/placesSchema.test.ts (da parte 4, tarefa 1):
// OLD_MIGRATIONS = the seven folders before this one: the five of timedSetsSchema.test.ts, the '<timestamp>_load_type'
// folder of part 2 and the '<timestamp>_places' folder of part 4 (read their exact names in drizzle/ and write them
// out), copied to a temp folder with fs.mkdtempSync + cpSync, applied with migrateWithForeignKeysOff; then the whole
// drizzle/ folder.
it('adds the three empty tables and changes no row of the routines, the places or the workouts'); // Review Focus 1
// old migrations → tableNames(db) has none of 'place_routines', 'place_routine_exercises', 'place_planned_sets';
// legacySeed(db); with raw SQL in the columns of part 4: places 'p1' ('Smart Fit Centro', 'smart fit centro') and
// 'p2' ('Bluefit Savassi', 'bluefit savassi'), the seeded workout put at 'p1' (UPDATE workouts SET place_id = 'p1'),
// and machine_settings rows (id, created_at, updated_at, exercise_id, place_id, settings), one per list, for one
// seeded exercise: place_id null with settings '[{"name":"Altura do banco","value":"4"}]', 'p1' with
// '[{"name":"Altura do banco","value":"6"},{"name":"Encosto","value":"3"}]' and 'p2' with '[]' (left empty); rowCounts → the rows of routines, routine_variations, routine_exercises, planned_sets, places,
// machine_settings and workouts (every column) → migrate all → rowCounts equal { ...before, place_routines: 0,
// place_routine_exercises: 0, place_planned_sets: 0 }; the rows of those seven tables equal (the settings texts
// byte for byte, the '[]' included); __drizzle_migrations
// has one row per folder; PRAGMA foreign_key_check is []
it('stores a place\'s own list of a variation, once per place, routine and variation');
// after the full migration (seededDb, saveTestRoutine, createPlace): insert a place_routines row (place, routine,
// variation 0), a place_routine_exercises row for 'Remada curvada com barra' and a place_planned_sets row (work, 0,
// 40_000, 10, null) → read back as written; a second place_routines row for the same place, routine and variation
// throws (unique); one for variation 1 passes; a place_routine_exercises row with exerciseId 'missing' throws (foreign
// key); a place_planned_sets row with kind 'other' throws (check)
```

O banco antigo é semeado só por `legacySeed` e por SQL cru. A contagem "uma migração por pasta" já está em `src/db/migrate.test.ts`: não se escreve outra.

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/placeRoutinesSchema.test.ts`. Expected: FAIL (as tabelas não existem depois de migrar tudo).

- [ ] **Step 3: Declarar e gerar** — as três tabelas em `schema.ts`; `pnpm exec drizzle-kit generate --name place_routines`. Conferir que o SQL gerado tem só três `CREATE TABLE` e os cinco índices (um único), nenhum `ALTER TABLE` nem recriação de tabela, e que `drizzle/migrations.js` importa a pasta nova depois da `_places`. Acertar as contagens dos outros testes de atualização.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm typecheck && pnpm lint && pnpm format:check`, e `git status --short drizzle src/db`. Expected: PASS; o `git status` mostra só a pasta nova (não rastreada), `drizzle/migrations.js`, `src/db/schema.ts` e os testes de `src/db/`, e nenhuma pasta antiga de `drizzle/` alterada.

- [ ] **Step 5: Commit**

```bash
git add src/db/schema.ts src/db/placeRoutinesSchema.test.ts src/db/planningSchema.test.ts src/db/variationNamesSchema.test.ts src/db/timedSetsSchema.test.ts src/db/loadTypeSchema.test.ts src/db/placesSchema.test.ts drizzle/migrations.js drizzle/<timestamp>_place_routines
git commit -m "feat: add the tables of a place's own routine list"
```

### Task 2: As regras da ficha num local

Desenho, seção 7: "A ficha mostra o aviso 'Diferente do padrão neste local', com o que mudou"; "se ele ficou diferente da ficha (exercício trocado, tirado, acrescentado ou em outra ordem), o app oferece 'Salvar esta ficha para este local?', mostrando o que mudou"; "Um exercício pulado não conta como tirado. Séries a mais ou a menos e cargas diferentes não disparam a oferta. Salvando, os exercícios que já estavam na ficha mantêm as suas séries previstas, e um exercício novo entra com as séries como foram feitas no treino"; "Apagar uma variação da ficha padrão apaga também as listas dela nos locais"; seção 5: "com o número de treinos e a data do último". Tela 40, quadros 2 e 3 ("12 treinos · último em 30/11"), 18 ("Diferente do padrão neste local: 1 exercício trocado, 1 tirado.") e 19 ("Neste treino você trocou 1 exercício e tirou 1."; "Trocado", "Supino articulado → Supino na máquina convergente"; "Tirado", "Crucifixo na máquina"). Só funções puras: nenhum banco, nenhuma tela.

**Files:**

- Create: `src/domain/routines/placeRoutine.ts`
- Modify: `src/domain/routines/validate.ts` (`validateExerciseList` sai de dentro de `validateRoutine`, que passa a chamá-la, com as mesmas mensagens), `src/domain/places.ts` (da parte 4, tarefa 2)
- Test: `src/domain/routines/placeRoutine.test.ts`, `src/domain/routines/validate.test.ts`, `src/domain/places.test.ts`

**Interfaces:**

- Consumes: `RoutineExerciseDraft` (com `loadType?` (da parte 2, tarefa 3)) e `SetDraft` (`src/domain/routines/types.ts`); `WorkoutExercise` (`defaultMeasure`, `defaultLoadType` (da parte 2, tarefa 2)), `WorkoutSet` (`loadType` (da parte 2, tarefa 2)); `isDone` de `src/domain/workouts/progress.ts`; `convertLoad` (da parte 2, tarefa 2); `formatIsoDayMonth` de `src/domain/dates.ts`.
- Produces:

```ts
// src/domain/routines/placeRoutine.ts
/** One exercise of a list as the comparison needs it. Without `sets`, the sets are not compared. */
export type ListItem = { exerciseId: string; exerciseName: string; sets?: readonly SetDraft[] };
/** What changed from a base list to the current one. Names, never ids, so the screens can say them. */
export type ListChanges = {
  /** Removed and added exercises paired in order: what "Trocar exercício" leaves behind. */
  swapped: { from: string; to: string }[];
  /** Removed exercises left after the pairing, in the order of the base. */
  removed: string[];
  /** Added exercises left after the pairing, in the order of the current list. */
  added: string[];
  /** The exercises in both lists are in another order. */
  reordered: boolean;
  /** Exercises in both lists, both with `sets`, whose planned sets differ. */
  setsChanged: number;
};
export function listChanges(base: readonly ListItem[], current: readonly ListItem[]): ListChanges;
/** An exercise swapped, removed, added or moved: what makes the end of a workout offer to save. */
export function hasListChange(changes: ListChanges): boolean;
/** Any change, the planned sets too: what makes a place's list different from the routine's. */
export function hasAnyChange(changes: ListChanges): boolean;
/** The sentence of the offer: "Neste treino você trocou 1 exercício e tirou 1." */
export function changesSentence(changes: ListChanges): string;
/** The notice of a place's own list: the bold lead and the rest of the sentence. */
export function placeNotice(changes: ListChanges): { lead: string; rest: string };
export type ChangeRow = { label: string; value: string };
/** The rows of the offer: "Trocado", "Tirado", "Acrescentado", "Ordem". */
export function changeRows(changes: ListChanges): ChangeRow[];
/** Same exercises in the same order with the same planned sets (kind, load, reps, seconds). */
export function sameExerciseList(
  a: readonly RoutineExerciseDraft[],
  b: readonly RoutineExerciseDraft[],
): boolean;
/**
 * The list "Salvar" keeps for the place at the end of a workout: the workout's exercises in their
 * order (skipped ones too); one already in `base` keeps its entry there, planned sets included; a
 * new one gets its done sets as planned sets, written in the exercise's load type, or, with none
 * done, its sets with their planned values.
 */
export function listAfterWorkout(
  base: readonly RoutineExerciseDraft[],
  workout: readonly WorkoutExercise[],
): RoutineExerciseDraft[];
/**
 * Where the stored variations go when a routine is saved: `origins[i]` is the stored position the
 * variation now at `i` came from (null: new, as a duplicate). `moves` leaves out the ones that stay.
 */
export function variationMoves(
  origins: readonly (number | null)[],
  storedCount: number,
): { moves: { from: number; to: number }[]; dropped: number[] };

// validate.ts
/**
 * The errors of the exercises of one list: none, an exercise without sets, a planned time out of the
 * limits. `variationLabel` null: the messages of a routine with one variation ("A ficha está sem exercícios.").
 */
export function validateExerciseList(
  exercises: readonly RoutineExerciseDraft[],
  variationLabel: string | null,
): ValidationError[];

// places.ts (da parte 4, tarefa 2)
/** "12 treinos · último em 30/11", "1 treino · último em 24/11"; "nenhum treino" with none (the list of places only). */
export function workoutCountLine(count: number, lastWorkoutDate: string | null): string;
```

Regras:

- `listChanges`: para cada exercício da base, em ordem, o primeiro da lista atual com o mesmo `exerciseId` ainda sem par é o par dele (o mesmo exercício duas vezes conta duas). Sem par na base: tirado; sem par na atual: acrescentado. Os tirados e os acrescentados que sobram são pareados em ordem como trocados (o primeiro tirado com o primeiro acrescentado), e o que ainda sobra fica tirado ou acrescentado. `reordered`: as posições na lista atual dos pares, lidas na ordem da base, não são crescentes. `setsChanged`: os pares em que os dois lados têm `sets` e as listas de `[kind, loadGrams, reps, seconds ?? null]` diferem.
- `changesSentence`: as partes, nesta ordem, `trocou N`, `tirou N`, `acrescentou N` (as que têm algo), a primeira com o substantivo (`1 exercício`, `2 exercícios`), e por último `mudou a ordem` (sozinha: `mudou a ordem dos exercícios`); juntas por vírgula e " e " antes da última; `` `Neste treino você ${partes}.` ``. As séries não entram.
- `placeNotice`: com `hasAnyChange`, `{ lead: 'Diferente do padrão', rest: ' neste local: …' }`, onde "…" são, nesta ordem, `N trocado(s)`, `N tirado(s)`, `N acrescentado(s)` (a primeira com o substantivo: `1 exercício trocado`, `2 exercícios tirados`), `ordem mudada` e `séries mudadas em N exercício(s)`, juntas por vírgula e terminadas em ponto. Sem mudança (a ficha padrão ficou igual à do local depois de mudada): `{ lead: 'Ficha própria', rest: ' neste local, igual à ficha padrão por enquanto.' }`.
- `changeRows`: uma linha por troca (`{ label: 'Trocado', value: 'A → B' }`), por tirado (`'Tirado'`), por acrescentado (`'Acrescentado'`), e `{ label: 'Ordem', value: 'mudada' }` quando `reordered`.
- `listAfterWorkout`: o par entre a base e o treino é o de `listChanges`. Um exercício novo vira `{ exerciseId, exerciseName, groupName, measure: defaultMeasure, loadType: defaultLoadType, sets }`; cada série feita (`isDone`) vira `{ kind, loadGrams: convertLoad(loadGrams, set.loadType, defaultLoadType) (nula continua nula), reps, seconds }`; sem série feita, cada série vira o mesmo com `plannedLoadGrams` (como está: a carga prevista nunca é convertida, da parte 2, tarefa 7), `plannedReps`, `plannedSeconds`.
- `variationMoves`: `dropped` são as posições de `0` a `storedCount - 1` que não estão em `origins`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// placeRoutine.test.ts — `item(name, sets?)` builds a ListItem whose exerciseId is the name
const frame19Base = ['Supino articulado', 'Crucifixo na máquina', 'Desenvolvimento', 'Elevação lateral', 'Tríceps na polia'].map((n) => item(n));
const frame19Done = ['Supino na máquina convergente', 'Desenvolvimento', 'Elevação lateral', 'Tríceps na polia'].map((n) => item(n));
expect(listChanges(frame19Base, frame19Done)).toEqual({
  swapped: [{ from: 'Supino articulado', to: 'Supino na máquina convergente' }],
  removed: ['Crucifixo na máquina'],
  added: [],
  reordered: false,
  setsChanged: 0,
}); // frames 18 and 19
it('finds no change in the same list'); // every field empty, hasAnyChange false
it('finds a new order of the same exercises'); // [A, B, C] → [A, C, B]: reordered true, nothing else; Review Focus 3
it('finds an added exercise'); // [A, B] → [A, B, Y]: added ['Y']
it('counts the same exercise twice as two'); // [A, A, B] → [A, B]: removed ['A']
it('counts different planned sets only when both sides have them'); // Review Focus 3
// [A with workSet] → [A with { ...workSet, loadGrams: 70_000 }]: setsChanged 1, hasListChange false, hasAnyChange true;
// the same without `sets` on one side: setsChanged 0
it.each([
  [{ swapped: 1, removed: 1 }, 'Neste treino você trocou 1 exercício e tirou 1.'], // frame 19
  [{ added: 2 }, 'Neste treino você acrescentou 2 exercícios.'],
  [{ removed: 1, reordered: true }, 'Neste treino você tirou 1 exercício e mudou a ordem.'],
  [{ swapped: 2, removed: 1, added: 1 }, 'Neste treino você trocou 2 exercícios, tirou 1 e acrescentou 1.'],
  [{ reordered: true }, 'Neste treino você mudou a ordem dos exercícios.'],
] as const)('says %j as %s', (shape, text) => {
  expect(changesSentence(changesOf(shape))).toBe(text); // changesOf: a ListChanges with that many placeholder names
});
expect(placeNotice(changesOf({ swapped: 1, removed: 1 }))).toEqual({
  lead: 'Diferente do padrão',
  rest: ' neste local: 1 exercício trocado, 1 tirado.',
}); // frame 18
expect(placeNotice(changesOf({ removed: 2, reordered: true, setsChanged: 1 })).rest).toBe(
  ' neste local: 2 exercícios tirados, ordem mudada, séries mudadas em 1 exercício.',
);
expect(placeNotice(changesOf({}))).toEqual({
  lead: 'Ficha própria',
  rest: ' neste local, igual à ficha padrão por enquanto.',
});
expect(changeRows(listChanges(frame19Base, frame19Done))).toEqual([
  { label: 'Trocado', value: 'Supino articulado → Supino na máquina convergente' },
  { label: 'Tirado', value: 'Crucifixo na máquina' },
]); // frame 19
it('adds a row for an added exercise and one for the order');
it('tells the same list from one with another load, another set or another order'); // sameExerciseList
// listAfterWorkout — workout exercises built with the file's own helper (WorkoutExercise with sets)
it('keeps the planned sets of the exercises already in the list, whatever was done'); // Review Focus 3: base A with
// [warmupSet, workSet]; the workout's A with three done sets of 70 kg → A keeps [warmupSet, workSet]
it('gives a new exercise its done sets as planned sets, in the order of the workout');
it('writes a new exercise\'s done load in the exercise\'s load type'); // (da parte 2, tarefa 2): a set done 20_000
// 'per_side' of an exercise whose defaultLoadType is 'total' → loadGrams 40_000
it('gives a new exercise with no done set its sets as planned'); // plannedLoadGrams 50_000, plannedReps 12
it('keeps a skipped exercise of the list where it stands'); // Review Focus 3
it.each([
  [[0, 1, 2], 3, { moves: [], dropped: [] }],
  [[1, 2], 3, { moves: [{ from: 1, to: 0 }, { from: 2, to: 1 }], dropped: [0] }], // the first variation removed
  [[0, null, 1], 2, { moves: [{ from: 1, to: 2 }], dropped: [] }], // the first one duplicated
  [[0], 2, { moves: [], dropped: [1] }],
] as const)('moves %j of %i stored variations as %j', (origins, count, expected) => {
  expect(variationMoves(origins, count)).toEqual(expected);
});

// validate.test.ts — every existing test passes unchanged
expect(validateExerciseList([], null)).toEqual([{ field: 'variations', message: 'A ficha está sem exercícios.' }]);
expect(validateExerciseList([], 'A1')).toEqual([{ field: 'variations', message: 'A variação A1 está sem exercícios.' }]);
it('reports an exercise without sets and a planned time out of the limits'); // 'Leg press 45° está sem séries.'

// places.test.ts
expect(workoutCountLine(12, '2026-11-30')).toBe('12 treinos · último em 30/11'); // frame 2
expect(workoutCountLine(1, '2026-11-24')).toBe('1 treino · último em 24/11');
expect(workoutCountLine(0, null)).toBe('nenhum treino');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/routines src/domain/places.test.ts`. Expected: FAIL (o módulo e as duas funções não existem).

- [ ] **Step 3: Implementar** `placeRoutine.ts`, `validateExerciseList` (e `validateRoutine` chamando-a por variação, com `labels[index]` ou `null` quando a ficha tem uma variação só) e `workoutCountLine`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/routines/placeRoutine.ts src/domain/routines/placeRoutine.test.ts src/domain/routines/validate.ts src/domain/routines/validate.test.ts src/domain/places.ts src/domain/places.test.ts
git commit -m "feat: add the rules of a place's own routine list"
```

### Task 3: O repositório da ficha num local

Desenho, seção 7: "A princípio as fichas são as mesmas em qualquer local"; "Tudo vale só para aquele local"; "uma cópia inteira da variação, com todos os exercícios e séries, e não só o que mudou"; "Os outros locais continuam acompanhando a ficha padrão"; "Um local aberto mostra todas as fichas ativas, na mesma ordem da aba Fichas; as que já tiveram treino ali dizem o dia do último treino ali, e as outras não têm data" (decidido pelo usuário em 02/12/2026); "As mudanças na ficha de um local não entram no histórico de alterações da ficha"; seção 3: "Trocar o tipo de um exercício … nunca converte as cargas previstas nas fichas" (decidido pelo usuário em 02/12/2026).

**Files:**

- Create: `src/db/repositories/placeRoutineRows.ts`, `src/db/repositories/placeRoutines.ts`
- Modify: `src/db/repositories/routines.ts` (só `export` em `fitToMeasures`), `src/testing/workoutFixtures.ts` (`startTestWorkout` lê `getRoutineDraftAt(db, routineId, opts.placeId ?? null)` no lugar de `getRoutineDraft`; sem lista própria do local é a mesma lista, então nenhum teste da parte 4 muda)
- Test: `src/db/repositories/placeRoutines.test.ts`

**Interfaces:**

- Consumes: `placeRoutines`, `placeRoutineExercises`, `placePlannedSets` (tarefa 1); `validateExerciseList`, `sameExerciseList` (tarefa 2); `getRoutineDraft`, `fitToMeasures` (que lê também o tipo de carga, da parte 2, tarefa 3), `listRoutines` de `routines.ts`; `places`, `workouts.placeId` (da parte 4, tarefa 1); `createPlace`, `setWorkoutPlace` (da parte 4, tarefa 3); `setExerciseLoadType` (da parte 2, tarefa 3, nos testes); `newId`; `ValidationError`.
- Produces:

```ts
// placeRoutineRows.ts — the rows only; imports the schema and nothing from routines.ts, places.ts or exercises.ts
/** A place's own lists of a routine, by variation position, with each exercise's name, group, measure and load type now. */
export function readPlaceLists(db: Db, routineId: string, placeId: string): Map<number, RoutineExerciseDraft[]>;
/** Replaces the list of (place, routine, variation position): its row and the rows under it. */
export function writePlaceList(
  db: Db,
  input: { placeId: string; routineId: string; variationPosition: number; exercises: readonly RoutineExerciseDraft[] },
  now: number,
): void;
/** The ids of the place_routines rows of a routine, of a place, or of one variation of a routine at a place. */
export function placeListIds(
  db: Db,
  where: { routineId?: string; placeId?: string; variationPosition?: number },
): string[];
/** Deletes those place_routines rows and the rows under them, children first. */
export function deletePlaceLists(db: Db, ids: readonly string[]): void;
/** Moves the lists of a routine to new variation positions (in two passes: the unique index). */
export function movePlaceLists(db: Db, routineId: string, moves: readonly { from: number; to: number }[], now: number): void;

// placeRoutines.ts
/** A routine as it is at a place: each variation the place changed has the place's own list. */
export type RoutineAtPlace = {
  draft: RoutineDraft;
  /** By variation: true where the list is the place's own; all false without place. */
  own: boolean[];
};
/** Null for an unknown routine. `placeId` null: the routine itself. Error for an unknown place. */
export function getRoutineDraftAt(db: Db, routineId: string, placeId: string | null): RoutineAtPlace | null;
/** Whether the place has a list of its own for that variation; false without place. */
export function hasPlaceVariation(
  db: Db,
  input: { routineId: string; variationIndex: number; placeId: string | null },
): boolean;
/**
 * Saves the list of one variation at a place, all or nothing, as the place's own (a whole copy). A list
 * equal to the routine's variation (sameExerciseList, after fitToMeasures) deletes the place's own
 * instead: the place follows the routine again. Says whether the place has its own list now.
 * ValidationError from validateExerciseList; Error for an unknown routine, variation or place.
 * Never touches the routine, its version or its history.
 */
export function savePlaceVariation(
  db: Db,
  input: { routineId: string; placeId: string; variationIndex: number; exercises: readonly RoutineExerciseDraft[] },
  now?: number,
): { own: boolean };
/** "Voltar ao padrão": deletes the place's own list of that variation; nothing when it has none. */
export function resetPlaceVariation(
  db: Db,
  input: { routineId: string; placeId: string; variationIndex: number },
): void;
export type PlaceRoutineItem = {
  routineId: string;
  routineName: string;
  /** Ended workouts (completed or not) of the routine at the place; 0 for one never done there. */
  workoutCount: number;
  /** yyyy-mm-dd of the latest of them; null when none. */
  lastWorkoutDate: string | null;
};
/**
 * Every active routine, in the order of the Fichas tab (listRoutines: sortOrder, then creation),
 * each with its ended workouts at the place. Error for an unknown place.
 */
export function listPlaceRoutines(db: Db, placeId: string): PlaceRoutineItem[];
// routines.ts
export function fitToMeasures(draft: RoutineDraft, db: Db): RoutineDraft; // unchanged, now exported
```

Regras:

- `getRoutineDraftAt`: lê `getRoutineDraft(db, routineId)`, troca as `exercises` de cada variação que tem lista do local pela lista lida em `readPlaceLists`, e passa o resultado por `fitToMeasures` (a medida e o tipo de carga de cada exercício como estão agora, como na ficha padrão). Uma lista de uma posição que a ficha não tem mais não aparece (não deveria existir: a tarefa 4 a apaga).
- `savePlaceVariation` valida com `validateExerciseList(exercises, rótulo da variação ou null)`, passa a lista por `fitToMeasures`, compara com a variação da ficha padrão por `sameExerciseList` e, numa transação, apaga a lista do local (igual) ou a substitui por `writePlaceList` (diferente). Os nomes, grupos e medidas das `exercises` recebidas não são gravados: vêm sempre do exercício.
- `listPlaceRoutines` (decidido pelo usuário: todas as fichas, na ordem da aba Fichas): as fichas de `listRoutines(db)`, na mesma ordem, cada uma com a contagem e a data do último treino encerrado dela naquele local, numa consulta só agrupada por ficha (nenhuma consulta por ficha). Não lista fichas arquivadas (decidido pelo orquestrador, como a aba Fichas). Ter ou não lista própria ali não muda nada na lista nem na ordem.
- A carga prevista de uma lista de local é lida como está gravada: trocar o tipo de carga do exercício não a converte (decidido pelo usuário na parte 2), e `fitToMeasures` só põe a medida e o tipo atuais em cada exercício, sem tocar nas cargas.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// placeRoutines.test.ts — seededDb(), saveTestRoutine(db) ("Ficha A", A1 and A2), createPlace 'Smart Fit Centro' (A)
// and 'Bluefit Savassi' (B); the A1 list with 'Leg press 45°' swapped for 'Agachamento livre' and 'Rosca direta com
// barra' removed is `changedA1`
it('reads a routine at a place without a list of its own as the routine itself'); // Review Focus 1:
// getRoutineDraftAt(db, id, A) → draft toEqual getRoutineDraft(db, id)?.draft, own [false, false]; placeId null the same
it('reads the place\'s own list in its variation, leaving the other variation as the routine\'s');
// savePlaceVariation(A, 0, changedA1) → at A: variation 0 is changedA1 (names and groups read), own [true, false],
// variation 1 the routine's; at B and without place: the routine's
it('saves a whole copy of the list, never touching the routine, its version or its history'); // Review Focus 2:
// getRoutineDraft unchanged; routines.currentVersion and the count of routine_versions unchanged
it('keeps the list of one place away from another place'); // Review Focus 2
it('saves a list equal to the routine\'s as no list of its own'); // { own: false }; a place that had one loses it
it('refuses a list without exercises or with an exercise without sets, writing nothing');
// ValidationError 'A variação A1 está sem exercícios.' (two variations); 'Leg press 45°, na variação A1, está sem séries.'
it('throws for an unknown routine, variation or place, writing nothing');
it('goes back to the routine with resetPlaceVariation, and changes nothing when there was no list');
it('reads the measure and the load type of each exercise of a place\'s list as they are now');
// saveExercise(... measure 'time') on an exercise of the list → its planned reps read null; (da parte 2, tarefa 3)
// setExerciseLoadType → loadType read 'per_side'
it('leaves the planned loads of a place\'s list as they are when the load type changes'); // Review Focus 2:
// A's own A1 plans 'Remada curvada com barra' 20 kg (warm-up) and 80 kg → setExerciseLoadType(…, 'per_side') →
// at A loadGrams still 20_000 and 80_000, loadType 'per_side'; the routine's own still 20_000 and 80_000; the
// updatedAt of every place_planned_sets row unchanged
it('tells whether a place has a list of its own for a variation'); // true at A variation 0; false at B, at A
// variation 1 and without place
it('lists every active routine in the order of the routines tab, with its workouts at the place');
// saveTestRoutine "Ficha A", then "Ficha B", then "Ficha C" (created in that order); "Ficha A" with two ended
// workouts at A (20/11 and 25/11) and one at B; "Ficha B" with one ended workout at A on 30/11 (the latest there);
// "Ficha C" never done at A, with a list of its own at A; an archived routine with a workout at A; a workout in
// progress at A does not count → at A: names ['Ficha A', 'Ficha B', 'Ficha C'] (equal to listRoutines(db)'s, not by
// date), counts [2, 1, 0], dates ['2026-11-25', '2026-11-30', null]; at B: the same three names, counts [1, 0, 0]
it('lists the active routines at a place never trained, all without workouts'); // a new place → every active
// routine, counts all 0, dates all null; no active routine → []
it('throws for an unknown place');
it('starts a test workout from the place\'s own list'); // startTestWorkout(db, { routineId, placeId: A }) →
// getWorkout(...)?.exercises names are changedA1's
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/placeRoutines.test.ts`. Expected: FAIL (o módulo não existe).

- [ ] **Step 3: Implementar** `placeRoutineRows.ts`, `placeRoutines.ts`, o `export` de `fitToMeasures` e a leitura da lista do local em `startTestWorkout`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/placeRoutineRows.ts src/db/repositories/placeRoutines.ts src/db/repositories/placeRoutines.test.ts src/db/repositories/routines.ts src/testing/workoutFixtures.ts
git commit -m "feat: read and save a place's own routine list"
```

### Task 4: As listas dos locais acompanham a ficha e o local

Desenho, seção 7: "Um local que foi alterado guarda a sua própria lista de exercícios e deixa de acompanhar as mudanças da ficha padrão … Os outros locais continuam acompanhando a ficha padrão"; "Apagar uma variação da ficha padrão apaga também as listas dela nos locais; arquivar a ficha arquiva tudo junto"; seção 5: "Os ajustes e a ficha daquele local somem com ele". O tipo de carga não entra aqui: trocá-lo não mexe em nenhuma carga prevista (tarefa 3).

**Files:**

- Modify: `src/db/repositories/routines.ts` (`saveRoutine`, `deleteRoutine`), `src/db/repositories/places.ts` (da parte 4, tarefa 3: `deletePlace`, e `getPlace` novo), `src/features/routines/useRoutineEditor.ts`
- Test: `src/db/repositories/routines.test.ts`, `src/db/repositories/places.test.ts`, `src/features/routines/useRoutineEditor.test.tsx`

**Interfaces:**

- Consumes: `placeListIds`, `deletePlaceLists`, `movePlaceLists` (tarefa 3); `savePlaceVariation`, `getRoutineDraftAt` (tarefa 3, nos testes); `variationMoves` (tarefa 2); `PlaceListItem`, `listPlaces`, `deletePlace`, `createPlace` (da parte 4, tarefa 3); `saveMachineSettings`, `getMachineSettings` (da parte 4, tarefa 4, nos testes).
- Produces:

```ts
// routines.ts
export function saveRoutine(
  db: Db,
  input: {
    id?: string;
    draft: RoutineDraft;
    /**
     * For each variation of the draft, the stored position it came from; null for a new one (a
     * duplicate). Absent: each variation stays where it is, and stored ones past the end are gone.
     */
    variationOrigins?: readonly (number | null)[];
  },
  now?: number,
): { id: string; version: number; changed: boolean };
// places.ts (da parte 4, tarefa 3)
/** One place with its counts, as listPlaces gives it; null for an unknown id. */
export function getPlace(db: Db, id: string): PlaceListItem | null;
```

Regras:

- `saveRoutine`, só quando grava uma versão nova (`changed: true`), na mesma transação: `variationMoves(variationOrigins ?? identidade, número de variações gravadas)`, a identidade sendo `i < gravadas ? i : null`; as listas das posições de `dropped` são apagadas e as outras movidas (`movePlaceLists`). O conteúdo das listas dos locais nunca muda aqui, mesmo que fique igual ao da ficha padrão. Um `variationOrigins` de outro tamanho que o rascunho: `Error`, nada gravado.
- `deleteRoutine` apaga as listas da ficha (`placeListIds({ routineId })`) antes de `deleteChildren`. `duplicateRoutine` não copia listas; `archiveRoutine` e `unarchiveRoutine` não mexem nelas.
- `deletePlace`, na transação que a parte 4 escreveu (os treinos ficam sem local, as linhas de `machine_settings` do local, cheias ou vazias, são apagadas), apaga também `placeListIds({ placeId })` antes da linha de `places`.
- `useRoutineEditor`: o estado ganha `variationOrigins: (number | null)[]`, que nasce `[0, 1, …]` ao carregar (vazio numa ficha nova, `[null]` com a variação vazia de `newRoutineDraft`); `duplicateVariation` põe `null` logo depois da selecionada; `removeVariation` tira a da posição; `save` passa `variationOrigins` a `saveRoutine` e, salvo, volta à identidade do número de variações salvas. Nada disso aparece no `RoutineEditor` nem muda `dirty`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// routines.test.ts — createPlace (da parte 4, tarefa 3) A and B; savePlaceVariation (tarefa 3)
it('lets the places that follow the routine see a change of it, and keeps the lists of the others'); // Review Focus 2
// A has its own A1; saveRoutine with A1 changed → at B the new A1; at A its own A1 as before
it('keeps a place\'s own list even when the routine becomes equal to it'); // getRoutineDraftAt(…, A).own[0] true
it('drops the lists of a removed variation and moves the lists of the later ones'); // Review Focus 2
// a routine with three variations, A with a list for variation 0 and for variation 2 → save without variation 0,
// variationOrigins [1, 2] → A has a list only for variation 1, the one that was at 2
it('moves the lists after a duplicated variation and gives the copy none'); // origins [0, null, 1]
it('reads absent variationOrigins as each variation staying where it is'); // one variation less at the end drops its lists
it('throws for variationOrigins of another length, writing nothing');
it('deletes the lists of the places with a never-used routine');
it('copies no list when a routine is duplicated, and keeps them through archive and unarchive');
// places.test.ts
it('deletes the lists of a deleted place, and only them'); // Review Focus 2: B's lists and the routine unchanged;
// A's machine settings (one list, one left empty '[]' by saveMachineSettings with nothing) gone, B's and the
// default's as they were
it('gives a place with its counts, and null for an unknown id'); // getPlace
// useRoutineEditor.test.tsx
it('saves the origin of each variation, so a removed one takes its place lists along'); // a place list on variation 1
// of a routine with three → removeVariation(0) → save → the list is on variation 0
it('gives a duplicated variation no place list'); // duplicateVariation on variation 0 → save → the list of variation 1
// is on variation 2
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories src/features/routines/useRoutineEditor.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** o remanejo em `saveRoutine`, as listas em `deleteRoutine` e `deletePlace`, `getPlace` e as origens no editor.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/routines.ts src/db/repositories/routines.test.ts src/db/repositories/places.ts src/db/repositories/places.test.ts src/features/routines/useRoutineEditor.ts src/features/routines/useRoutineEditor.test.tsx
git commit -m "feat: keep the places' routine lists in step with the routine and the place"
```

### Task 5: A oferta do fim do treino, no repositório

Desenho, seção 7: "No fim de um treino feito num local, se ele ficou diferente da ficha (exercício trocado, tirado, acrescentado ou em outra ordem), o app oferece 'Salvar esta ficha para este local?'"; "só para um treino em andamento que tenha local … A comparação é entre os exercícios do treino, na ordem em que ficaram, e a ficha mostrada ao começar (a do local, ou a padrão). Um exercício pulado não conta como tirado. Séries a mais ou a menos e cargas diferentes não disparam a oferta. Salvando, os exercícios que já estavam na ficha mantêm as suas séries previstas, e um exercício novo entra com as séries como foram feitas no treino". O "só ao encerrar" é da tela (tarefa 15); aqui, o que oferecer e o que gravar.

**Files:**

- Modify: `src/db/repositories/placeRoutines.ts`
- Test: `src/db/repositories/placeRoutines.offer.test.ts`

**Interfaces:**

- Consumes: `listChanges`, `hasListChange`, `listAfterWorkout`, `ListChanges` (tarefa 2); `getRoutineDraftAt`, `savePlaceVariation` (tarefa 3); `getWorkout`, `Workout.placeId`, `Workout.placeName` (da parte 4, tarefa 3).
- Produces:

```ts
// placeRoutines.ts
export type PlaceRoutineOffer = {
  placeName: string;
  /** Exercises only: setsChanged is always 0, sets and loads never make an offer. */
  changes: ListChanges;
};
/**
 * What the end of the workout offers to save for its place: null when the workout has no place, is
 * in progress, its routine or variation is gone, or its exercises (skipped ones too, in their order)
 * have no list change against the list it started from: the place's own list as it is now, else the
 * routine's variation.
 */
export function placeRoutineOffer(db: Db, workoutId: string): PlaceRoutineOffer | null;
/**
 * "Salvar": the place's own list of the variation becomes listAfterWorkout(the list it started from,
 * the workout's exercises), through savePlaceVariation. Error when there is nothing to offer.
 */
export function saveWorkoutListAtPlace(db: Db, workoutId: string, now?: number): void;
```

Regras:

- A comparação passa a `listChanges` só `{ exerciseId, exerciseName }` de cada lado: as séries nunca entram (um `WorkoutSet` cabe em `SetDraft` pelo formato, e seria comparado sem querer).
- A lista "com que começou" é lida agora, e não guardada ao começar: a lista de um local só muda pelas telas dos locais, fora do treino.
- A oferta não leva o nome da ficha: a frase diz "esta ficha" (decidido pelo usuário, tarefa 15).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// placeRoutines.offer.test.ts — "Ficha A" (saveTestRoutine), createPlace 'Bluefit Savassi' (B); workouts started with
// startWorkout(db, { routineId, variationIndex: 0, placeId: B, exercises }) with the list as the review left it, one set
// done (completeSet), then finishWorkout; one workout per day
it('offers nothing for a workout without place, one in progress, or one done as its list'); // Review Focus 3
it('offers the swap and the removal of a workout at a place, by name'); // started with 'Leg press 45°' swapped for
// 'Agachamento livre' (originalExerciseId set) and 'Rosca direta com barra' left out → { placeName: 'Bluefit Savassi',
// changes: { swapped: [{ from: 'Leg press 45°', to: 'Agachamento livre' }], removed: ['Rosca direta
// com barra'], added: [], reordered: false, setsChanged: 0 } }
it('offers an added exercise and a new order');
it('counts a skipped exercise as still in the list, and ignores extra sets and other loads'); // Review Focus 3:
// setExerciseSkipped on one, a set added and another load on another → null
it('compares with the place\'s own list when it has one'); // savePlaceVariation(B, 0, the swapped list) before the
// workout; a workout done as that list → null
it('offers nothing when the variation of the workout is gone'); // the routine saved with one variation, workout on 1
it('saves the list of the workout for the place, keeping the planned sets of the exercises already there');
// Review Focus 3: getRoutineDraftAt(…, B).draft.variations[0] → 'Remada curvada com barra' with the routine's planned
// sets; 'Agachamento livre' (new) with its done sets as planned
it('leaves the routine and the other places as they were after saving'); // getRoutineDraft unchanged; version unchanged
it('throws when saving a workout with nothing to offer');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/placeRoutines.offer.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar** `placeRoutineOffer` e `saveWorkoutListAtPlace`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/placeRoutines.ts src/db/repositories/placeRoutines.offer.test.ts
git commit -m "feat: work out what the end of a workout offers to save for its place"
```

### Task 6: O número de partida pela ficha do local

Desenho, seção 5: "O número de partida vem, nesta ordem: da carga prevista na ficha própria daquele local, se ele tiver uma; da última vez em qualquer lugar; e só então da carga prevista na ficha padrão". A parte 4 construiu o segundo e o terceiro passos e deixou o lugar do primeiro marcado em `prefillSet` pelo comentário `// Part 5: the planned load of the place's own routine comes here, before the last time elsewhere.` (da parte 4, tarefa 6). A carga prevista de uma série por fazer é a que o treino copiou ao começar, da lista mostrada na "Conferir o treino": a do local, quando ele tem a sua (tarefa 7). Falta só dizer ao `prefillSet` que ela é a do local.

**Files:**

- Modify: `src/domain/workouts/prefill.ts`, `src/features/workout/useLogSet.ts`
- Test: `src/domain/workouts/prefill.test.ts`, `src/features/workout/useLogSet.test.tsx`

**Interfaces:**

- Consumes: `PrefillInput.lastElsewhere` (um `LastTime | null`), o passo de outro lugar em `resolve` e em `prefillSeconds`, `lastTimeLine` com `lead` `'here' | 'elsewhere'` (da parte 4, tarefa 6); `lastRead` com `elsewhere` (o próprio `LastTime`, sem nome de local), `workout.placeId` (da parte 4, tarefa 12); `hasPlaceVariation`, `savePlaceVariation` (tarefa 3); `createPlace`, `setWorkoutPlace` (da parte 4, tarefa 3).
- Produces:

```ts
// prefill.ts — PrefillInput
/**
 * The planned values come from the place's own list of the routine: with nothing from the last times
 * here, they count before the last time elsewhere. Absent: false (the routine's own plan, the last step).
 */
plannedAtPlace?: boolean;
```

Regras:

- `resolve`, no lugar do comentário da parte 4 (que sai): `plannedAtPlace` e `plannedNow !== null` → `{ value: plannedNow, from: 'plan' }`. A ordem fica: a previsão mudou desde a mesma variação aqui → a mesma variação aqui → qualquer ficha aqui → **a carga prevista do local** → a última vez em outro lugar (só sem `lastAnywhere`) → a carga prevista → a série anterior de hoje. As repetições seguem o mesmo `resolve`.
- `prefillSeconds`: `timedSeconds(lastSameVariation) ?? timedSeconds(lastAnywhere) ?? (plannedAtPlace ? planned.seconds : null) ?? (lastAnywhere === null ? timedSeconds(lastElsewhere) : null) ?? planned.seconds`.
- `useLogSet`: `lastRead` lê também `plannedAtPlace: hasPlaceVariation(db, { routineId: workout.routineId, variationIndex: workout.variationIndex, placeId: workout.placeId })`, junto com `getLastTimes` e com as mesmas dependências (trocar o local do treino lê de novo), e o `PrefillInput` o recebe. A linha não muda: continua a da parte 4, sempre "última vez …" (decidido pelo usuário na parte 4); no primeiro treino num local, a referência de outro lugar aparece sem seta e sem o nome do outro local ("última vez 70 kg × 8") mesmo quando o número veio da ficha do local, e "Comparar com a última vez" continua fora do menu.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// prefill.test.ts — with the file's own builders of LastTime and WorkoutSet
it('starts a first workout at a place from the planned load of the place\'s list, before the last time elsewhere');
// Review Focus 4: plannedAtPlace true, planned 50_000 × 12, lastAnywhere null, lastElsewhere done 70_000 × 8 →
// { loadGrams: 50_000, reps: 12 }
it('keeps the last time here before the planned load of the place'); // lastAnywhere done 60_000 × 10 → 60_000
it('goes on to the last time elsewhere when the place\'s list plans nothing'); // planned nulls → 70_000 × 8
it('keeps the order of part 4 when the plan is the routine\'s'); // plannedAtPlace false or absent → 70_000 × 8
it('opens the time pad on the time the place plans before the time done elsewhere'); // prefillSeconds

// useLogSet.test.tsx — the file's helpers; places by createPlace, the earlier workout placed by setWorkoutPlace
it('fills the first set at a place from the place\'s own list, before the last time elsewhere'); // Review Focus 4
// an earlier workout at Smart Fit with 70 kg on work 1; Bluefit with its own A1 planning 50 kg (savePlaceVariation);
// the current workout at Bluefit started from that list → loadGrams 50_000; lastTime.lastText 'última vez 70 kg × 8'
// and lastTime.diffs [] (part 4's reference, no arrow, no place name: lastText contains neither 'Smart' nor 'aqui')
it('fills from the last time elsewhere when the place follows the routine'); // no own list → 70_000, the same
// line 'última vez 70 kg × 8' with diffs []
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/workouts/prefill.test.ts src/features/workout/useLogSet.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** o passo em `resolve` e em `prefillSeconds` e a leitura em `useLogSet`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/workouts/prefill.ts src/domain/workouts/prefill.test.ts src/features/workout/useLogSet.ts src/features/workout/useLogSet.test.tsx
git commit -m "feat: start a set from the planned load of the place's own routine list"
```

### Task 7: A lista do local na "Conferir o treino"

Desenho, seção 7: "Ao começar um treino num local, a 'Conferir o treino' mostra a ficha daquele local, se ele tiver a sua"; seção 5: "Trocar o local na 'Conferir o treino' troca na hora a lista mostrada para a ficha daquele local, se ele tiver a sua; o que já tinha sido mexido naquela tela (ordem, exercícios) volta ao começo"; "A vez da variação continua sendo uma só, da ficha, qualquer que seja o local". A parte 4 deixou `selectPlace` só trocando o local, com um comentário para esta parte (da parte 4, tarefa 8).

**Files:**

- Modify: `src/features/workout/useReviewDraft.ts`
- Test: `src/features/workout/useReviewDraft.test.ts`, `src/features/workout/ReviewWorkoutScreen.test.tsx`

**Interfaces:**

- Consumes: `Review.place`, `selectPlace`, a primeira leitura (da parte 4, tarefa 8); `lastUsedPlace`, que dá o local do treino mais recente e `null` quando ele foi sem local, `createPlace`, `setWorkoutPlace` (da parte 4, tarefa 3); `getRoutineDraftAt` (tarefa 3); `sameExerciseList` (tarefa 2); `savePlaceVariation` (tarefa 3, nos testes); `PlacePicker` na tela (da parte 4, tarefas 7 e 8).
- Produces: nada novo em `ReviewDraftApi`; `selectPlace` muda de efeito (comentário dele atualizado):

```ts
/**
 * Changes the place. When the list shown changes with it (the new place, or the old one, has a list of
 * its own for the variation), the list starts over from the new one; otherwise the list stays as changed.
 */
selectPlace(place: Place | null): void;
```

Regras:

- `openRoutine` ganha o local: `openRoutine(db, routineId, date, placeId)` lê `getRoutineDraftAt(db, routineId, placeId)` no lugar de `getRoutineDraft`, e o `draft` de `Opened` passa a ser a ficha naquele local (`selectVariation` continua usando `current.draft`, então outra variação também vem do local). A primeira leitura lê `lastUsedPlace` antes de `openRoutine` e abre a ficha nesse local; quando o treino mais recente foi sem local, `lastUsedPlace` é `null` e a lista é a da ficha padrão, mesmo que um treino anterior tenha sido num local com lista própria (decidido pelo usuário na parte 4). `selectRoutine` abre a outra ficha no local escolhido. `nextIndex` e `variationIndex` não dependem do local.
- `selectPlace`: lê a ficha no novo local; se `sameExerciseList(lista base de agora, lista base nova)`, guarda o novo `draft` e mantém `list`; senão, `list = reviewExercises(novo draft, variationIndex)`. Uma leitura que falha é relatada (`SCREEN`, 'trocar local') e nada muda.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useReviewDraft.test.ts — places by createPlace; the most recent workout at Bluefit (setWorkoutPlace); Bluefit with its
// own A1 (savePlaceVariation, 'Leg press 45°' swapped for 'Agachamento livre')
it('opens on the list of the place of the most recent workout, when it has its own'); // Review Focus 4
it('opens on the routine\'s list when the most recent workout was without place'); // Review Focus 4: a workout at
// Bluefit on 20/11, then one without place on 22/11 → place null, the list is the routine's ('Leg press 45°' first)
it('switches to the list of the place chosen, starting the list over'); // remove an exercise, selectPlace(Bluefit) →
// list is Bluefit's whole list
it('goes back to the routine\'s list when "Sem local" is chosen from a place with its own');
it('keeps the list as changed when both places follow the routine'); // part 4's test keeps passing
it('keeps the variation and its turn whatever the place'); // variationIndex and nextIndex unchanged
it('opens another variation of the routine at the place chosen'); // selectVariation(1) at a place with its own A2
// ReviewWorkoutScreen.test.tsx
it('shows the place\'s own list and starts the workout with it'); // pick Bluefit in the sheet → the rows show
// 'Agachamento livre' first; Iniciar treino → getActiveWorkout(db)?.exercises names in that order and placeId Bluefit's
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/useReviewDraft.test.ts src/features/workout/ReviewWorkoutScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** a leitura no local e a nova `selectPlace`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/useReviewDraft.ts src/features/workout/useReviewDraft.test.ts src/features/workout/ReviewWorkoutScreen.test.tsx
git commit -m "feat: show the place's own routine list on the review screen"
```

### Task 8: As peças de tela dos locais

Tela 40: o botão "Locais" contornado ao lado de "Nova" (quadro 1, `.v40-btn.o`: borda 1 `#33363A`, texto claro, alfinete); a pílula do local com a seta (quadros 4 e 13, `.v40-place`: altura 34, raio 10, borda 1 `#33363A`, alfinete, nome 13, `⌄`); a caixa dos ajustes (quadros 15 e 17, `.v40-adjbox`: fundo `#0E0F10`, borda `#1F2123`, raio 12, texto 12,5 `#8C9096` com os valores em `#F2F0EA` seminegrito, lápis à direita); a folha dos ajustes aberta direto nos campos ao tocar na caixa (quadro 16, "Como aqui já se está editando, a folha dos ajustes abre direto com os campos"). As três folhas da parte 4 ganham props opcionais para servir fora do treino; sem eles, nada muda.

**Files:**

- Create: `src/features/places/PlaceChip.tsx`, `src/features/places/SettingsBox.tsx`
- Modify: `src/ui/HeaderButton.tsx`, `src/features/places/PlacePicker.tsx`, `src/features/places/NewPlaceSheet.tsx`, `src/features/places/MachineSettingsSheet.tsx` (as três da parte 4, tarefas 7 e 13)
- Test: `src/ui/HeaderButton.test.tsx` (novo), `src/features/places/PlaceChip.test.tsx`, `src/features/places/SettingsBox.test.tsx`, `src/features/places/PlacePicker.test.tsx`, `src/features/places/NewPlaceSheet.test.tsx`, `src/features/places/MachineSettingsSheet.test.tsx`

**Interfaces:**

- Consumes: `PlacePicker`, `NewPlaceSheet` (da parte 4, tarefa 7); `MachineSettingsSheet` (da parte 4, tarefa 13); `MachineSetting`, `ShownSettings` (com `leftEmpty`), `draftsFor` (da parte 4, tarefa 2); `Icon` `map-pin` (da parte 4, tarefa 7), `edit`, `chevron-down`, `trash`.
- Produces:

```ts
// HeaderButton.tsx — new optional prop
/** 'accent' (default): the yellow button; 'outline': the outlined one beside it ("Locais", mockup 40). */
variant?: 'accent' | 'outline';
// PlacePicker.tsx — new optional props
/** Default 'Local do treino'. */
title?: string;
/** Default 'Vem marcado o último local em que você treinou.'; null: none. */
subtitle?: string | null;
/** Default true. False: no "Sem local" (a routine seen at a place), and `onChoose` never gives null. */
withoutPlace?: boolean;
// NewPlaceSheet.tsx — new optional props
/** Default 'Novo local'. */
title?: string;
/** Default 'Só o nome. As fichas, as cargas e os ajustes começam pelo padrão.'; null: none. */
message?: string | null;
/** What the field starts with each time the sheet opens. Default ''. */
initialName?: string;
/** Draws "Apagar local" under the field; the sheet does not close by itself. */
onDelete?: () => void;
// MachineSettingsSheet.tsx — new optional prop
/** Opens on the fields even with settings to show (the box of the routine's exercise screen); "Cancelar" and a save close it. Default false. */
opensOnFields?: boolean;
// PlaceChip.tsx
/** The pin and the place's name in a pill; with `onPress`, the arrow too, as a selector. */
export function PlaceChip(props: { name: string; onPress?: () => void }): ReactElement;
// SettingsBox.tsx
/**
 * "Altura do banco 4 · Encosto 2 · Pegada neutra", each value in the text colour. With none: "nenhum ajuste
 * neste local" for a place left empty on purpose, else "nenhum ajuste anotado".
 */
export function SettingsValues(props: {
  settings: readonly MachineSetting[];
  /** The list is a place's, left empty on purpose (part 4). Absent: false. */
  leftEmpty?: boolean;
}): ReactElement;
/** The box of the routine's exercise screen: what the sheet shows, and the pencil, pressed as a whole. */
export function SettingsBox(props: { shown: ShownSettings; onPress: () => void }): ReactElement;
```

Regras:

- `HeaderButton` `outline`: sem fundo, borda 1 `colors.line2`, ícone e texto em `colors.text`; o resto igual ao de hoje.
- `PlaceChip`: fileira de altura 36 (o mínimo de toque é dado pelo `hitSlop` de 4 em cima e embaixo), `paddingHorizontal` `spacing.md`, raio `radius.md`, borda 1 `colors.line2`, `alignSelf: 'flex-start'`, ícone `map-pin` 14 `colors.textSecondary`, o nome em `label` `colors.text` numa linha, e, com `onPress`, `chevron-down` 14 `colors.textMuted`; com `onPress` é `accessibilityRole="button"` com `accessibilityLabel` `` `Local: ${name}, trocar` ``; sem, `` `Local: ${name}` `` e nenhum papel.
- `SettingsValues`: um `AppText` `caption` `colors.textMuted` com cada ajuste `nome ` + o valor num `AppText` aninhado em `colors.text` `fontFamilies.semiBold`, separados por `' · '`. Lista vazia: `nenhum ajuste neste local` com `leftEmpty`, senão `nenhum ajuste anotado` (os textos de `settingsSummary` da parte 4, tarefa 2, sem texto novo).
- `SettingsBox`: `Pressable` `accessibilityRole="button"`, `accessibilityLabel` `` `Ajustes do aparelho: ${ajustes por vírgula, "Altura do banco 4, Encosto 2"}` ``, ou `'Ajustes do aparelho: nenhum ajuste neste local'` com `shown.leftEmpty`, ou `'Ajustes do aparelho: nenhum ajuste anotado'`; fundo `colors.surface0`, borda 1 `colors.line1`, raio `radius.md`, `padding` `spacing.md`, `SettingsValues` de `shown.settings` com `leftEmpty={shown.leftEmpty}` em `flex: 1`, e o ícone `edit` 16 `colors.textSecondary`. Quem decide o que mostrar é `shownSettings` (parte 4): a caixa só desenha.
- `NewPlaceSheet` com `onDelete`: uma linha `accessibilityRole="button"` "Apagar local", ícone `trash` e texto em `colors.danger`, entre o campo e os botões. A frase do nome repetido e o "Salvar" apagado continuam como na parte 4.
- `MachineSettingsSheet` com `opensOnFields`: a cada `visible` verdadeiro, abre nos campos (`draftsFor(shown)` da parte 4: a lista mostrada, ou, sem nada mostrado, num aparelho sem nada ou num local deixado vazio, "Altura do banco", "Encosto" e a linha de nome próprio); "Cancelar" fecha; um "Salvar" que gravou fecha (não volta ao modo de ver). Sem `opensOnFields`, tudo como a parte 4 deixou (um local deixado vazio abre para ver, com "Nenhum ajuste anotado neste local.").

- [ ] **Step 1: Escrever os testes que falham**

```ts
// HeaderButton.test.tsx
it('draws the accent button by default and the outlined one with variant outline'); // StyleSheet.flatten of the
// button: backgroundColor colors.accent / borderColor colors.line2 with no backgroundColor; the label colour
// PlaceChip.test.tsx
it('reads the place and draws the arrow only when it can be changed'); // 'Local: Smart Fit Centro, trocar' with the
// chevron-down icon; without onPress, 'Local: Smart Fit Centro' and no button
// SettingsBox.test.tsx
it('writes each setting with its value, and "nenhum ajuste anotado" for none'); // 'Altura do banco 4 · Encosto 2 ·
// Pegada neutra' as the text of the line
it('says "nenhum ajuste neste local" for a place left empty'); // SettingsValues leftEmpty with []; SettingsBox with
// shown { settings: [], fromDefault: false, leftEmpty: true } → 'Ajustes do aparelho: nenhum ajuste neste local'
it('opens on a press of the whole box, read with its values'); // 'Ajustes do aparelho: Altura do banco 4, Encosto 2'
// PlacePicker.test.tsx
it('takes another title, no subtitle and no "Sem local" when asked'); // title 'Local', subtitle null,
// withoutPlace false → no 'Sem local' and no 'Vem marcado…'; part 4's tests pass unchanged
// NewPlaceSheet.test.tsx
it('opens with the title, the message and the name given'); // title 'Local', message null, initialName
// 'Smart Fit Centro' → the field shows it each time it opens
it('draws "Apagar local" only with onDelete, and reports its press'); // Review Focus 2
// MachineSettingsSheet.test.tsx
it('opens on the fields when asked, even with settings to show, and closes on "Cancelar"');
it('opens a place left empty on the offered fields when asked'); // shown leftEmpty, opensOnFields → 'Valor de
// Altura do banco', 'Valor de Encosto', empty; no 'Nenhum ajuste anotado neste local.'
it('closes after a save when it opened on the fields'); // Review Focus 5
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/ui/HeaderButton.test.tsx src/features/places`. Expected: FAIL.

- [ ] **Step 3: Implementar** a variante, as duas peças e os props novos das três folhas.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/HeaderButton.tsx src/ui/HeaderButton.test.tsx src/features/places/PlaceChip.tsx src/features/places/PlaceChip.test.tsx src/features/places/SettingsBox.tsx src/features/places/SettingsBox.test.tsx src/features/places/PlacePicker.tsx src/features/places/PlacePicker.test.tsx src/features/places/NewPlaceSheet.tsx src/features/places/NewPlaceSheet.test.tsx src/features/places/MachineSettingsSheet.tsx src/features/places/MachineSettingsSheet.test.tsx
git commit -m "feat: add the place chip, the settings box and the options the place sheets need outside a workout"
```

### Task 9: O botão "Locais" e a lista dos locais

Desenho, seção 7: "A aba Fichas ganha um botão 'Locais' no alto, ao lado de 'Nova'" (decidido); "O botão amarelo da aba Fichas se chama 'Nova', como na tela 40" (decidido pelo usuário em 02/12/2026); "'Locais' lista os locais, com o número de treinos e a data do último, e 'Novo local'" (decidido ao aprovar). Tela 40, quadros 1 (o botão contornado com o alfinete, antes do amarelo "Nova") e 2 (`.v40-li`: alfinete `#8C9096`, o nome 15 médio, embaixo "12 treinos · último em 30/11" 12 `#8C9096`, `›`; borda de baixo `#1F2123`; `.v40-new`: "+ Novo local" em amarelo).

**Files:**

- Create: `src/features/places/PlacesScreen.tsx`, `app/places/index.tsx`
- Modify: `src/features/routines/RoutineListScreen.tsx`
- Test: `src/features/places/PlacesScreen.test.tsx`, `src/features/routines/RoutineListScreen.test.tsx` (o teste que já existe 'opens the editor for a new routine from "Nova ficha"' vira 'opens the editor for a new routine from "Nova"', com `getByRole('button', { name: 'Nova' })`; é o único teste que lê o rótulo do botão)

**Interfaces:**

- Consumes: `HeaderButton` `variant` (tarefa 8); `workoutCountLine` (tarefa 2); `listPlaces`, `createPlace`, `PlaceListItem` (da parte 4, tarefa 3); `NewPlaceSheet` (da parte 4, tarefa 7); `Icon` `map-pin` (da parte 4, tarefa 7); `useAttempt`.
- Produces:

```ts
// PlacesScreen.tsx
/** "Locais": every place with its workouts, and "Novo local". Read again whenever the screen regains focus. */
export default function PlacesScreen(): ReactElement;
// app/places/index.tsx
export { default } from '@/features/places/PlacesScreen';
```

Regras:

- `RoutineListScreen`: o botão amarelo passa a dizer `label="Nova"` (decidido pelo usuário; o mesmo `plus` e o mesmo `router.push('/routines/new')`); no alto, antes dele, `<HeaderButton label="Locais" icon="map-pin" variant="outline" onPress={() => router.push('/places')} />`, os dois numa fileira com `gap: spacing.sm`. O título da tela de uma ficha nova continua "Nova ficha" (`RoutineEditorScreen` e a barra de `PlannedSetsScreen`, com o teste 'starts a new routine empty, … the title "Nova ficha"' de `RoutineEditorScreen.test.tsx`, que não muda): só o botão da lista muda.
- `PlacesScreen` (`SCREEN = 'Locais'`): `TopBar` "Locais" com voltar; uma `FlatList` (`testID="place-list"`) com uma linha por local na ordem de `listPlaces`: `Pressable` `accessibilityRole="button"`, `minHeight` 56, borda de baixo 1 `colors.line1`, `paddingVertical` 14, `gap: spacing.md`, o ícone `map-pin` 17 `colors.textMuted`, o nome (`body`, `fontFamilies.medium`) e embaixo `workoutCountLine(workoutCount, lastWorkoutDate)` (`caption`, `colors.textMuted`), e `chevron-right` 17 `colors.textMuted`; tocar leva a `` `/places/${id}` ``. No rodapé da lista, "Novo local" (`plus` 17 e `label`, os dois `colors.accent`, `minHeight` 44), que abre a `NewPlaceSheet` com `takenNames` = os nomes da lista; salvar cria por `attempt('criar local', …)`, fecha a folha e lê de novo (o local novo aparece na lista; a tela não muda). Sem local: "Nenhum local ainda." (`body`, `colors.textMuted`). A leitura é feita ao ganhar o foco (`useFocusEffect`), e a que falha é relatada (`SCREEN`, 'ler os locais').

- [ ] **Step 1: Escrever os testes que falham**

```ts
// RoutineListScreen.test.tsx
it('opens the places from the outlined "Locais" button beside "Nova"'); // mockPush('/places')
it('opens the editor for a new routine from "Nova"'); // the existing test renamed: getByRole('button', { name:
// 'Nova' }) → mockPush('/routines/new'); queryByRole('button', { name: 'Nova ficha' }) is null
// PlacesScreen.test.tsx — renderWithProviders(<PlacesScreen />, { db }); places by createPlace, ended workouts placed by
// setWorkoutPlace
it('lists the places with their workouts and the last one, the latest first'); // frame 2: 'Smart Fit Centro' with
// '2 treinos · último em 30/11' above 'Bluefit Savassi' with '1 treino · último em 24/11'; a new place 'nenhum treino'
it('opens a place'); // mockPush('/places/<id>')
it('creates a place from "Novo local" and shows it in the list');
it('refuses a name already taken on the sheet'); // 'Já existe um local com esse nome.' on the sheet (part 4)
it('says when there is no place'); // 'Nenhum local ainda.'
it('reports a read that fails'); // jest.spyOn(placesRepository, 'listPlaces') throws → listErrors(db) has it
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/places/PlacesScreen.test.tsx src/features/routines/RoutineListScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** o botão, a tela e a rota.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/routines/RoutineListScreen.tsx src/features/routines/RoutineListScreen.test.tsx src/features/places/PlacesScreen.tsx src/features/places/PlacesScreen.test.tsx app/places/index.tsx
git commit -m "feat: list the places from the routines tab"
```

### Task 10: Um local aberto: as fichas, trocar o nome, apagar

Desenho, seção 7: "Um local aberto mostra o nome, com um lápis que troca o nome ou apaga o local" (decidido ao aprovar); "Um local aberto mostra todas as fichas ativas, na mesma ordem da aba Fichas; as que já tiveram treino ali dizem o dia do último treino ali, e as outras não têm data" (decidido pelo usuário em 02/12/2026); "O lápis de um local abre uma folha com o nome, para trocar, e 'Apagar local' em vermelho embaixo; apagar pede confirmação e diz quantos treinos ficam 'sem local'" (decidido pelo usuário em 02/12/2026); seção 5: "Apagar um local não apaga os treinos feitos nele; eles ficam 'sem local'. Os ajustes e a ficha daquele local somem com ele, depois de uma confirmação". Tela 40, quadro 3 (`TopBar` "Local" com o lápis; o nome em `.v40-t1`, Barlow Condensed 28; "12 treinos · último em 30/11"; cada ficha com "5 treinos · último em 30/11" e `›`), menos o rótulo "Fichas feitas aqui" e a escolha das fichas, que a resposta do usuário mudou.

**Files:**

- Create: `src/features/places/PlaceScreen.tsx`, `app/places/[id]/index.tsx`
- Test: `src/features/places/PlaceScreen.test.tsx`

**Interfaces:**

- Consumes: `getPlace`, `deletePlace` com as listas (tarefa 4); `listPlaceRoutines` (tarefa 3); `workoutCountLine` (tarefa 2); `NewPlaceSheet` com `title`, `message`, `initialName`, `onDelete` (tarefa 8); `renamePlace`, `listPlaces` (da parte 4, tarefa 3); `ConfirmDialog`, `IconButton`; `notifyWorkoutsChanged`; `useAttempt`, `useToast`.
- Produces:

```ts
// PlaceScreen.tsx
/** "Local": the place's name and workouts, every active routine, and the pencil that renames or deletes it. */
export default function PlaceScreen(): ReactElement;
// app/places/[id]/index.tsx
export { default } from '@/features/places/PlaceScreen';
```

Regras:

- `SCREEN = 'Local'`. `TopBar` "Local" com voltar e, à direita, `IconButton` `edit` com `accessibilityLabel="Editar local"`. O nome em `title`, `workoutCountLine` do local em `caption` `colors.textMuted`; o rótulo "Fichas" (`caption`, `colors.textMuted`, `marginTop` 18; "Fichas feitas aqui", da tela, não cabe mais: proposta, do plano); cada ficha de `listPlaceRoutines`, na ordem dela (a da aba Fichas), numa linha como as da tarefa 9, sem o alfinete, com o nome e, embaixo, só numa ficha com treino ali (`workoutCount > 0`), `workoutCountLine` dela ("5 treinos · último em 30/11", como o quadro 3); uma ficha nunca feita ali tem só o nome, sem segunda linha (nada de "nenhum treino"); tocar leva a `` `/places/${id}/routine/${routineId}` ``, feita ali ou não. Sem nenhuma ficha ativa: "Você ainda não tem fichas." (`body`, `colors.textMuted`), a mesma frase da aba Fichas. Tudo lido ao ganhar o foco; um local que não existe (apagado em outra tela) é relatado (`SCREEN`, 'abrir local') e a tela volta.
- O lápis abre a `NewPlaceSheet` com `title="Local"`, `message={null}`, `initialName` = o nome, `takenNames` = os nomes dos outros locais e `onDelete`. Salvar: `attempt('trocar o nome do local', () => renamePlace(…))`; deu: fecha, `notifyWorkoutsChanged()` (as listas de treinos mostram o nome), `toast.show({ message: 'Local salvo' })` e lê de novo.
- "Apagar local" fecha a folha e abre o `ConfirmDialog`: `title` `` `Apagar ${nome}?` ``, `message` com `n` treinos: n = 0 → `Os ajustes dos aparelhos e as fichas deste local são apagados.`; n = 1 → `O treino feito aqui fica sem local. Os ajustes …`; n > 1 → `` `Os ${n} treinos feitos aqui ficam sem local. Os ajustes …` ``; `confirmLabel="Apagar"`, `cancelLabel="Cancelar"`, `danger`. Confirmar: `attempt('apagar local', () => deletePlace(…))`; deu: `notifyWorkoutsChanged()`, `router.back()` e `toast.show({ message: 'Local apagado' })`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// PlaceScreen.test.tsx — mockParams { id }; "Ficha A", "Ficha B" and "Ficha C" saved in that order; "Ficha B" with
// an ended workout at the place on 30/11, "Ficha A" with two (20/11, 25/11), "Ficha C" never done there
it('shows the name, the workouts and every active routine in the order of the routines tab'); // frame 3, as
// answered: 'Smart Fit Centro', '3 treinos · último em 30/11', 'Fichas'; the rows in the order 'Ficha A', 'Ficha B',
// 'Ficha C' (not by date); 'Ficha A' with '2 treinos · último em 25/11', 'Ficha B' with '1 treino · último em 30/11';
// 'Ficha C' with no second line (queryByText('nenhum treino') null); no 'Fichas feitas aqui'
it('opens a routine at this place, done there or not'); // 'Ficha A' and 'Ficha C' →
// mockPush('/places/<id>/routine/<routineId>')
it('lists the routines at a place never trained, none with a date'); // a new place → the three names, no
// 'último em'
it('says when there is no routine at all'); // no active routine → 'Você ainda não tem fichas.'
it('renames the place from the pencil'); // 'Editar local' → the field shows the name → 'Smart Fit Savassi' → Salvar →
// getPlace(db, id)?.name; 'Local salvo'
it('refuses the name of another place on the sheet');
it('asks before deleting, saying what happens to the workouts'); // Review Focus 2: 'Apagar Smart Fit Centro?' with
// 'Os 2 treinos feitos aqui ficam sem local. Os ajustes dos aparelhos e as fichas deste local são apagados.'
it('keeps everything when the deletion is cancelled'); // getPlace still there
it('deletes the place leaving its workouts without place, and goes back'); // Review Focus 2: getWorkout(...)?.placeId
// null; getPlace null; mockBack; 'Local apagado'
it('goes back and reports a place that does not exist');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/places/PlaceScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** a tela e a rota.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/places/PlaceScreen.tsx src/features/places/PlaceScreen.test.tsx "app/places/[id]/index.tsx"
git commit -m "feat: open a place with its routines, and rename or delete it"
```

### Task 11: A ficha num local

Desenho, seção 7: "A ficha vista num local é uma lista limpa: só o nome e o grupo muscular de cada exercício" (decidido); "Um seletor no alto troca de local sem sair da ficha"; "Tocar num exercício dessa lista abre os 'Ajustes do aparelho' dele naquele local, para ver, com 'Editar'" (decidido ao aprovar); "Para preparar um local antes do primeiro treino, abre-se uma ficha por ali e escolhe-se o local no seletor do alto"; "A ficha mostra o aviso 'Diferente do padrão neste local', com o que mudou e 'Voltar ao padrão'"; "Na ficha vista num local, 'Mudar a ficha neste local' abre a mesma lista da edição de uma ficha normal"; "'Ficha no local' abre na variação da vez, com uma fileira das variações quando a ficha tem mais de uma" e "'Voltar ao padrão' pede confirmação" (decididos pelo usuário em 02/12/2026). Tela 40, quadros 4 (`TopBar` "Ficha no local"; o nome da ficha; a pílula; `.v40-ex`: o nome 14,5 seminegrito, o grupo, `›`), 5 e 6 (a folha dos ajustes por cima), 13 (o botão contornado "Mudar a ficha neste local" com o lápis, `.v40-edit`: altura 46, raio 13, borda `#33363A`) e 18 (`.v40-diff`: fundo `#0E0F10`, borda `#1F2123`, raio 11, texto 12 `#B9BBBF`, "Diferente do padrão" em amarelo seminegrito, "Voltar ao padrão" sublinhado em `#F2F0EA`).

**Files:**

- Create: `src/features/places/usePlaceRoutine.ts`, `src/features/places/PlaceRoutineScreen.tsx`, `app/places/[id]/routine/[routineId].tsx`
- Test: `src/features/places/PlaceRoutineScreen.test.tsx`

**Interfaces:**

- Consumes: `getRoutineDraftAt`, `resetPlaceVariation`, `RoutineAtPlace` (tarefa 3); `listChanges`, `placeNotice` (tarefa 2); `PlaceChip`, `PlacePicker` com `title`, `subtitle`, `withoutPlace` (tarefa 8); `getPlace` (tarefa 4); `useMachineSettings`, `MachineSettingsSheet` (da parte 4, tarefa 13); `getRoutineDraft`, `draftVariationLabels`; `nextVariationIndex`; `Chip`, `Tag`, `ConfirmDialog`, `OutlinedAction`.
- Produces:

```ts
// usePlaceRoutine.ts
/**
 * A routine seen at a place: the routine itself, as it is at the place, and the place, read on focus and
 * whenever the place changes; a read that fails is reported once (screen, 'ler a ficha no local').
 */
export function usePlaceRoutine(routineId: string, placeId: string): {
  routine: RoutineDraft | null; // the routine itself
  atPlace: RoutineAtPlace | null;
  placeName: string | null;
  reload: () => void;
};
// PlaceRoutineScreen.tsx
export default function PlaceRoutineScreen(): ReactElement;
// app/places/[id]/routine/[routineId].tsx
export { default } from '@/features/places/PlaceRoutineScreen';
```

Regras:

- `SCREEN = 'Ficha no local'`. O local é estado da tela, começando pelo da rota: o seletor troca o local sem sair da tela nem mudar a rota (voltar leva ao local de onde se veio). A variação é estado também, começando por `nextVariationIndex(db, routineId, n)`.
- No alto: `TopBar` "Ficha no local" com voltar; o nome da ficha (`title`); a `PlaceChip` com `onPress`, que abre o `PlacePicker` com `title="Local"`, `subtitle={null}`, `withoutPlace={false}`, `value` = o local, `screen={SCREEN}` (um local criado ali já vem escolhido). Com mais de uma variação, uma fileira rolável de `Chip`, uma por rótulo de `draftVariationLabels(routine)`, a escolhida marcada.
- O aviso, só quando `atPlace.own[variação]`: `placeNotice(listChanges(lista da ficha padrão, lista do local))` (os dois com `sets`), numa caixa com fundo `colors.surface0`, borda 1 `colors.line1`, raio `radius.md`, `padding` 10/12; o `lead` em `caption` `fontFamilies.semiBold` `colors.accent`, o `rest` em `caption` `colors.textSecondary` e, depois, " Voltar ao padrão" (`caption`, `colors.text`, `textDecorationLine: 'underline'`, `accessibilityRole="button"`). Tocar pede confirmação: `ConfirmDialog` `title="Voltar ao padrão?"`, `` message={`As mudanças feitas nesta ficha só para ${local} serão perdidas.`} ``, `confirmLabel="Voltar ao padrão"`, `cancelLabel="Cancelar"`, `danger`; confirmar: `attempt('voltar a ficha ao padrão', () => resetPlaceVariation(…))`, `reload()` e `toast.show({ message: 'Ficha de volta ao padrão' })`.
- A lista: uma linha por exercício da variação no local, `Pressable` `accessibilityRole="button"`, `minHeight` 52, `paddingVertical` 15, borda de baixo 1 `colors.line1`: o nome (`body`, `fontFamilies.semiBold`), a `Tag` do grupo e `chevron-right` 17 `colors.textMuted`; nada mais (nem séries, nem "última vez", nem ajustes). Tocar abre a `MachineSettingsSheet` daquele exercício (`useMachineSettings(exerciseId, local, SCREEN)`, `placeName` = o nome do local), como a parte 4 a deixou: um aparelho deixado vazio naquele local abre para ver, com "Nenhum ajuste anotado neste local." e "Editar".
- Embaixo da lista, `OutlinedAction` `label="Mudar a ficha neste local"` `icon="edit"` `borderColor={colors.line2}`, largura toda, que leva a `` `/place-routine/${local}/${routineId}/${variação}` `` (tarefa 13). Ao voltar de lá, a tela lê de novo (o foco).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// PlaceRoutineScreen.test.tsx — mockParams { id: Smart Fit's id, routineId }; useFocusEffect mocked to run once
it('shows the routine at the place as a clean list: names and groups only'); // frame 4: 'Ficha no local', 'Ficha A',
// 'Local: Smart Fit Centro, trocar', 'Leg press 45°' with 'Quadríceps'; no '1 aquec. + 2 trab.'
it('opens the machine settings of an exercise at this place, to read, with "Editar"'); // frame 5: 'Remada curvada com
// barra · Smart Fit Centro', 'Fechar', 'Editar'; saveMachineSettings at Smart Fit first
it('opens a machine left empty at this place empty, without the default'); // a default saved, then [] saved at
// Smart Fit → 'Nenhum ajuste anotado neste local.', no 'Do padrão.', 'Editar'
it('changes the place from the selector without leaving the routine'); // pick 'Bluefit Savassi' (with its own A1) →
// the rows are Bluefit's; mockBack not called; no 'Sem local' in the sheet
it('creates a place from the selector and shows the routine there'); // Novo local → 'Academia Nova' → its chip
it('shows the variations of a routine with more than one, and their lists'); // chips 'A1', 'A2'; A2 → 'Agachamento livre'
it('says how the place\'s list differs from the routine, and nothing for a place that follows it'); // frame 18:
// 'Diferente do padrão' and ' neste local: 1 exercício trocado, 1 tirado.'
it('goes back to the routine after a confirmation'); // Review Focus 2: 'Voltar ao padrão' → 'Voltar ao padrão?' →
// confirm → hasPlaceVariation false; the notice is gone; cancel keeps it
it('opens the change of the routine at this place'); // 'Mudar a ficha neste local' → mockPush('/place-routine/<placeId>/<routineId>/0')
it('reports a routine that cannot be read');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/places/PlaceRoutineScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** o hook, a tela e a rota.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/places/usePlaceRoutine.ts src/features/places/PlaceRoutineScreen.tsx src/features/places/PlaceRoutineScreen.test.tsx "app/places/[id]/routine/[routineId].tsx"
git commit -m "feat: show a routine at a place, with its machine settings and how it differs"
```

### Task 12: A tela do exercício da ficha: os ajustes padrão e "Salvar"

Desenho, seção 6: "O padrão é mostrado e mudado em dois lugares: na ficha normal, na tela do exercício, porque 'ela vai ser a referência para todas as outras', e no cadastro do exercício" (decidido); seção 7: "A mesma tela, na ficha normal, mostra os ajustes marcados como 'padrão'" (decidido); "O botão de baixo dessa tela é 'Salvar', e não 'Pronto'. Ele grava na hora o que foi mudado naquele exercício e volta para a lista … numa ficha que ainda está sendo criada e nunca foi salva … o 'Salvar' do exercício guarda as séries no rascunho e volta … os ajustes do aparelho, que são do exercício e não da ficha, são gravados na hora mesmo assim"; "Tocar na caixa dos ajustes abre a folha direto nos campos"; "o 'Salvar' de um exercício grava a ficha inteira como está na edição: as outras mudanças ainda não salvas da lista vão junto" (decidido pelo usuário em 02/12/2026). Tela 40, quadro 17 (o nome e o grupo, a frase das cargas opcionais, "Trocar exercício" e "Tirar da ficha", "Ajustes do aparelho" com a etiqueta "padrão" e a caixa, "Séries previstas", as séries, "Salvar"). A tela vira uma peça (`PlannedSetsView`) para a tarefa 13 usar a mesma no local.

**Files:**

- Create: `src/features/routines/PlannedSetsView.tsx`
- Modify: `src/features/routines/PlannedSetsScreen.tsx`
- Test: `src/features/routines/PlannedSetsScreen.test.tsx` (os testes de "Pronto" passam a "Salvar": 'keeps "Tirar da ficha" away from "Pronto"' vira '… from "Salvar"', e 'goes back with "Pronto" and with the back button, without a dialog' vira o teste de "Salvar" numa ficha nova)

**Interfaces:**

- Consumes: `useRoutineEditorContext`, `RoutineEditor` (`save`, `dirty`, `isNew`); `notifyRoutinesChanged`; `PlannedSetRow`, `PlannedSetsColumns` com `loadType` (da parte 2, tarefa 6); `useMachineSettings`, `MachineSettingsSheet` (da parte 4, tarefa 13) com `opensOnFields` (tarefa 8); `ShownSettings` (da parte 4, tarefa 2); `SettingsBox` (tarefa 8); `getMachineSettings`, `saveMachineSettings` (da parte 4, tarefa 4, nos testes); `usePickerResult`; `ValidationError`; `useToast`, `reportError`.
- Produces:

```ts
// PlannedSetsView.tsx
/** The exercise of a routine list being edited: swap, take off, machine settings, planned sets, "Salvar". */
export function PlannedSetsView(props: {
  /** The bar's title: the routine's, or "Ficha A neste local". */
  title: string;
  /** The place chip under the bar; null in the routine itself. */
  placeName: string | null;
  exercise: RoutineExerciseDraft;
  /** The exercises of the list, kept out of "Trocar exercício". */
  exerciseIds: readonly string[];
  /** Whose machine settings the box shows and edits: a place, or null for the default ("padrão"). */
  settingsPlaceId: string | null;
  /** For the errors: the screen that shows it. */
  screen: string;
  onReplace: (exerciseId: string) => void;
  onTakeOff: () => void;
  onAddSet: (kind: SetKind) => void;
  onUpdateSet: (setIndex: number, patch: SetPatch) => void;
  onRemoveSet: (setIndex: number) => void;
  onBack: () => void;
  onSave: () => void;
}): ReactElement;
```

Regras:

- `PlannedSetsView` desenha o que `PlannedSetsScreen` desenha hoje (o nome e a `Tag`, a frase das cargas opcionais, "Trocar exercício" com o seletor de um exercício e "Tirar da ficha", as colunas e as linhas das séries, "Aquecimento" e "Trabalho"), com estas diferenças: com `placeName`, a `PlaceChip` (sem `onPress`) logo abaixo da barra; entre "Tirar da ficha" e as séries, o rótulo "Ajustes do aparelho" (`caption`, `colors.textMuted`) com a `Tag` "padrão" quando `settingsPlaceId` é nulo, ou "do padrão" quando o local mostra o padrão (`shown.fromDefault`), e nenhuma num local com a sua lista ou deixado vazio de propósito (`shown.leftEmpty`: a caixa diz "nenhum ajuste neste local", e o padrão não aparece), e a `SettingsBox` com `shown`, que abre a `MachineSettingsSheet` com `opensOnFields` (`exerciseName`, `placeName`, `shown`, `onSave` = o `save` de `useMachineSettings(exercise.exerciseId, settingsPlaceId, screen)`); o rótulo "Séries previstas" (`caption`, `colors.textMuted`) antes das colunas; e o botão de baixo `Button` `label="Salvar"` `icon="check"` `variant="primary"`, que chama `onSave`. As linhas das séries continuam as de hoje (`PlannedSetRow`).
- `PlannedSetsScreen` passa ao view o título de hoje, `placeName={null}`, `settingsPlaceId={null}` e as operações do editor; `onSave`: numa ficha nova (`editor.isNew`) ou sem mudança (`!editor.dirty`), só `router.back()`; senão `editor.save()` — deu: `notifyRoutinesChanged()`, `router.back()` e `toast.show({ message: 'Ficha salva' })`; um `ValidationError`: `toast.warn({ message: error.message })` e a tela fica (o campo com o erro está na edição da ficha); outro erro: `reportError(…, { screen: PLANNED_SETS_SCREEN, action: 'salvar ficha' })`. O que `editor.save()` grava é a ficha inteira do rascunho: o que foi mudado na lista antes de abrir o exercício vai junto (decidido pelo usuário em 02/12/2026).
- Os ajustes são gravados pela folha, na hora, também numa ficha nova; o voltar do topo continua só voltando (as mudanças ficam no rascunho, como hoje).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// PlannedSetsScreen.test.tsx — the file's own RoutineEditorProvider setup
it('shows the default machine settings of the exercise, tagged "padrão"'); // frame 17: saveMachineSettings(db,
// { exerciseId, placeId: null, settings: [Altura do banco 4, Encosto 2, Pegada neutra] }) → 'Ajustes do aparelho',
// 'padrão', 'Ajustes do aparelho: Altura do banco 4, Encosto 2, Pegada neutra'
it('opens the settings sheet straight on the fields from the box, and saves the default'); // Review Focus 5:
// 'Cancelar' and 'Salvar' visible; type a value → Salvar → getMachineSettings(db, id, null).settings has it; sheet closed
it('says "nenhum ajuste anotado" for an exercise with no default');
it('saves the routine at once with "Salvar" and goes back'); // Review Focus 5: change a planned load → Salvar →
// getRoutineDraft(db, id)?.draft has it, version + 1, mockBack, 'Ficha salva'
it('only goes back when nothing changed'); // version unchanged, no toast
it('only goes back in a routine never saved, keeping the sets in the draft'); // Review Focus 5: editor.isNew → no
// routine in the database; the draft has the change
it('saves the machine settings at once in a routine never saved'); // getMachineSettings has them
it('warns and stays when the routine cannot be saved'); // the routine's name emptied in the draft → 'Informe o nome
// da ficha.' warned; mockBack not called
it('labels the planned sets "Séries previstas"');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/routines/PlannedSetsScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** a `PlannedSetsView` e a `PlannedSetsScreen` sobre ela.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/routines/PlannedSetsView.tsx src/features/routines/PlannedSetsScreen.tsx src/features/routines/PlannedSetsScreen.test.tsx
git commit -m "feat: show the default machine settings on the routine's exercise screen and save it at once"
```

### Task 13: Mudar a ficha só num local

Desenho, seção 7: "'Mudar a ficha neste local' abre a mesma lista da edição de uma ficha normal: arrastar para mudar a ordem, tocar num exercício, 'Adicionar exercício'. Tudo vale só para aquele local" (decidido); "Tocar num exercício abre a tela dele naquela ficha: 'Trocar exercício', 'Tirar da ficha', os ajustes do aparelho numa caixa com os valores, e as séries previstas com a carga e as repetições de cada uma. É ali que se cadastram os ajustes, as séries e o peso daquele local" (decidido); "Ele grava na hora o que foi mudado naquele exercício e volta para a lista". Tela 40, quadros 14 (`TopBar` "Ficha A neste local" com "Salvar" amarelo; a pílula; "Exercícios"; as linhas com a alça, o nome, o grupo e "1 aquec. + 3 trab."; "Adicionar exercício"), 15 (a tela do exercício com a pílula, "Ajustes do aparelho" e a caixa "Altura do banco 6 · Encosto 3 · Pegada neutra") e 16 (a folha aberta nos campos, "Supino na máquina convergente · Bluefit Savassi").

**Files:**

- Create: `src/features/places/usePlaceRoutineEditor.ts`, `src/features/places/PlaceRoutineEditorContext.tsx`, `src/features/places/PlaceRoutineEditorLayout.tsx`, `src/features/places/PlaceRoutineEditorScreen.tsx`, `src/features/places/PlaceExerciseScreen.tsx`, `app/place-routine/[placeId]/[routineId]/[variation]/_layout.tsx`, `app/place-routine/[placeId]/[routineId]/[variation]/index.tsx`, `app/place-routine/[placeId]/[routineId]/[variation]/exercise/[itemId].tsx`
- Test: `src/features/places/usePlaceRoutineEditor.test.tsx`, `src/features/places/PlaceRoutineEditorScreen.test.tsx`, `src/features/places/PlaceExerciseScreen.test.tsx`

**Interfaces:**

- Consumes: `getRoutineDraftAt`, `savePlaceVariation` (tarefa 3); `getPlace` (tarefa 4); `PlannedSetsView` (tarefa 12); `PlaceChip` (tarefa 8); `EditorExerciseList`, `ExerciseRow`; `appendExercises`, `replaceExerciseAt`, `removeExerciseAt`, `moveExerciseAt`, `addSetAt`, `updateSetAt`, `removeSetAt`, `newRoutineExercise` com `loadType` (da parte 2, tarefa 6), `draftKey`, `SetKind`, `SetPatch` de `routineDraftOps.ts`; `getExercise`; `workoutTitle`, `draftVariationLabels`; `usePickerResult`; `ConfirmDialog`, `HeaderButton`; `saveMachineSettings`, `getMachineSettings` (da parte 4, tarefa 4, nos testes).
- Produces:

```ts
// usePlaceRoutineEditor.ts
export type PlaceRoutineEditor = {
  /** "Ficha A neste local" (workoutTitle of the variation + " neste local"). */
  title: string;
  placeName: string;
  /** The list of the variation at the place, as being changed. */
  exercises: RoutineExerciseDraft[];
  /** The routine, the place or the variation does not exist. */
  notFound: boolean;
  /** The list differs from what was last loaded or saved. */
  dirty: boolean;
  addExercises(ids: string[]): void;
  replaceExercise(index: number, id: string): void;
  removeExercise(index: number): void;
  moveExercise(from: number, to: number): void;
  addSet(exerciseIndex: number, kind: SetKind): void;
  updateSet(exerciseIndex: number, setIndex: number, patch: SetPatch): void;
  removeSet(exerciseIndex: number, setIndex: number): void;
  /** savePlaceVariation; a ValidationError reaches the caller. */
  save(): { own: boolean };
};
/** The list of one variation of a routine at a place, kept while the user moves between the list and an exercise. */
export function usePlaceRoutineEditor(routineId: string, placeId: string, variationIndex: number): PlaceRoutineEditor;
// PlaceRoutineEditorContext.tsx
export function PlaceRoutineEditorProvider(props: { routineId: string; placeId: string; variationIndex: number; children: ReactNode }): ReactElement;
export function usePlaceRoutineEditorContext(): PlaceRoutineEditor; // throws outside the provider
// PlaceRoutineEditorLayout.tsx — the layout of /place-routine/[placeId]/[routineId]/[variation], like RoutineEditorLayout
export default function PlaceRoutineEditorLayout(): ReactElement;
export default function PlaceRoutineEditorScreen(): ReactElement; // PlaceRoutineEditorScreen.tsx
export default function PlaceExerciseScreen(): ReactElement; // PlaceExerciseScreen.tsx
// the three files of app/place-routine/… re-export them in one line each
```

Regras:

- `usePlaceRoutineEditor` guarda o `draft` de `getRoutineDraftAt(db, routineId, placeId)` e usa as operações de `routineDraftOps.ts` com `variationIndex`, como `useRoutineEditor` faz com a variação escolhida; `dirty` compara `draftKey` com o do último carregado ou salvo; `save` grava as `exercises` da variação por `savePlaceVariation` e passa a ser a base.
- `PlaceRoutineEditorScreen` (`SCREEN = 'Ficha neste local'`): `TopBar` com `title`, voltar e `HeaderButton` "Salvar" (`check`); acima da lista, a `PlaceChip` (sem `onPress`: a lista que se muda é de um local só) e o rótulo "Exercícios" (`caption`, `colors.textMuted`); a lista é a `EditorExerciseList` (arrastar pela alça, tocar abre `exercise/[index]`, "Adicionar exercício" abre o seletor de vários exercícios sem os que já estão). "Salvar": sem mudança, `toast.warn({ message: 'Nada mudou' })`; senão `editor.save()` — deu: `router.back()` e `` toast.show({ message: `Ficha salva para ${placeName}` }) ``; um `ValidationError`: a frase numa linha `accessibilityRole="alert"` em `colors.danger` acima da lista, como a `RoutineEditorScreen` faz; outro erro: `reportError`. Voltar com mudança pergunta "Sair sem salvar?" / "As mudanças feitas nesta ficha serão perdidas." / "Sair" / "Continuar editando", como a edição da ficha, também pelo botão voltar do celular.
- `PlaceExerciseScreen`: a `PlannedSetsView` com `title`, `placeName`, `settingsPlaceId` = o local e as operações do editor sobre o exercício `itemId`; `onSave`: sem mudança, só volta; senão `editor.save()` e, deu, volta com o mesmo toast; um `ValidationError` vira `toast.warn` e a tela fica. Um `itemId` que não existe volta, como a `PlannedSetsScreen`.
- Nada aqui toca na ficha padrão: os testes conferem `getRoutineDraft` igual depois de cada gravação.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// usePlaceRoutineEditor.test.tsx — renderHook with the DbProvider wrapper; "Ficha A", createPlace 'Bluefit Savassi'
it('opens on the routine\'s list for a place that follows it, and on the place\'s own when it has one');
it('changes the list and the sets without writing, and knows it is dirty');
it('saves the list for the place only'); // Review Focus 5: getRoutineDraftAt(…, B).own[0] true; getRoutineDraft unchanged
it('adds an exercise with the measure and the load type of its registration'); // (da parte 2, tarefa 6)
it('is not found for an unknown routine, place or variation');
// PlaceRoutineEditorScreen.test.tsx — mockParams { placeId, routineId, variation: '0' }, inside the layout's provider
it('shows the list of the variation at the place, with the place and "Exercícios"'); // frame 14: 'Ficha A neste local',
// 'Local: Bluefit Savassi' (no 'trocar'), the rows with '1 aquec. + 2 trab.'
it('adds exercises from the picker and saves the list for the place'); // deliverPickedIds → Salvar → mockBack,
// 'Ficha salva para Bluefit Savassi'
it('warns "Nada mudou" when nothing changed');
it('shows why a list cannot be saved'); // every exercise removed → 'A variação A1 está sem exercícios.' as an alert
it('asks before leaving with changes');
// PlaceExerciseScreen.test.tsx — mockParams + itemId '1'
it('shows the exercise with the place, its settings at the place and its planned sets'); // frame 15
it('marks the settings "do padrão" while the place follows the default');
it('shows a machine left empty at the place as empty, untagged, without the default'); // Review Focus 5: a default
// saved, then [] saved at Bluefit → 'Ajustes do aparelho: nenhum ajuste neste local'; no 'do padrão', no 'padrão'; the
// box opens on 'Valor de Altura do banco' and 'Valor de Encosto'
it('opens the settings sheet on the fields and saves them for the place only'); // frame 16: 'Remada curvada com barra ·
// Bluefit Savassi'; getMachineSettings(db, id, B) has them, the default unchanged (part 4's rule for later settings)
it('saves the list for the place at once with "Salvar" and goes back'); // Review Focus 5: change a load → Salvar →
// getRoutineDraftAt(…, B) has it; getRoutineDraft unchanged
it('swaps and takes the exercise off the list of the place');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/places`. Expected: FAIL.

- [ ] **Step 3: Implementar** o hook, o contexto, o layout, as duas telas e as três rotas.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/places/usePlaceRoutineEditor.ts src/features/places/usePlaceRoutineEditor.test.tsx src/features/places/PlaceRoutineEditorContext.tsx src/features/places/PlaceRoutineEditorLayout.tsx src/features/places/PlaceRoutineEditorScreen.tsx src/features/places/PlaceRoutineEditorScreen.test.tsx src/features/places/PlaceExerciseScreen.tsx src/features/places/PlaceExerciseScreen.test.tsx "app/place-routine/[placeId]/[routineId]/[variation]/_layout.tsx" "app/place-routine/[placeId]/[routineId]/[variation]/index.tsx" "app/place-routine/[placeId]/[routineId]/[variation]/exercise/[itemId].tsx"
git commit -m "feat: change a routine for one place only"
```

### Task 14: "Ajustes do aparelho, por local" no cadastro do exercício

Desenho, seção 7: "O cadastro do exercício ganha, no fim, 'Ajustes do aparelho, por local': a linha do padrão e uma linha para cada local em que ele tem ajustes, com os valores em texto simples. Tocar numa linha abre a mesma folha" (decidido ao aprovar); "A linha 'Padrão' aparece sempre, com 'nenhum ajuste anotado' quando não há padrão" (decidido pelo usuário em 02/12/2026); seção 6: "O padrão é mostrado e mudado … no cadastro do exercício"; "Tirar todos os ajustes de um aparelho num local deixa aquele local vazio para aquele aparelho" (decidido pelo usuário em 02/12/2026, na parte 4). Tela 40, quadros 7 e 12 (`.v40-lab` "Ajustes do aparelho, por local"; "Padrão" com a etiqueta "base dos locais novos"; cada local com o alfinete e `›`; embaixo, `.v40-ex .l`: "Altura do banco **4** · Encosto **2** · Pegada **neutra**").

**Files:**

- Create: `src/features/places/useExerciseSettings.ts`, `src/features/places/ExerciseSettingsSection.tsx`
- Modify: `src/db/repositories/machineSettings.ts` (da parte 4, tarefa 4), `src/features/exercises/ExerciseForm.tsx`
- Test: `src/db/repositories/machineSettings.test.ts`, `src/features/exercises/ExerciseFormScreen.test.tsx`

**Interfaces:**

- Consumes: `machineSettings` (uma linha por lista, com `settings` em JSON), `places` (da parte 4, tarefa 1); `MachineSetting` (da parte 4, tarefa 2); o leitor privado da coluna `settings` de `machineSettings.ts` (da parte 4, tarefa 4: confere a forma e lança `Error` para um texto estragado); `useMachineSettings`, `MachineSettingsSheet` (da parte 4, tarefa 13); `saveMachineSettings`, `getMachineSettings` (da parte 4, tarefa 4); `createPlace` (da parte 4, tarefa 3, nos testes); `SettingsValues` com `leftEmpty` (tarefa 8); `Icon` `map-pin`; `Tag`.
- Produces:

```ts
// machineSettings.ts
export type ExerciseSettingsByPlace = {
  /** The default: the base of every place that never saved a list of its own; [] when there is none. */
  defaults: MachineSetting[];
  /**
   * The places with a list of their own for the exercise (a row), by normalized name. An empty `settings`
   * is the place left empty on purpose: it shows nothing, not the default.
   */
  places: { placeId: string; placeName: string; settings: MachineSetting[] }[];
};
export function listExerciseSettings(db: Db, exerciseId: string): ExerciseSettingsByPlace;
// useExerciseSettings.ts
/** listExerciseSettings, read on mount and by `reload`; a read that fails is reported (screen, 'ler os ajustes do aparelho'). */
export function useExerciseSettings(exerciseId: string, screen: string): { byPlace: ExerciseSettingsByPlace; reload: () => void };
// ExerciseSettingsSection.tsx
/** "Ajustes do aparelho, por local": the default and each place with a list of its own; a row opens the sheet. */
export function ExerciseSettingsSection(props: { exerciseId: string; exerciseName: string; screen: string }): ReactElement;
```

Regras:

- A seção só aparece num exercício que já existe (a edição), no fim dos campos, logo depois do grupo muscular, antes de "Usado em". O rótulo "Ajustes do aparelho, por local" (`caption`, `colors.textMuted`, como "Como se mede"); a linha do padrão sempre (`Pressable` `accessibilityRole="button"`, `paddingVertical` 15, borda de baixo 1 `colors.line1`): "Padrão" (`body`, `fontFamilies.semiBold`), a `Tag` "base dos locais novos", `chevron-right`, e embaixo `SettingsValues` dos ajustes padrão ("nenhum ajuste anotado" sem padrão: decidido pelo usuário); uma linha por local de `places`, com o alfinete 14 antes do nome e, embaixo, `SettingsValues` dos ajustes dele com `leftEmpty={settings.length === 0}`. **Um local deixado vazio de propósito tem a sua linha, com "nenhum ajuste neste local"** (proposta, do plano): é uma lista própria, que o padrão não alcança, e sem a linha não haveria como vê-la nem mudá-la dali. Um local que nunca salvou nada para o aparelho não tem linha (ele mostra o padrão).
- Tocar numa linha abre a `MachineSettingsSheet` (sem `opensOnFields`: para ver, com "Editar", ou nos campos quando não há nada; um local deixado vazio abre para ver, com "Nenhum ajuste anotado neste local.", como a parte 4 deixou) com `exerciseName`, `placeName` (nulo no padrão) e `shown`/`save` de `useMachineSettings(exerciseId, placeId da linha ou null, screen)`; fechada a folha, a seção lê de novo. Gravar pela folha é na hora e não conta como mudança do formulário (não liga o "Sair sem salvar?").
- `listExerciseSettings`: as linhas de `machine_settings` do exercício (uma por lista), numa consulta com o nome do local por junção; a de `place_id` nulo (`isNull`) é o padrão, as outras são os locais, pelo `name_normalized` do local; a lista de cada uma sai da coluna `settings` pelo mesmo leitor privado de `getMachineSettings`, na ordem guardada. Um texto estragado lança `Error` (não vira lista vazia, que seria lida como "deixado vazio").
- **Nenhum "Voltar ao padrão" para os ajustes de um local** (proposta, do plano): a parte 4 não tem como tirar a linha de um local, e esta parte não a acrescenta; um local deixado vazio volta a ter ajustes quando se anotam valores ali, pela folha.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// machineSettings.test.ts — lists written by saveMachineSettings (part 4's rules), places by createPlace
it('lists the default and each place with a list of its own, by name, a place left empty too'); // the first save at
// Smart Fit [Altura 4, Encosto 2, Pegada neutra] (it becomes the default too), Bluefit [Altura 6, Encosto 3],
// 'Academia Nova' saved [] while it showed the default (left empty), 'Box' never saved → defaults [Altura 4, Encosto 2,
// Pegada neutra]; places ['Academia Nova' with [], 'Bluefit Savassi', 'Smart Fit Centro'], each list in its order;
// no 'Box'; another exercise's settings left out
it('lists no place for an exercise with only a default, and nothing for one with none'); // defaults [] and places []
it('refuses a stored list that is not a list of settings when listing'); // a row written by hand with settings
// 'x' → listExerciseSettings throws
// ExerciseFormScreen.test.tsx — mockParams { id } of 'Remada curvada com barra'
it('shows the default and each place with settings at the end of the form'); // frame 12: 'Ajustes do aparelho, por
// local', 'Padrão', 'base dos locais novos', 'Altura do banco 4 · Encosto 2 · Pegada neutra', 'Smart Fit Centro'
it('shows "nenhum ajuste anotado" under "Padrão" for an exercise with none');
it('shows a place left empty with "nenhum ajuste neste local"'); // its row 'Bluefit Savassi'; pressed → 'Nenhum
// ajuste anotado neste local.' and 'Editar', no 'Do padrão.'
it('has no such section for a new exercise');
it('changes the default from its row without touching the places that have their own'); // Review Focus 5:
// 'Padrão' → 'Editar' → a value → Salvar → getMachineSettings(db, id, null) changed; at Smart Fit unchanged; at a
// place left empty still { settings: [], leftEmpty: true }; the row's line changed
it('opens the settings of a place from its row'); // 'Remada curvada com barra · Smart Fit Centro'
it('leaves the form without asking after only the settings changed'); // back → no 'Sair sem salvar?'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/machineSettings.test.ts src/features/exercises/ExerciseFormScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar** `listExerciseSettings`, o hook, a seção e a seção no formulário.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/machineSettings.ts src/db/repositories/machineSettings.test.ts src/features/places/useExerciseSettings.ts src/features/places/ExerciseSettingsSection.tsx src/features/exercises/ExerciseForm.tsx src/features/exercises/ExerciseFormScreen.test.tsx
git commit -m "feat: show and change the machine settings of an exercise by place in its registration"
```

### Task 15: "Salvar esta ficha para este local?" no fim do treino

Desenho, seção 7: "No fim de um treino feito num local, se ele ficou diferente da ficha … o app oferece 'Salvar esta ficha para este local?', mostrando o que mudou, com 'Agora não' e 'Salvar'" (decidido); "A oferta aparece depois da confirmação de encerrar, já na tela do treino encerrado, e só para um treino em andamento que tenha local; não aparece ao corrigir um treino antigo nem num treino 'sem local'"; "A oferta aparece só logo depois de encerrar o treino pelo app, uma vez" e "A frase da oferta diz 'Salvando, esta ficha passa a ser assim em Bluefit Savassi.', e não 'a Ficha A'" (decididos pelo usuário em 02/12/2026). Tela 40, quadro 19 (a folha por cima do treino encerrado: o título; "Neste treino você trocou 1 exercício e tirou 1. Salvando, a Ficha A passa a ser assim em Bluefit Savassi. A ficha padrão e os outros locais não mudam.", com "esta ficha" no lugar de "a Ficha A"; as linhas `.v40-vl` com o rótulo à esquerda e o valor em seminegrito 13,5 à direita; "Agora não" e "Salvar" lado a lado).

**Files:**

- Create: `src/features/places/PlaceRoutineOfferSheet.tsx`
- Modify: `src/features/workout/useFinishWorkout.ts`, `src/features/workout/WorkoutScreen.tsx`, `src/features/workout/WorkoutDetailScreen.tsx`
- Test: `src/features/places/PlaceRoutineOfferSheet.test.tsx`, `src/features/workout/useFinishWorkout.test.tsx` (os dois `` toHaveBeenCalledWith(`/workout/${workoutId}`) `` ganham `?offer=place`), `src/features/workout/WorkoutDetailScreen.test.tsx`; os outros testes que esperam o caminho antigo depois de encerrar pelo app, conferidos no `entrega-5`: `src/features/workout/WorkoutTopBar.test.tsx` (o "Encerrar" depois de pausar) e `src/features/workout/LogSetScreen.test.tsx` (o "Encerrar treino" tocado duas vezes), cada um com um `` toHaveBeenCalledWith(`/workout/${…}`) `` que ganha `?offer=place` (e mais algum que o `pnpm test` apontar, depois das partes 2 e 4). O de `IncompleteWorkoutsScreen.test.tsx` abre um treino pela lista e não muda.

**Interfaces:**

- Consumes: `placeRoutineOffer`, `saveWorkoutListAtPlace`, `PlaceRoutineOffer` (tarefa 5); `changesSentence`, `changeRows` (tarefa 2); `Button`; o `Modal` e a folha de baixo como na `NewPlaceSheet` (da parte 4, tarefa 7); `useAttempt`, `useToast`, `reportError`.
- Produces:

```ts
// PlaceRoutineOfferSheet.tsx
export function PlaceRoutineOfferSheet(props: {
  visible: boolean;
  offer: PlaceRoutineOffer;
  onSave: () => void;
  /** "Agora não", the backdrop and the phone's back button. */
  onClose: () => void;
}): ReactElement;
// WorkoutDetailScreen.tsx — new optional prop
/** The workout was ended just now from a screen: offer to save its list for its place. Absent: false. */
offerPlaceRoutine?: boolean;
```

Regras:

- `useFinishWorkout`: um treino guardado abre `` router.push(`/workout/${workout.id}?offer=place`) ``. `WorkoutScreen` lê o parâmetro `offer` e passa `offerPlaceRoutine={offer === 'place'}` ao `WorkoutDetailScreen`. Um treino encerrado aberto por qualquer outro caminho (calendário, histórico, não concluídos) não tem o parâmetro.
- `WorkoutDetailScreen`: com `offerPlaceRoutine`, lê `placeRoutineOffer(db, workout.id)` uma vez, ao montar (a leitura que falha é relatada, `SCREEN`, 'ler a ficha do local', e nada aparece); com uma oferta, a folha abre logo. "Agora não" fecha e não grava nada; "Salvar": `attempt('salvar a ficha do local', () => saveWorkoutListAtPlace(db, workout.id))`; deu: fecha e `` toast.show({ message: `Ficha salva para ${offer.placeName}` }) ``; não deu: a folha fica. Respondida, ela não volta enquanto a tela estiver aberta.
- `PlaceRoutineOfferSheet`: título "Salvar esta ficha para este local?" (`heading`); a frase `` `${changesSentence(changes)} Salvando, esta ficha passa a ser assim em ${placeName}. A ficha padrão e os outros locais não mudam.` `` (decidido pelo usuário: "esta ficha", nunca o nome da ficha, que pediria um artigo) (`caption`, `colors.textMuted`); uma linha por `changeRows(changes)`, o rótulo à esquerda (`body`, `colors.textSecondary`) e o valor à direita (`label`, `fontFamilies.semiBold`, alinhado à direita, até duas linhas), borda de baixo 1 `colors.line1`; "Agora não" (`tonal`) e "Salvar" (`primary`) lado a lado, cada um em `flex: 1`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// PlaceRoutineOfferSheet.test.tsx
it('says what changed, where it goes, and that nothing else changes'); // frame 19 with the offer of task 5's test:
// 'Salvar esta ficha para este local?', 'Neste treino você trocou 1 exercício e tirou 1. Salvando, esta ficha passa a
// ser assim em Bluefit Savassi. A ficha padrão e os outros locais não mudam.', 'Trocado' with 'Leg press 45° →
// Agachamento livre', 'Tirado' with 'Rosca direta com barra'; no 'Ficha A' anywhere on the sheet
it('reports "Agora não", the backdrop and "Salvar"');
// useFinishWorkout.test.tsx
it('opens the ended workout offering to save its list for its place'); // mockPush(`/workout/${id}?offer=place`)
// WorkoutDetailScreen.test.tsx — a workout at Bluefit ended with a swap and a removal (task 5's helper)
it('offers to save the list for the place right after the workout ended'); // Review Focus 3: offerPlaceRoutine
it('saves the list for the place with "Salvar"'); // getRoutineDraftAt(…, B).own[0] true; 'Ficha salva para Bluefit Savassi'
it('writes nothing with "Agora não", and does not offer again'); // hasPlaceVariation false
it('offers nothing when the workout is opened again later'); // Review Focus 3: no offerPlaceRoutine → no sheet
it('offers nothing for a workout without place or done as its list');
it('keeps the sheet when saving fails'); // jest.spyOn(placeRoutinesRepository, 'saveWorkoutListAtPlace') throws →
// listErrors(db) has it; the sheet is still there
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/places/PlaceRoutineOfferSheet.test.tsx src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar** a folha, o parâmetro no fim do treino e a oferta no treino encerrado.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/places/PlaceRoutineOfferSheet.tsx src/features/places/PlaceRoutineOfferSheet.test.tsx src/features/workout/useFinishWorkout.ts src/features/workout/useFinishWorkout.test.tsx src/features/workout/WorkoutScreen.tsx src/features/workout/WorkoutDetailScreen.tsx src/features/workout/WorkoutDetailScreen.test.tsx src/features/workout/WorkoutTopBar.test.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: offer to save a workout's list for its place when it ends"
```

Se o `pnpm test` apontou outro teste que esperava o caminho antigo, ele entra no `git add` pelo caminho.

### Task 16: O desenho registra o que o plano decidiu

Só texto. Leia o desenho no HEAD (ele pode ter mudado desde este plano, com as tarefas finais das partes 2 a 4) e só acrescente linhas, marcadas "(proposta, do plano)", sem reescrever as que estão lá. As respostas do usuário de 02/12/2026 já estão na seção 7, marcadas "(decidido pelo usuário em 02/12/2026)": não se repetem.

**Files:**

- Modify: `docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md`

- [ ] **Step 1: Atualizar o texto** — na seção 5: trocar o local na "Conferir o treino" começa a lista de novo só quando a lista mostrada muda (um dos dois locais tem lista própria daquela variação); entre dois locais que acompanham a ficha padrão, o que foi mexido fica; a "Conferir o treino" abre na lista do local do treino mais recente, e na ficha padrão quando ele foi sem local; no primeiro treino num local com ficha própria, a linha do cartão continua "última vez …", sem seta e sem o nome do outro local, mesmo quando o número veio da ficha do local. Na seção 6: no cadastro do exercício os locais vêm pelo nome, e um local deixado vazio de propósito tem a sua linha, com "nenhum ajuste neste local"; na tela do exercício da ficha de um local, a caixa mostra o padrão com a etiqueta "do padrão" enquanto o local nunca salvou os seus, e "nenhum ajuste neste local", sem etiqueta, num local deixado vazio; não há "Voltar ao padrão" para os ajustes de um local; os ajustes gravados pela folha fora do treino valem na hora, também ao sair do cadastro sem salvar. Na seção 7: o botão "Locais" é contornado e fica antes de "Nova"; "Locais" sem local diz "Nenhum local ainda.", e "Novo local" ali cria o local sem sair da lista; num local aberto, o rótulo das fichas é "Fichas", uma ficha feita ali diz "5 treinos · último em 30/11" e as outras só o nome, e sem nenhuma ficha ativa a tela diz "Você ainda não tem fichas."; o seletor do alto da "Ficha no local" não tem "Sem local" e tem "Novo local"; o aviso lista também as séries mudadas ("séries mudadas em 1 exercício") e, quando a ficha padrão ficou igual à do local, diz "Ficha própria neste local, igual à ficha padrão por enquanto."; salvar uma lista de local igual à da ficha padrão faz o local voltar a acompanhá-la, mas mudar a ficha padrão nunca apaga a lista de um local; enquanto se muda a ficha de um local, o local não se troca; "Salvar" na tela do exercício da ficha normal, sem mudança, só volta; "Salvar" na lista do local sem mudança diz "Nada mudou"; os toasts são "Ficha salva", "Ficha salva para Bluefit Savassi", "Ficha de volta ao padrão", "Local salvo" e "Local apagado"; na oferta do fim do treino, um exercício pulado conta como estando na lista, os tirados e os acrescentados são pareados em ordem como trocados, as linhas são "Trocado", "Tirado", "Acrescentado" e "Ordem: mudada", e um exercício novo sem nenhuma série feita entra com as séries como estavam no treino; "uma vez" quer dizer que um treino encerrado sozinho ou aberto de novo não oferece; o "Usado em" do cadastro também continua mostrando a ficha padrão; trocar o tipo de carga de um exercício não muda as cargas previstas das fichas dos locais, como não muda as da ficha. Em "O que muda no banco": as tabelas `place_routines` (local, ficha e posição da variação, uma por trio), `place_routine_exercises` e `place_planned_sets`, como as da ficha; a variação é guardada pela posição e as listas se movem quando uma variação é tirada ou duplicada.

- [ ] **Step 2: Conferir** — Run: `pnpm format:check`. Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md
git commit -m "docs: record what the plan of part 5 settled in the design after 1.0.0"
```

### Task 17: A versão nova nos celulares (feita pelo orquestrador)

Ver a seção seguinte. A versão anterior é a 1.3.0 da parte 4 (`android.versionCode` 8, por cima da 1.2.0 da parte 2) (da parte 4, tarefa 16); esta sai como **1.4.0** (`versionCode` 9). Os celulares ainda estão na 0.4.0: o usuário diz quando instala cada versão.

**Files:**

- Modify: `app.json` (`version` `1.4.0`, `android.versionCode` `9`), `package.json` (`version` `1.4.0`), `README.md`

- [ ] **Step 1: Subir a versão e rodar todas as verificações** — `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`, e `git diff --stat v1.3.0 -- drizzle src/db/schema.ts` (o último esquema publicado). Expected: PASS, e o `diff` só com a pasta `drizzle/<timestamp>_place_routines/`, `drizzle/migrations.js` e `src/db/schema.ts`.

- [ ] **Step 2: Provar a atualização no emulador (o passo que mais importa)** — o emulador (`bash scripts/emulator.sh`, AVD `fit-track-s23`) com a 1.3.0 e os dados de teste (sem ela, a versão anterior que houver, compilada da etiqueta numa cópia de trabalho fora do repositório em x86_64 e instalada com `adb install -r`), com dois locais, treinos encerrados em cada um, ajustes anotados num aparelho (num local, no padrão e um local deixado vazio) e uma ficha com duas variações. Antes de instalar: capturas da aba Fichas, da "Conferir o treino" em cada local, da evolução de um exercício e de um treino encerrado; `bash .superpowers/tools/dbsnap.sh antes-1.4.0`. `FITTRACK_ARCHS=x86_64 bash scripts/build-apk.sh` e copiar `dist/fit-track-1.4.0.apk` para `.superpowers/tools/out/fit-track-1.4.0-x86_64.apk` (o passo 4 grava o arm64 no mesmo nome); `adb -s emulator-5554 install -r` dessa cópia, que tem de dizer `Success` (falhou por assinatura ou versão: parar, nunca desinstalar); abrir o app; `bash .superpowers/tools/dbsnap.sh depois-1.4.0` e `diff` dos dois arquivos. Expected: as únicas linhas diferentes são `count __drizzle_migrations` (uma a mais) e as das três tabelas novas (todas 0) se o `dbsnap.sh` listar toda tabela; `bash .superpowers/tools/adbx.sh logs` sem queda nem erro de JS. Depois, com o mesmo acesso de root e o mesmo caminho do banco que o `dbsnap.sh` usa (`/data/data/io.github.pleaobraga.fittrack/files/SQLite/`), `select count(*) from place_routines;`, `select count(*) from places;` e `select count(*) from machine_settings;`. Expected: `0` e as mesmas contagens de antes. As mesmas capturas de antes, com as mesmas listas em cada local. Repetir a prova partindo da 0.4.0 (`.superpowers/tools/fit-track-0.4.0-x86_64.apk`, num emulador limpo com dados de teste), que é o que um celular ainda na 0.4.0 vai fazer: as três migrações (tipo de carga, locais, fichas dos locais) seguidas.

- [ ] **Step 3: Percorrer à mão no emulador** — a lista da seção seguinte, com capturas, numa tela de 360 dp e na do S23.

- [ ] **Step 4: Compilar e instalar** — `bash scripts/build-apk.sh` (arm64, mesma assinatura) e, com o usuário presente, `bash scripts/install-apk.sh <ip:porta>` em cada celular, por cima do que estiver lá. O S23 só respondeu na rede Wi-Fi de 2,4 GHz; no Redmi, "Instalar via USB" ligado e o aviso aceito na tela. Nunca desinstalar.

- [ ] **Step 5: Conferência no aparelho, com o usuário** — a mesma lista, com os dados reais dele: as fichas, os locais, os ajustes e os treinos como estavam; ele abre "Locais", uma academia, uma ficha nela, os ajustes de um aparelho; muda a ficha numa academia (um exercício trocado) e vê o aviso; começa um treino ali e vê a lista da academia; num treino em outra academia, troca um exercício, encerra e responde à oferta.

- [ ] **Step 6: Documentar e publicar** — README: "Released as `v1.4.0`", e na linha "After 1.0.0…" a parte 5 (a tela dos locais, a ficha num local e os ajustes do aparelho fora do treino), "released as `v1.4.0`". `git merge --no-ff` do ramo na `main`, etiqueta `v1.4.0` e envio ao GitHub (autorizado pelo usuário ao fim de cada entrega), conferindo antes o e-mail noreply dos commits e que nada de `.superpowers/`, `android/`, `dist/` ou chave vai junto.

- [ ] **Step 7: Lembrar o usuário do que vem** — sem esperar ele pedir: as perguntas em aberto deste plano e, da lista dele para depois da 1.0.0, os dados de teste do emulador, o estudo do Garmin e a rodada de cores ("mais vivo, sem ser carnaval"). Esta é a última das cinco partes.

---

## Para a tarefa 17: o que conferir à mão

No emulador (passo 3) e depois no aparelho (passo 5), cada linha OK / PROBLEMA / NÃO DEU PARA CONFERIR, com o nome da captura:

- Atualização: as fichas, os locais, os treinos e os ajustes como antes; a "Conferir o treino" em cada local com a mesma lista de antes; o histórico de alterações de cada ficha sem versão nova.
- Aba Fichas: "Locais" contornado, com o alfinete, antes do amarelo "Nova" (não mais "Nova ficha"), sem cortar numa tela de 360 dp (tela 40, quadro 1); "Nova" abre a ficha nova, ainda com o título "Nova ficha".
- "Locais": cada local com "N treinos · último em dd/mm", o mais recente primeiro, e "+ Novo local" em amarelo (quadro 2); "Novo local" pede só o nome, recusa um repetido na folha, e o local novo aparece na lista com "nenhum treino".
- Um local aberto: o nome grande, os treinos, "Fichas" com todas as fichas ativas na ordem da aba Fichas, as feitas ali com "N treinos · último em dd/mm" e as outras só com o nome (quadro 3, como respondido); num local novo, todas as fichas, nenhuma com data, e tocar numa abre a ficha naquele local; o lápis abre a folha com o nome e "Apagar local"; trocar o nome muda o nome em Hoje, no calendário e no histórico; apagar pede confirmação dizendo quantos treinos ficam sem local, e depois os treinos dizem "sem local" e os ajustes daquele local sumiram do cadastro do exercício.
- "Ficha no local": a lista limpa, só nome e grupo (quadro 4); a pílula com a seta troca de local sem sair, sem "Sem local", com "Novo local"; a fileira das variações numa ficha com duas; tocar num exercício abre "Ajustes do aparelho" daquele local, para ver, com "Editar" (quadros 5 e 6), e "Do padrão." num local que ainda não mudou, e "Nenhum ajuste anotado neste local." num aparelho deixado vazio ali; "Mudar a ficha neste local" embaixo (quadro 13).
- "Ficha A neste local": a alça, arrastar muda a ordem, "Adicionar exercício", "Salvar" amarelo no alto (quadro 14); o exercício com a pílula, "Trocar exercício", "Tirar da ficha", a caixa dos ajustes com o lápis e as séries (quadro 15); a caixa abre a folha nos campos (quadro 16); "Salvar" volta e o aviso "Diferente do padrão neste local: …" aparece na ficha do local (quadro 18), e a ficha padrão continua igual na aba Fichas e nos outros locais; "Voltar ao padrão" pede confirmação e tira o aviso.
- Ficha normal: o exercício mostra "Ajustes do aparelho" com "padrão" e a caixa (quadro 17); a caixa muda o padrão, e um local que já tem os seus, ou que foi deixado vazio, não muda; "Salvar" grava a ficha inteira (com o que já tinha sido mudado na lista) e volta, e o histórico ganha uma versão; numa ficha nova, "Salvar" só volta e a ficha é criada pelo "Salvar" dela; tirar uma variação que tinha lista num local leva a lista junto.
- Cadastro do exercício: "Ajustes do aparelho, por local" no fim, com "Padrão" e "base dos locais novos", e cada local com os valores (quadros 7 e 12), um local deixado vazio com "nenhum ajuste neste local"; mudar o padrão ali não mexe nos locais com os seus; sair do cadastro depois de mudar só os ajustes não pergunta nada.
- "Conferir o treino": abre no local do treino mais recente, com a lista dele quando ele tem ficha própria, e na lista padrão depois de um treino sem local; num local com ficha própria, a lista daquele local; trocar o local para um sem ficha própria volta à lista padrão e começa de novo; entre dois locais sem ficha própria, o que foi mexido fica; a variação da vez é a mesma em qualquer local.
- Tela de registrar série: no primeiro treino num local com ficha própria, o número vem da carga prevista dela, e a linha mostra "última vez 70 kg × 8" (o que foi feito no outro local), sem seta e sem o nome do outro local; nada de local novo aparece na tela do exercício.
- Fim do treino: num local, com um exercício trocado e outro tirado, depois de "Encerrar treino" a folha "Salvar esta ficha para este local?" com a frase ("Salvando, esta ficha passa a ser assim em …", nunca "a Ficha A") e as linhas (quadro 19); "Agora não" fecha sem gravar; "Salvar" grava, o toast diz o local, e o próximo treino ali começa com a lista nova; pular um exercício ou fazer séries a mais não faz a oferta; um treino sem local também não; abrir o treino de novo pelo calendário não oferece.
- O volume da semana (parte 3), a análise do treino (comparando no mesmo local, como a parte 4 deixou), a evolução e o simulador com os mesmos números de antes; trocar o tipo de carga de um exercício não muda as cargas previstas na ficha de um local.

---

## Respondido pelo usuário em 02/12/2026

O que mudou o plano (2, 5 e 9) e o que ele confirmou como estava (o resto), olhando a tela 40. Tudo isto já está na seção 7 do desenho, marcado "(decidido pelo usuário em 02/12/2026)". Os números são os das respostas dele.

1. **"Salvar" no exercício da ficha normal (quadro 17):** grava a ficha inteira como está na edição; o que já foi mudado na lista vai junto. (Confirmado. Tarefa 12.)
2. **A tela de um local (quadro 3):** todas as fichas ativas, na mesma ordem da aba Fichas; as já feitas ali dizem o último dia treinado ali, as outras não têm data. (Mudou: o plano listava só as fichas com treino ou lista própria ali, pelo último treino. Tarefas 3 e 10.)
3. **O número de partida num local com ficha própria, exercício nunca feito ali:** a carga prevista da ficha do local vem antes da última vez em outro lugar. (Confirmado. Tarefa 6.)
4. **Quando a oferta aparece (quadro 19):** só logo depois de encerrar o treino pelo app, uma vez. (Confirmado. Tarefa 15.)
5. **A frase da oferta:** "Salvando, esta ficha passa a ser assim em <local>." (Mudou: o plano e a tela diziam "a Ficha A". Tarefas 5 e 15.)
6. **"Voltar ao padrão" (quadro 18):** pede confirmação. (Confirmado. Tarefa 11.)
7. **O lápis de um local (quadro 3):** uma folha com o nome e "Apagar local" em vermelho embaixo; apagar pede confirmação e diz quantos treinos ficam "sem local". (Confirmado. Tarefas 8 e 10.)
8. **O que mostra a ficha padrão:** o Hoje, o calendário e a aba Fichas, sempre; a lista de um local só aparece na "Conferir o treino", com o local escolhido. (Confirmado. Tarefas 3 e 7.)
9. **O botão amarelo da aba Fichas (quadro 1):** "Nova", como na tela. (Mudou: o plano mantinha "Nova ficha". Tarefa 9.)
10. **"Ajustes do aparelho, por local" no cadastro (quadros 7 e 12):** a linha "Padrão" aparece sempre, com "nenhum ajuste anotado" sem padrão. (Confirmado. Tarefa 14.)
11. **Duplicar uma ficha ou uma variação:** não copia as listas dos locais. (Confirmado. Tarefa 4.)
12. **"Ficha no local" (quadro 4):** abre na variação da vez, com uma fileira das variações quando a ficha tem mais de uma. (Confirmado. Tarefa 11.)

Não perguntado, decidido pelo orquestrador como o plano propunha (listado ao usuário no fim): uma lista de local salva igual à padrão volta a acompanhar a padrão; trocar o local na "Conferir o treino" começa a lista de novo só quando a lista mostrada muda; como a oferta do fim do treino compara as listas (pulado conta como estando na lista, tirados e acrescentados pareados em ordem como trocados, um exercício novo com as séries feitas, convertidas para o tipo do exercício, ou com as do treino sem nenhuma feita); fichas arquivadas ficam fora da tela de um local; a caixa dos ajustes de um local mostra o padrão com "do padrão" até o local ter os seus (e vazia, num local deixado vazio de propósito: resposta 2 da parte 4); os ajustes gravados pelo cadastro do exercício valem na hora; os textos dos toasts ("Ficha salva", "Ficha salva para Bluefit Savassi", "Ficha de volta ao padrão", "Local salvo", "Local apagado"); a pílula do local é fixa enquanto se muda a ficha de um local.

## Perguntas em aberto para o usuário

Nenhuma pergunta nova. Consequências das respostas e das revisões das partes 2 e 4, decididas por este plano (cada linha: o que foi decidido, e o que mudaria se ele preferir outra coisa):

- **A tela de um local, depois da resposta 2:** o rótulo da seção passa a "Fichas" (texto que ele não viu; "Fichas feitas aqui" não cabe mais); uma ficha feita ali mostra a linha da tela, "5 treinos · último em 30/11" (a contagem junto com o dia, como o quadro 3), e uma nunca feita ali só o nome; sem nenhuma ficha ativa, a frase da aba Fichas, "Você ainda não tem fichas.". Se preferir só o dia ("último em 30/11"), muda uma linha da tela; outro rótulo, muda um texto. Respondido em 02/12/2026 (noite): fica assim.
- **Um aparelho deixado vazio num local, em "Ajustes do aparelho, por local" (proposta, do plano):** o local tem a sua linha, com "nenhum ajuste neste local" (o texto que a parte 4 já usa no menu), e tocar nela abre a folha vazia com "Editar". Se preferir que o local deixado vazio não apareça ali, `listExerciseSettings` deixa de fora as listas vazias (e ele só o vê pela ficha do local ou no treino). Respondido em 02/12/2026 (noite): fica assim.
- **Voltar ao padrão os ajustes de um local deixado vazio (proposta, do plano):** continua sem botão, como na parte 4; ele anota os valores de novo ali. Se quiser um "Voltar ao padrão" na folha, `machineSettings.ts` ganha uma função que apaga a linha do local, e a folha um botão (uma tarefa a mais nesta parte). Respondido em 02/12/2026 (noite): fica assim.
- **O tipo de carga e as fichas dos locais (resposta 6 da parte 2):** trocar o tipo de um exercício não converte as cargas previstas das fichas dos locais, como não converte as da ficha; os números passam a valer no tipo novo. Nada a mudar sem mudar também a regra da parte 2.
- **A "Conferir o treino" depois de um treino sem local (resposta 3 da parte 4):** abre sem local e com a lista padrão, mesmo que o treino anterior tenha sido num local com ficha própria. Escolher o local na folha troca a lista na hora.
- **A linha da última vez no primeiro treino num local com ficha própria (resposta 5 da parte 4):** o número vem da ficha do local, e a linha mostra "última vez 70 kg × 8", o que foi feito no outro local, sem seta e sem o nome dele. Se preferir a linha sem referência nesse caso ("última vez --"), muda a escolha da referência em `useLogSet`.
- **A frase da oferta, inteira:** "Salvando, esta ficha passa a ser assim em <local>. A ficha padrão e os outros locais não mudam.". Respondido em 02/12/2026 (noite): aprovada.

## Contradições e lacunas encontradas nos desenhos

- Tela 40, quadro 4: a ficha num local (Smart Fit Centro) não tem "Mudar a ficha neste local"; os quadros 13 e 18 e o texto ("Na ficha vista num local, 'Mudar a ficha neste local' abre…") o têm. Vale o texto: o botão aparece sempre.
- Tela 40, quadro 7: "Ajustes do aparelho, por local" sem a linha do padrão; o quadro 12 e o texto ("a linha do padrão e uma linha para cada local") a têm. Vale o texto.
- Tela 40, quadros 14 a 16: a pílula do local tem a seta de seletor (`.v40-place:after`) também enquanto se muda a ficha do local. O plano a desenha sem seta ali: a lista que se muda é de um local só, e trocar de local no meio misturaria duas listas.
- Tela 40, quadro 1, e o texto: "ao lado de 'Nova'"; o app escreve "Nova ficha". Respondido pelo usuário (resposta 9): o botão passa a "Nova"; o título da tela de uma ficha nova continua "Nova ficha".
- Tela 40, a legenda do quadro 11 (da parte 4) e as notas da tela falam em "última vez aqui"; o usuário decidiu na parte 4 que a linha é sempre "última vez" (sem "aqui", sem o nome do outro local). Nada desta parte escreve "última vez aqui".
- Tela 40, quadros 15 e 17: as séries previstas aparecem com a marca "A1/T1/T2" e os rótulos "Carga" e "Repetições" em cada linha; a legenda do quadro 17 diz "as séries previstas de sempre". O plano mantém as linhas de hoje (`PlannedSetRow`, com as colunas no alto), só com o rótulo "Séries previstas" acima delas.
- Tela 40, quadro 15: não tem a frase "Carga e repetições previstas são opcionais…", que o quadro 17 tem. O plano a mantém nas duas (é a mesma peça).
- Tela 40, quadro 18: o aviso só cita exercícios trocados e tirados; o texto diz que mudar "as séries ou as cargas previstas" também faz o local ter a sua ficha. O plano acrescenta "séries mudadas em N exercício(s)" ao aviso, e uma frase para a ficha própria que ficou igual à padrão.
- Tela 40, quadro 19: só as linhas "Trocado" e "Tirado"; o texto cita também "acrescentado ou em outra ordem". O plano acrescenta "Acrescentado" e "Ordem: mudada".
- Tela 40, quadro 19: "Salvando, a Ficha A passa a ser assim em Bluefit Savassi."; respondido pelo usuário (resposta 5): "Salvando, esta ficha passa a ser assim em Bluefit Savassi.". Vale a resposta.
- Tela 40, quadro 19: a folha está sobre um "Treino concluído" desenhado como lista; no app, o treino encerrado é a tela de hoje (`WorkoutDetailScreen`, com o fato "Local" da parte 4). A folha vai sobre ela.
- Tela 40, quadro 3, e o texto: "o lápis troca o nome ou apaga o local", sem desenho de como. Respondido pelo usuário (resposta 7): uma folha com o nome e "Apagar local".
- Tela 40, quadro 3, as notas da tela ("Proposta: um local só mostra as fichas que já tiveram treino ali") e o texto antigo da seção 7 ("as fichas que já tiveram treino ali", e logo depois "Para preparar um local antes do primeiro treino, abre-se uma ficha por ali", quando um local sem treino não tinha ficha para abrir): respondido pelo usuário (resposta 2): todas as fichas ativas, na ordem da aba Fichas, só as feitas ali com o último dia. A linha da seção 7 foi acertada; o rótulo "Fichas feitas aqui" do quadro 3 vira "Fichas" (proposta, acima). O "Novo local" do seletor da "Ficha no local" fica (é outro jeito de preparar um local).
- Desenho, seção 7: "A ficha de um local é por variação", e a tela 40 só mostra fichas de uma variação. O plano põe uma fileira das variações na "Ficha no local" quando há mais de uma.
- Notas da tela 40: "Os primeiros ajustes anotados para um exercício viram o padrão dele e depois só mudam pelo cadastro do exercício"; o texto (seção 6) diz que o padrão se muda também na tela do exercício da ficha normal (decidido depois, quadro 17), e a parte 4 o muda num treino sem local. Vale o texto: três caminhos.
- Desenho, seção 7: "Ele grava na hora o que foi mudado naquele exercício" não diz o que fazer com o que já foi mudado na lista antes de abrir o exercício, na ficha normal. Respondido pelo usuário (resposta 1: vai junto).
- Desenho, seção 7: "A comparação é entre os exercícios do treino … e a ficha mostrada ao começar" não diz como distinguir um exercício trocado de um tirado mais um acrescentado. Decidido acima (pareados em ordem).
- Desenho, seção 5: "o que já tinha sido mexido naquela tela (ordem, exercícios) volta ao começo" não diz se isso vale quando a lista mostrada não muda. Decidido acima (só quando muda).
- Desenho, "O que muda no banco": pede guardar "a ficha de um local: para uma variação de uma ficha e um local, a lista de exercícios com as séries previstas" e deixa a forma ao plano. Decidido na tarefa 1: três tabelas como as da ficha, a variação pela posição (as variações da ficha são recriadas a cada versão), movidas pela tarefa 4 quando uma variação é tirada ou duplicada.
