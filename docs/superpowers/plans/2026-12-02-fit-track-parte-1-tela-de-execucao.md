# fit-track, parte 1 dos ajustes depois da 1.0.0 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Nenhuma migração.** Nada desta parte é gravado de um jeito novo: o "Descanso padrão" continua em segundos na tabela `settings`, o nome lembrado da variação vive só no estado do editor, a coluna escondida, as séries em relógio, os filtros por grupo e a média do simulador só mudam o que a tela mostra (o `groupId` da lista das análises é uma coluna a mais numa consulta, não no esquema), o pé da tela, o cartão e o menu são tela, e remover uma série feita usa o `delete` que `removeSet` já faz com uma série por fazer. `git diff --stat v1.0.0 -- drizzle src/db/schema.ts` sai vazio no fim de cada tarefa.

**Goal:** Construir a parte 1 dos ajustes pedidos depois da 1.0.0 (seção 1, as oito mudanças pequenas, e seção 2, a tela de registrar série com o pé de uma ação só, as setas no alto, o cartão do exercício feito, remover série segurando o halter, o menu do exercício e o cartão alinhado) e liberá-la como `v1.1.0`.

**Architecture:** As mesmas três camadas. As regras novas sem tela ficam em funções puras com tabela de teste: `footAction` (`src/features/workout/footAction.ts`) decide a única ação do pé a partir do estado da tela; `nextPendingPosition` (`exerciseOrder.ts`) acha o próximo exercício com série por fazer, dando a volta na lista; `exerciseMenuOptions` (`src/features/workout/exerciseMenu.ts`) monta os itens do menu do exercício, numa lista a que a parte 4 acrescenta "Ajustes do aparelho" sem mexer no resto; `visibleColumns` (`comparison.ts`), `exerciseDoneLine` (`progress.ts`) e `dayColumnLabel` (`dates.ts`) ficam no domínio. As peças novas de interface são `LogSetFoot`, `ExerciseDoneCard` e `RemoveSetOverlay` em `src/features/workout/`, e `SwitchTrack`, extraída de `SwitchRow`, que a `OptionSheet` passa a usar numa linha de chave. `removeSet` do repositório passa a aceitar uma série feita, e `uncompleteSet` deixa de existir.

**Tech Stack:** O da 1.0.0: Expo SDK 58, React Native 0.88, Expo Router, TypeScript estrito (`noUncheckedIndexedAccess`), pnpm, expo-sqlite, Drizzle ORM `1.0.0-rc.6`, Jest com better-sqlite3 e `@testing-library/react-native` 14, ícones `lucide-react-native` 1.84 (o `Ellipsis` já está no pacote). Nenhuma dependência nova.

**Spec:** [docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md](../specs/2026-12-02-ajustes-depois-da-1.0-design.md), seções 1 e 2 ("decidido" foi dito pelo usuário; "proposta" é construída como está escrita). Telas: `telas/36-tela-de-execucao` (fileira "O que o botão de baixo vira", quadros 5, 6 e 7; fileira "Apagar uma série sem o ⋮", quadros 8, 9 e 10; o sinal escolhido é a opção 1) e `telas/39-local-do-treino` (fileiras "O botão de menu do exercício" e "O ícone do botão de menu", ícone A). Onde as duas discordam vale a 39 (a 36 ainda mostra o lápis no alto e não tem o botão de menu); onde uma tela discorda do texto, vale o texto. Capturas da tela como está hoje: `.superpowers/tools/out/pontos-execucao.png`.

As seções 3 a 7 do desenho são das partes 2 a 5, com os seus planos. Duas consequências delas para esta parte, decididas pelo orquestrador:

- O menu do exercício nasce com três itens: "Comparar com a última vez", "Trocar exercício" e "Pular exercício". "Ajustes do aparelho" e o ponto amarelo do botão chegam com a parte 4, que precisa do banco. `exerciseMenuOptions` é a única lista de itens; acrescentar um é uma entrada nela e um `case` no `onSelect` da tela.
- O cartão da série não ganha a frase do tipo de carga ("cada lado" / "peso total"), que é da parte 2. As regras de leiaute de "O cartão" (as duas linhas de valor alinhadas; o cartão nunca encostado no botão do pé) são desta parte.

## Global Constraints

- Plataforma: só Android (Samsung Galaxy S23 e Redmi Note 15 Pro 5G). Tudo local: nenhuma chamada de rede.
- **Os celulares têm dados reais e este plano não mexe no banco.** Nenhum arquivo novo ou alterado em `drizzle/`, nenhuma mudança em `src/db/schema.ts`, nenhuma migração. `git diff --stat v1.0.0 -- drizzle src/db/schema.ts` sai vazio no fim de cada tarefa. O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando. Os treinos, fichas e configurações gravados pela 0.4.0 e pela 1.0.0 abrem como estavam: treinos encerrados de outros dias, séries por tempo com e sem carga, exercícios com séries a mais, "Descanso padrão" fora da lista.
- Repositório público: nenhum dado pessoal, chave ou dado real de treino no git. `.superpowers/`, `android/` e `dist/` ficam fora.
- Interface em português do Brasil, com vírgula decimal; código inteiro em inglês (identificadores, comentários, nomes de testes, mensagens de commit).
- Tema escuro único; nenhuma cor escrita à mão fora de `src/theme/tokens.ts`. Os nomes `Plate`, `PlateBar` e `MiniPlates` ficam, embora desenhem halteres deitados.
- Ícones só por `src/ui/Icon.tsx`. Fontes Barlow e Barlow Condensed.
- Todo erro passa por `reportError`; nenhum `catch` vazio. Toasts: sucesso `toast.show`, aviso `toast.warn` (azul), erro por `reportError`. Toda gravação disparada por uma tela passa por `useAttempt(SCREEN)` de `src/errors/useAttempt.ts`. Leitura que falha passa por `reportError` com a tela e a ação.
- Títulos de treino só por `workoutTitle`, `workoutShortTitle` e `variationMention` (`src/domain/workouts/titles.ts`); o rótulo de uma variação só por `variationLabel` / `automaticVariationLabel` / `draftVariationLabels` (`src/domain/routines/recurrence.ts`). Nenhuma tela monta "variação X" por conta própria.
- **Só série de trabalho conta**: a regra de exercício feito existe numa só função, `isExerciseDone` (`src/domain/workouts/progress.ts`), e não muda; nenhuma tela decide isso por conta própria. O "Próximo exercício" do pé olha outra coisa, "tem série por fazer" (`nextPendingPosition`), e a seta da direita continua perguntando pela regra de `isExerciseDone`.
- Tempo de descanso: no campo da edição da ficha e no "Descanso padrão" das Configurações, `formatClockTime` (`"01:30"`); em todo o resto (histórico de alterações, ficha arquivada, textos de versão), `formatSeconds` (`"1 min 30 s"`), como hoje. O "Tempo por série" das Configurações continua `formatSeconds`.
- Tempo das séries por tempo: na lista "Treinos com este exercício" e na tabelinha sob os halteres, em relógio (`formatTableTime`, `"0:45"`); totais e diferenças por extenso (`formatSetTime`), como hoje.
- TypeScript estrito, sem `any`. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit: o gancho `.husky/pre-commit` roda os quatro; nunca `--no-verify`.
- Escreva o teste primeiro e veja falhar antes de implementar.
- Outros agentes trabalham nesta mesma cópia: **commit só pelos caminhos da tarefa** (`git add <arquivo> <arquivo> ...`), nunca `git add -A`, `git add .` ou uma pasta inteira; nada de `git stash`, `git reset` ou troca de ramo.
- Telas em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha, sem testes; testes ao lado do arquivo testado; repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()`.
- Datas em testes por componentes locais (`new Date(2026, 10, 26, 18, 20)`), nunca por texto ISO em UTC. Um treino por dia: testes que fazem vários treinos usam dias diferentes.
- Os trechos de teste são esboços: cada teste listado precisa de asserções reais que correspondam ao nome (`await render(...)` / `await renderWithProviders(...)` / `await renderHook(...)` no `@testing-library/react-native` 14). Com `noUncheckedIndexedAccess`, `exercises[2]` é `WorkoutExercise | undefined` e precisa de `?.` ou de uma checagem.
- Fixtures: `seededDb()`, `saveTestRoutine(db, overrides)` (por padrão "Ficha A", descanso 60 s, duas variações, A1 e A2), `exerciseDraft`, `exerciseId` de `src/testing/routineFixtures.ts`; `startTestWorkout` de `src/testing/workoutFixtures.ts`; `finishTestWorkout` de `src/testing/analysisFixtures.ts`; `evolutionDb`, `doExercise`, `repSets`, `timeSets` de `src/testing/evolutionFixtures.ts`; `completeSet`, `setExerciseSkipped`, `getWorkout` de `src/db/repositories/workouts.ts`; `finishWorkout` de `src/db/repositories/workoutLifecycle.ts`; `createPastWorkout` de `src/db/repositories/pastWorkouts.ts`; `expectWarning` de `src/testing/toastAssertions.ts`; `listErrors` de `src/errors/errorLog.ts`.
- Nenhuma dependência nova.
- **Leia cada arquivo no HEAD antes de mudar** e não confie nos números de linha: as tarefas da tela de registrar série mexem uma depois da outra em `LogSetScreen.tsx` e no seu teste (2.169 linhas hoje).

## Review Focus

1. **Toque duplo no pé que acabou de mudar.** "Iniciar cronômetro" vira "Parar", "Parar" vira "Concluir série" e o "Concluir série" da última série vira "Próximo exercício" ou "Encerrar treino", sempre no mesmo lugar: o segundo toque de um toque duplo cairia na ação nova (pararia o cronômetro em 1 s, concluiria a série sem olhar, pularia de exercício). O pé ignora toques por 500 ms depois que a sua ação muda de tipo. Testes nas tarefas 10 (`LogSetFoot.test.tsx` e `LogSetScreen.test.tsx`).
2. **"Próximo exercício" que dá a volta e nunca fica sem ação.** No último exercício já feito, com um anterior por fazer, o pé aponta para o anterior; exercícios pulados ou com todas as séries feitas ficam de fora; sem nenhum por fazer num treino em andamento, o pé é "Encerrar treino"; num treino encerrado, "Voltar". Testes nas tarefas 7 e 10.
3. **Sair da correção.** Tocar numa série feita de um exercício todo feito põe o pé em "Salvar correção", apagado até algo mudar; tocar de novo no mesmo halter volta à série da vez (o cartão do exercício feito e "Próximo exercício" / "Encerrar treino"). Uma série feita passada para tempo na correção mostra "Iniciar cronômetro" no pé, porque o cartão está no passo do cronômetro. Testes na tarefa 10.
4. **Remover a série errada, ou a que não pode.** A única série de um exercício não tem X, o "Remover série" do cartão fica apagado e o repositório recusa; uma série feita de um treino encerrado sai sem mudar a situação, o início, o fim nem a duração dele; remover a série em correção, ou com o cronômetro rodando, volta à série da vez sem nada gravado; o leitor de tela remove pela ação "Remover série" do halter, sem precisar segurar. Testes nas tarefas 11 e 12.
5. **Treino de outro dia aberto para correção.** Um treino encerrado em 24/11 mostra "24/11" no lugar de "hoje" na tabela sob os halteres, o menu sem "Trocar exercício" e "Pular exercício" (e sem botão, se não houver vez anterior), nenhum "Encerrar treino", e "Próximo exercício" para o próximo com série por fazer, ou "Voltar". Testes nas tarefas 8, 10 e 13.

---

## File Structure

```text
src/features/routines/RestField.tsx          abrir a lista tira o cursor do "Nome" (Keyboard.dismiss)
src/features/settings/options.ts             DEFAULT_REST_OPTIONS em relógio
src/features/settings/SettingsScreen.tsx     "Descanso padrão" formatado por formatClockTime
src/features/routines/useRoutineEditor.ts    + variationNameMemory: o nome volta ao religar a chave
src/domain/analysis/comparison.ts            + visibleColumns, pickColumns: a coluna "carga" de um exercício por tempo sem carga sai
src/features/analysis/NumbersView.tsx        cabeçalho e blocos com as colunas visíveis
src/features/analysis/NumberBlock.tsx        + columns; spokenColumns recebe as colunas já escolhidas
src/features/analysis/PositionSummary.tsx    + columns
src/features/analysis/ExerciseEvolutionScreen.tsx  passa as colunas aos blocos da lista
src/domain/analysis/evolution.ts             setLine em relógio para tempo; + setsSeparator (" · " para tempo)
src/features/analysis/ChartsView.tsx         unbreakableSetsLine com o mesmo separador
src/db/repositories/analysisQueries.ts       AnalysisExerciseItem + groupId
src/features/analysis/ExercisesSection.tsx   a fileira de grupos (GroupFilterStrip) sob a busca
src/domain/analysis/simulator.ts             fromLastSession pela média arredondada das repetições
src/features/workout/footAction.ts           a única ação do pé, a partir do estado da tela (novo, puro)
src/features/workout/exerciseOrder.ts        + nextPendingPosition (dá a volta na lista)
src/domain/dates.ts                          + dayColumnLabel ("hoje" ou "24/11")
src/features/workout/PlateBar.tsx            + todayLabel (tarefa 8); + armedKey, onLongPressItem, onRemoveItem, o aviso do gesto (tarefa 12)
src/features/workout/Plate.tsx               + held: o halter segurado um pouco maior (tarefa 12)
src/domain/workouts/progress.ts              + exerciseDoneLine ("4 de 4 séries")
src/features/workout/ExerciseDoneCard.tsx    "Séries deste exercício feitas" e "+ Mais uma série" (novo)
src/features/workout/LogSetFoot.tsx          o botão do pé, com a trava de 500 ms (novo)
src/features/workout/ExerciseNav.tsx         passa a ser "‹ Exercício 2 de 3 ›", no alto
src/features/workout/SetCard.tsx             sem o botão de concluir (tarefa 10), sem o ⋮ e com "Remover série" na correção (tarefa 11)
src/features/workout/TimedSetSteps.tsx       sem os botões "Iniciar cronômetro" e "Parar"
src/features/workout/useLogSet.ts            + todayLabel, exerciseComplete, addSet, timedStep, canRemove, selectedSetId, removeSet; − menu, uncomplete, remove
src/db/repositories/workouts.ts              removeSet aceita série feita; − uncompleteSet
src/features/workout/RemoveSetOverlay.tsx    o X vermelho sobre o halter segurado e o toque fora que cancela (novo)
src/ui/Icon.tsx                              + 'more-horizontal' (Ellipsis)
src/ui/SwitchRow.tsx                         + SwitchTrack (o trilho e a bolinha, extraídos)
src/ui/OptionSheet.tsx                       + Option.switchValue (linha de chave), + closeLabel
src/features/workout/exerciseMenu.ts         os itens do menu do exercício (novo, puro)
src/features/workout/ValueStepper.tsx        número e unidade centrados na altura dos botões, unidades na mesma coluna
src/features/workout/LogSetScreen.tsx        tudo da seção 2
```

Ordem e grupos. Cada grupo roda em sequência, na ordem numérica, cada tarefa partindo do commit da anterior; grupos diferentes não tocam os mesmos arquivos e podem rodar em cópias de trabalho paralelas (fora da pasta do repositório, como em 02/12/2026), juntadas no ramo antes da tarefa 15.

- **Grupo A, a edição da ficha e as Configurações:** tarefas 1 e 2 (as duas mexem em `RoutineEditorScreen.test.tsx`).
- **Grupo B, a evolução de um exercício:** tarefas 3 e 4 (as duas mexem em `ExerciseEvolutionScreen.test.tsx`, e a 4 lê o que a 3 deixou em `ChartsView`/`NumbersView`).
- **Grupo C, a lista de exercícios das análises:** tarefa 5, sozinha.
- **Grupo D, o simulador:** tarefa 6, sozinha.
- **Grupo E, a tela de registrar série:** tarefas 7 a 14. A 7 é pura e não toca em arquivo de outra, mas a 10 consome o que ela produz; as 8 a 14 mexem todas em `LogSetScreen.tsx` e `LogSetScreen.test.tsx`, e várias em `useLogSet.ts`, `PlateBar.tsx` e `SetCard.tsx`.
- **Tarefa 15** (o desenho registra o que o plano decidiu) depois de todos os grupos juntos; **tarefa 16** (versão 1.1.0) por último, feita pelo orquestrador.

---

### Task 1: O descanso: só o campo dele fica amarelo, e 01:30 nas Configurações

Desenho, seção 1, itens 1 e 2. Sem tela nova: o campo e a lista são os da tela 33.

**Files:**

- Modify: `src/features/routines/RestField.tsx`, `src/features/settings/options.ts`, `src/features/settings/SettingsScreen.tsx`
- Test: `src/features/routines/RoutineEditorScreen.test.tsx`, `src/features/settings/SettingsScreen.test.tsx`

**Interfaces:**

- Consumes: `formatClockTime` de `src/domain/duration.ts`; `Keyboard` de `react-native`; `labelFor` de `options.ts`.
- Produces: `DEFAULT_REST_OPTIONS` com os rótulos `01:00` a `03:00`; nada que outra tarefa use.

Regras:

- O "Nome" fica amarelo porque continua com o cursor: tocar no campo do descanso (um `Pressable` dentro de uma lista com `keyboardShouldPersistTaps`) não tira o foco do `TextInput`. `RestField` chama `Keyboard.dismiss()` antes de abrir a lista; isso desfoca o campo focado, que dispara o `onBlur` do `TextField` e apaga a borda dele. Nada muda em `TextField`.
- `DEFAULT_REST_OPTIONS` passa a ter os rótulos de `formatClockTime` (um ajudante `clock(values)` ao lado de `seconds` e `grams`); o comentário do `export` diz "01:00 to 03:00". `defaultRest.format` em `SettingsScreen` passa a ser `formatClockTime`, para um valor fora da lista (um 45 gravado antes) sair `00:45`. `SECONDS_PER_SET_OPTIONS` e o "Tempo por série" não mudam.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// RoutineEditorScreen.test.tsx, describe 'RoutineEditorScreen: fields'
it('takes the cursor and the outline away from the name when the rest list opens');
// const dismiss = jest.spyOn(Keyboard, 'dismiss'); fireEvent(getByLabelText('Nome'), 'focus') → its border
// colors.accent; press 'Descanso entre séries' → dismiss called once, the list is open, the rest field
// has borderColor colors.accent; restore the spy

// SettingsScreen.test.tsx
// 'shows the current values': the default rest row reads '02:00' (was '2 min'); 'Tempo por série' still '1 min'
// 'offers the exact options of each setting': 'Descanso padrão' → ['01:00', '01:30', '02:00', '02:30', '03:00'];
// 'Tempo por série' stays ['30 s', '45 s', '1 min', '1 min 30 s', '2 min']
// 'changes the time per set and the default rest': press '03:00' (was '3 min') → defaultRestSeconds 180
it('writes a default rest that is not on the list as 00:45'); // updateSettings(db, { defaultRestSeconds: 45 })
// before rendering → '00:45' on the row; the list opens with no radio checked
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/routines/RoutineEditorScreen.test.tsx src/features/settings`. Expected: FAIL (`dismiss` não é chamado; a linha mostra `2 min`).

- [ ] **Step 3: Implementar** — `Keyboard.dismiss()` no `onPress` de `RestField`; `clock(...)` em `options.ts`; `format: formatClockTime` em `defaultRest`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/routines/RestField.tsx src/features/routines/RoutineEditorScreen.test.tsx src/features/settings/options.ts src/features/settings/SettingsScreen.tsx src/features/settings/SettingsScreen.test.tsx
git commit -m "fix: leave only the rest field outlined while its list is open, and write the default rest as 01:30"
```

### Task 2: A edição da ficha lembra o nome da variação

Desenho, seção 1, item 3. Sem tela: a chave é a da tela 34.

**Files:**

- Modify: `src/features/routines/useRoutineEditor.ts`
- Test: `src/features/routines/useRoutineEditor.test.tsx`, `src/features/routines/RoutineEditorScreen.test.tsx`

**Interfaces:**

- Consumes: `setVariationNameAt(draft, index, name: string | null)` de `routineDraftOps.ts`; `turnVariationsOn`, `turnVariationsOff`, `save` de `RoutineEditor` (sem mudança de assinatura).
- Produces: nada novo no tipo `RoutineEditor`.

Regras:

- `EditorState` ganha `variationNameMemory: string | null`, `null` em `loadState` (também quando o editor é pedido para outra ficha).
- `turnVariationsOff()`, quando desliga (uma variação só), guarda na memória o nome que a variação tinha naquele momento (`draft.variations[0]?.name ?? null`, inclusive um nome digitado e não salvo) e põe `null` no rascunho, como hoje.
- `turnVariationsOn()`: com uma variação só, sem nome no rascunho e com memória, devolve o nome (`setVariationNameAt(draft, 0, memória)`) e esvazia a memória. Assim uma ficha que só desligou e religou volta a "Nada mudou".
- `save()` com a chave desligada esvazia a memória: o nome "só se perde ao salvar com a chave desligada". Salvar com a chave ligada não mexe nela.
- A memória nunca vai para o banco e some com o editor.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useRoutineEditor.test.tsx, describe 'the variations switch'
// 'turns them off dropping the custom name of the only variation' keeps its first half (off → name null,
// dirty true); its end changes: on again → name 'Foco peito', dirty false
it('brings back a name typed before the switch was turned off'); // setVariationName(0, 'Peito') → off → on → 'Peito'
it('forgets the name once the routine is saved with the switch off');
// 'Foco peito' → off → save() → on → name null
it('forgets the name when it is asked for another routine'); // off on X; rerender with Y (one variation 'Costas'
// …) and back is a fresh load: no name carried between routines

// RoutineEditorScreen.test.tsx, describe 'RoutineEditorScreen: variation switch'
it('shows the custom name again after the switch is turned off and on, and saving changes nothing');
// 'Foco peito' → switch off → on → tab 'Foco peito', field 'Nome desta variação' = 'Foco peito' →
// Salvar → expectWarning('Nada mudou')
// 'turns off a single named variation and saves it without the name' stays; it gains, after the save:
// switch on → the field shows the automatic label 'C'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/routines`. Expected: FAIL (religar deixa o nome nulo).

- [ ] **Step 3: Implementar a memória em `useRoutineEditor`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/routines/useRoutineEditor.ts src/features/routines/useRoutineEditor.test.tsx src/features/routines/RoutineEditorScreen.test.tsx
git commit -m "feat: remember the custom variation name while the routine editor is open"
```

### Task 3: A coluna "carga" de um exercício por tempo sem carga sai da visão em números

Desenho, seção 1, item 4. Tela 30, sem a coluna do meio.

**Files:**

- Modify: `src/domain/analysis/comparison.ts`, `src/features/analysis/NumbersView.tsx`, `src/features/analysis/NumberBlock.tsx`, `src/features/analysis/PositionSummary.tsx`, `src/features/analysis/ExerciseEvolutionScreen.tsx`
- Test: `src/domain/analysis/comparison.test.ts`, `src/features/analysis/NumbersView.test.tsx`, `src/features/analysis/ExerciseEvolutionScreen.test.tsx`

**Interfaces:**

- Consumes: `EvolutionPoint` (`workSets: SessionSet[]`, cada uma com `loadGrams`) de `evolution.ts`; `NUMBER_HEADERS`, `SUMMARY_HEADERS`, `NumberRow`, `PositionCard` de `comparison.ts`; `Evolution` de `useEvolution.ts`.
- Produces:

```ts
// comparison.ts
export type ColumnIndex = 0 | 1 | 2;
/**
 * The columns the numbers view shows: all three, except for an exercise by time when no work set of
 * any workout in `points` (the period) had a load: then the "carga" column (1) is left out.
 */
export function visibleColumns(points: readonly EvolutionPoint[], measure: Measure): readonly ColumnIndex[];
/** The entries of a triple at those columns, in order. */
export function pickColumns<T>(triple: readonly [T, T, T], columns: readonly ColumnIndex[]): T[];
// NumberBlock.tsx — new prop, default [0, 1, 2]
columns?: readonly ColumnIndex[];
// spokenColumns takes what is already picked
export function spokenColumns(headers: readonly string[] | undefined, values: readonly Value[], diffs: readonly Diff[] | null): string[];
// PositionSummary.tsx — new required prop
columns: readonly ColumnIndex[];
```

Regras:

- "Teve carga" é `loadGrams > 0` numa série de trabalho do ponto (`workSets` já são só as de trabalho, da medida mostrada). Basta um treino do período: a coluna aparece para todos.
- A mesma escolha vale para os nomes das colunas (`NumbersHeader`), para cada bloco (valores, diferenças e o que o leitor de tela diz) e para o resumo por posição ("carga média" sai junto). As colunas que ficam se repartem a largura, como hoje as três.
- `NumbersHeader` e `NumbersView` calculam `visibleColumns(evolution.points, evolution.measure)`; `ExerciseEvolutionScreen` passa o mesmo `columns` ao `NumberBlock` do `renderItem`. `numberRows` e `positionSummary` não mudam: continuam devolvendo três valores.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// comparison.test.ts
expect(visibleColumns(repsPoints, 'reps')).toEqual([0, 1, 2]);
expect(visibleColumns(plankPointsAllZeroLoad, 'time')).toEqual([0, 2]);
expect(visibleColumns(plankPointsOneWith10kg, 'time')).toEqual([0, 1, 2]); // a single set with 10 kg is enough
expect(visibleColumns([], 'time')).toEqual([0, 2]);
expect(pickColumns(['a', 'b', 'c'], [0, 2])).toEqual(['a', 'c']);

// NumbersView.test.tsx
// 'shows the timed columns and the sentence about timed sets for a plank' (timeSets have no load) changes:
// headers 'maior tempo' and 'tempo total' only, no 'carga'; the latest block has no '0' value and no '='
// (the '=' was the difference of the load column)
it('keeps the "carga" column of a plank when a workout of the period had a load');
// one doExercise with { kind: 'work', measure: 'time', loadGrams: 10_000, seconds: 45 } → 'carga' header,
// '10' in that block and '0' in the other
it('leaves "carga média" out of the summary per position of a plank with no load'); // two positions
it('does not read the "carga" of a plank with no load to the screen reader');
// the block's accessibilityLabel has 'maior tempo 1 min 10 s' and 'tempo total 1 min 55 s', no 'carga'

// ExerciseEvolutionScreen.test.tsx
it('draws two columns in the numbers view of a plank with no load, also in the long list');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/comparison.test.ts src/features/analysis`. Expected: FAIL.

- [ ] **Step 3: Implementar `visibleColumns`, `pickColumns` e as colunas nas três peças da visão em números**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis/comparison.ts src/domain/analysis/comparison.test.ts src/features/analysis/NumbersView.tsx src/features/analysis/NumbersView.test.tsx src/features/analysis/NumberBlock.tsx src/features/analysis/PositionSummary.tsx src/features/analysis/ExerciseEvolutionScreen.tsx src/features/analysis/ExerciseEvolutionScreen.test.tsx
git commit -m "feat: leave the load column out of the numbers of a timed exercise never done with a load"
```

### Task 4: As séries por tempo em relógio na lista "Treinos com este exercício"

Desenho, seção 1, item 5.

**Files:**

- Modify: `src/domain/analysis/evolution.ts`, `src/features/analysis/ChartsView.tsx`
- Test: `src/domain/analysis/evolution.test.ts`, `src/features/analysis/ExerciseEvolutionScreen.test.tsx`

**Interfaces:**

- Consumes: `formatTableTime` de `src/domain/measure.ts` (`"0:45"`, `"1:10"`).
- Produces:

```ts
// evolution.ts
/** One set as the list writes it: "70 × 10" by reps, "0:50" or "10 kg × 0:45" by time. */
export function setLine(set: SessionSet): string;
/** What goes between two sets of a line: ", " by reps, " · " by time (the sets of a line share a measure). */
export function setsSeparator(sets: readonly SessionSet[]): string;
/** "70 × 10, 75 × 8" by reps; "0:50 · 10 kg × 0:45" by time. */
export function setsLine(sets: readonly SessionSet[]): string;
```

Regras:

- Só a escrita das séries por tempo muda: o relógio no lugar de `formatSetTime`, e " · " no lugar de ", ". O total ("total 1 min 50 s"), o rótulo do ponto selecionado e as diferenças continuam por extenso.
- `unbreakableSetsLine` (`ChartsView.tsx`) usa `setsSeparator`: os espaços dentro de uma série viram não separáveis, os do separador não, e a linha continua quebrando só entre séries.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// evolution.test.ts — the existing expectation '50 s, 10 kg × 45 s' becomes:
expect(setsLine(pointAt(0, plank).workSets)).toBe('0:50 · 10 kg × 0:45');
expect(setsLine(pointAt(7, points).workSets)).toBe('70 × 10, 75 × 8'); // by reps, unchanged
expect(setLine(timeSet(1, 60))).toBe('1:00'); // the file's timeSet(completedAt, seconds, loadGrams = 0); import setLine
expect(setsSeparator([])).toBe(', ');

// ExerciseEvolutionScreen.test.tsx, 'shows the time charts and the line about timed sets for a plank':
// row.getByText('1:00 · 0:50') (was '1 min, 50 s'); 'total 1 min 50 s' unchanged
it('breaks a long line of timed sets only at the dots');
// eight timed sets with a load ({ kind: 'work', measure: 'time', loadGrams: 10_000, seconds: 45 }; timeSets has
// no load, so its sets have no space to protect): inside each '10 kg × 0:45' the spaces are NO_BREAK_SPACE, and
// ' · ' (plain spaces) between them
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/evolution.test.ts src/features/analysis/ExerciseEvolutionScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar `setLine`, `setsSeparator`, `setsLine` e o separador em `unbreakableSetsLine`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis/evolution.ts src/domain/analysis/evolution.test.ts src/features/analysis/ChartsView.tsx src/features/analysis/ExerciseEvolutionScreen.test.tsx
git commit -m "feat: write the timed sets of the evolution list as clocks joined by a dot"
```

### Task 5: Os filtros por grupo na lista de exercícios das Análises

Desenho, seção 1, item 6. A fileira é a da aba Exercícios (`GroupFilterStrip`).

**Files:**

- Modify: `src/db/repositories/analysisQueries.ts`, `src/features/analysis/ExercisesSection.tsx`
- Test: `src/db/repositories/analysisQueries.test.ts`, `src/features/analysis/ExercisesSection.test.tsx`, `src/features/analysis/AnalysisExerciseRow.test.tsx` (as fixtures `squat` e `press`, que montam um `AnalysisExerciseItem` à mão, ganham `groupId`; é o único teste que faz isso no HEAD)

**Interfaces:**

- Consumes: `GroupFilterStrip({ groups, selectedId, onSelect })` de `src/features/exercises/GroupFilterStrip.tsx`; `useMuscleGroups()` de `src/features/exercises/useMuscleGroups.ts`; `matchesQuery`.
- Produces: `AnalysisExerciseItem` ganha `groupId: string` (o `muscleGroups.id`, uma coluna a mais no `select`; a consulta, os filtros e a ordem não mudam).

Regras:

- A fileira fica logo abaixo da busca, com "Todos" primeiro e todos os grupos de `useMuscleGroups()`, na ordem da aba Exercícios. A escolha vive na seção, como a busca, e volta a "Todos" quando a seção é deixada.
- A lista mostra os itens do grupo escolhido que batem com a busca. Um grupo que deixou de existir (o último exercício dele saiu) volta a "Todos", como em `useExerciseFilter`. Os arquivados com treino continuam aparecendo, no grupo deles.
- Um grupo sem exercício feito mostra "Nenhum exercício encontrado", o texto de hoje para uma busca sem resultado. Sem nenhum exercício feito, o estado vazio de hoje, e a fileira aparece igual.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// analysisQueries.test.ts
it('gives the muscle group id of each exercise'); // listAnalysisExercises(db)[0]?.groupId === the group's id

// ExercisesSection.test.tsx
it('shows the muscle group chips under the search, "Todos" first and selected');
// within(getByTestId('group-filter')): 'Todos' then the groups in the order of the Exercícios tab
it('lists only the exercises of the chosen group, and all of them again on "Todos"');
it('combines the chosen group with the search');
it('keeps an archived exercise with workouts under its group');
it('says "Nenhum exercício encontrado" for a group with no exercise done');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/analysisQueries.test.ts src/features/analysis/ExercisesSection.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar o `groupId` na consulta e a fileira na seção**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/analysisQueries.ts src/db/repositories/analysisQueries.test.ts src/features/analysis/ExercisesSection.tsx src/features/analysis/ExercisesSection.test.tsx src/features/analysis/AnalysisExerciseRow.test.tsx
git commit -m "feat: filter the exercises of the analyses by muscle group"
```

### Task 6: O simulador usa a média das repetições da última sessão

Desenho, seção 1, item 7.

**Files:**

- Modify: `src/domain/analysis/simulator.ts`
- Test: `src/domain/analysis/simulator.test.ts`, `src/features/analysis/SimulatorSection.test.tsx`

**Interfaces:**

- Consumes: nada novo.
- Produces: `fromLastSession(sets)` com a mesma assinatura: `{ sets: sets.length, reps: Math.round(média das repetições), loadGrams: a maior carga }`; `null` sem séries. O comentário diz isso.

Regras:

- A média é a de todas as séries de trabalho da sessão que `getLastRepsSession` devolve; `Math.round` arredonda o meio para cima (9,5 → 10). A carga continua a maior do treino (proposta). `heaviestSet` deixa de ser usado aqui (continua em `evolution.ts`).

- [ ] **Step 1: Escrever os testes que falham**

```ts
// simulator.test.ts — 'takes the number of sets and the load and reps of the heaviest set' becomes:
it('takes the number of sets, the rounded average of the reps and the heaviest load');
expect(fromLastSession([{ loadGrams: 70000, reps: 10 }, { loadGrams: 70000, reps: 8 }]))
  .toEqual({ sets: 2, reps: 9, loadGrams: 70000 });
expect(combinationWork({ sets: 2, reps: 9, loadGrams: 70000 })).toBe(1_260_000); // 1.260 kg, as the workout
expect(fromLastSession([{ loadGrams: 60000, reps: 10 }, { loadGrams: 65000, reps: 8 }, { loadGrams: 65000, reps: 10 }]))
  .toEqual({ sets: 3, reps: 9, loadGrams: 65000 }); // 28 / 3 = 9,33
expect(fromLastSession([{ loadGrams: 70000, reps: 10 }, { loadGrams: 70000, reps: 9 }])?.reps).toBe(10); // 9,5

// SimulatorSection.test.tsx
it('fills combination A with the rounded average of the reps, giving the work of the workout');
// a Remada session 70 × 10 and 70 × 8 → 'Repetições da combinação A, 9, toque para digitar',
// 'Carga da combinação A, 70 kg, …', label 'Combinação A, 1.260 kg de trabalho'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/analysis/simulator.test.ts src/features/analysis/SimulatorSection.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar a média em `fromLastSession`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/analysis/simulator.ts src/domain/analysis/simulator.test.ts src/features/analysis/SimulatorSection.test.tsx
git commit -m "feat: fill the simulator with the average reps of the last session"
```

### Task 7: A regra do pé da tela

Desenho, seção 2, "O pé da tela". Só funções puras: nenhuma tela muda nesta tarefa.

**Files:**

- Create: `src/features/workout/footAction.ts`
- Modify: `src/features/workout/exerciseOrder.ts`
- Test: `src/features/workout/footAction.test.ts`, `src/features/workout/exerciseOrder.test.ts`

**Interfaces:**

- Consumes: `WorkoutExercise`; `isDone` de `progress.ts`.
- Produces:

```ts
// exerciseOrder.ts
/**
 * Where "Próximo exercício" leads: the first exercise after `position`, going on from the top of the
 * list once it reaches the end, that was not skipped and has a set still to do. Never `position`
 * itself; null when there is none.
 */
export function nextPendingPosition(exercises: WorkoutExercise[], position: number): number | null;

// footAction.ts
/** The step of a set measured by time: before the time is marked, the stopwatch running, or the fields. */
export type TimedStep = 'start' | 'running' | 'fields';
export type FootInput = {
  padOpen: boolean;
  /** An ended workout opened to be corrected. */
  ended: boolean;
  /** Every set of the exercise is done and no set was chosen: the card says "Séries deste exercício feitas". */
  exerciseComplete: boolean;
  timedStep: TimedStep;
  mode: 'record' | 'correct';
  /** `!ended && isWorkoutComplete(exercises)`: what offered "Encerrar treino" in 1.0.0. */
  finishable: boolean;
  /** `nextPendingPosition(exercises, position)`. */
  nextTarget: number | null;
};
export type FootAction =
  | { type: 'pad' }
  | { type: 'conclude' }
  | { type: 'saveCorrection' }
  | { type: 'startStopwatch' }
  | { type: 'stopStopwatch' }
  | { type: 'nextExercise'; position: number }
  | { type: 'finish' }
  | { type: 'back' };
/** The one thing the foot of the set screen offers: the next thing to do. */
export function footAction(input: FootInput): FootAction;
```

Regras, na ordem em que valem (a primeira que se aplica decide):

1. `padOpen` → `pad`: o pé é o teclado, como hoje.
2. `exerciseComplete`:
   - num treino encerrado: `nextExercise` para `nextTarget`, ou `back` sem ele (num treino encerrado não há "Encerrar treino" nem pulo);
   - num treino em andamento: `finish` com `finishable`; senão `nextExercise` para `nextTarget`. Sem `nextTarget` o treino está necessariamente completo (todo exercício não pulado tem todas as séries feitas), então a regra devolve `finish` também aí, e o pé nunca fica sem ação.
3. `timedStep === 'running'` → `stopStopwatch`.
4. `timedStep === 'start'` → `startStopwatch` (também numa série feita passada para tempo durante a correção: o cartão está no passo do cronômetro).
5. `mode === 'correct'` → `saveCorrection`.
6. Senão → `conclude`.

O treino pausado não é entrada: o pé mostra a mesma ação, esmaecida e sem toque pelo `PausedDim`, como o resto da tela.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// exerciseOrder.test.ts — the file's `exercisesOf(letters)` only knows skipped (upper case) and gives no sets: add a
// helper beside it that builds P = has a pending set, D = every set done, S = skipped; * marks the one at `position`
it('leads to the next exercise with a set to do'); // [D, D*, P, P] at 1 → 2
it('goes on from the top when the end is reached'); // [P, D, D*] at 2 → 0  (the last one done, an earlier one pending)
it('passes over skipped and fully done exercises'); // [D*, S(P), D, P] at 0 → 3
it('never leads to the exercise itself, and gives null when no other has a set to do'); // [P*] → null; [D*, D, S] → null

// footAction.test.ts — one it.each table; base = { padOpen: false, ended: false, exerciseComplete: false,
// timedStep: 'fields', mode: 'record', finishable: false, nextTarget: 2 }
// padOpen (with anything else)                                  → { type: 'pad' }
// a set to do by reps                                           → { type: 'conclude' }
// timedStep 'start'                                             → { type: 'startStopwatch' }
// timedStep 'running'                                           → { type: 'stopStopwatch' }
// a timed set with its time marked ('fields')                   → { type: 'conclude' }
// mode 'correct'                                                → { type: 'saveCorrection' }
// mode 'correct', timedStep 'start' (switched to time)          → { type: 'startStopwatch' }
// exerciseComplete, nextTarget 2                                → { type: 'nextExercise', position: 2 }
// exerciseComplete, nextTarget 0 (wraps to an earlier one)      → { type: 'nextExercise', position: 0 }
// exerciseComplete, finishable, nextTarget null                 → { type: 'finish' }
// exerciseComplete, nextTarget null, not finishable (guard)     → { type: 'finish' }
// the last exercise with a set to do, nextTarget null           → { type: 'conclude' }
// finishable, a tentative extra set chosen (not complete)       → { type: 'conclude' }
// ended, exerciseComplete, nextTarget 3                         → { type: 'nextExercise', position: 3 }
// ended, exerciseComplete, nextTarget null                      → { type: 'back' }
// ended, a set left pending                                     → { type: 'conclude' }
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/footAction.test.ts src/features/workout/exerciseOrder.test.ts`. Expected: FAIL (`footAction` e `nextPendingPosition` não existem).

- [ ] **Step 3: Implementar `nextPendingPosition` e `footAction`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/footAction.ts src/features/workout/footAction.test.ts src/features/workout/exerciseOrder.ts src/features/workout/exerciseOrder.test.ts
git commit -m "feat: add the rule of the single action of the set screen foot"
```

### Task 8: A coluna do treino aberto leva a data dele quando ele não é de hoje

Desenho, seção 1, item 8. A tabela sob os halteres com a comparação ligada (tela 36, a fileira "carga | reps" de cada série).

**Files:**

- Modify: `src/domain/dates.ts`, `src/features/workout/PlateBar.tsx`, `src/features/workout/useLogSet.ts`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/domain/dates.test.ts`, `src/features/workout/PlateBar.test.tsx`, `src/features/workout/useLogSet.test.tsx`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `todayIsoDate`, `formatIsoDayMonth` de `dates.ts`; `Workout.date` (`yyyy-mm-dd`).
- Produces:

```ts
// dates.ts
/** "hoje" when `date` is `today`, else "24/11": the column of the open workout in the comparison table. */
export function dayColumnLabel(date: string, today: string): string;
// PlateBar.tsx — new prop
/** The header of the open workout's column in the comparison table. Default "hoje". */
todayLabel?: string;
// useLogSet.ts — new member of LogSet
todayLabel: string; // dayColumnLabel(workout.date, todayIsoDate()); "hoje" while the workout is not loaded
```

Regras:

- Vale para qualquer treino: um encerrado de outro dia aberto para correção, e também um em andamento que começou antes da meia-noite (a data dele é a do começo). O cabeçalho continua na cor do tipo da série da vez e em negrito, como o "hoje" de hoje. A coluna da vez anterior (`lastLabel`) não muda. `LogSetScreen` passa `todayLabel={logSet.todayLabel}` ao `PlateBar`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// dates.test.ts
expect(dayColumnLabel('2026-12-02', '2026-12-02')).toBe('hoje');
expect(dayColumnLabel('2026-11-24', '2026-12-02')).toBe('24/11');

// PlateBar.test.tsx, describe 'with a lastLabel'
it('writes the given label over the column of the open workout, in the colour of the current set');
// todayLabel '24/11' → column('k2').getByText('24/11') with color colors.accent; no 'hoje'

// useLogSet.test.tsx
it('labels the column of a workout of today "hoje" and of an ended workout of another day with its date');

// LogSetScreen.test.tsx, describe 'in an ended workout'
it('heads the column of an ended workout of another day with its date once the comparison is on');
// a workout ended on 24/11 with an earlier one on 10/11 → turn the comparison on (today: the history button;
// after task 13: the menu switch) → '10/11' and '24/11' headers, no 'hoje'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/dates.test.ts src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar `dayColumnLabel`, `todayLabel` no hook e a prop do `PlateBar`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/dates.ts src/domain/dates.test.ts src/features/workout/PlateBar.tsx src/features/workout/PlateBar.test.tsx src/features/workout/useLogSet.ts src/features/workout/useLogSet.test.tsx src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: head the column of a workout of another day with its date"
```

### Task 9: O cartão do exercício feito

Desenho, seção 2, "O pé da tela", quinto item; tela 36, quadros 5 e 7 (`.v36-done`). Nesta tarefa o pé ainda é o "‹ Anterior / Próximo ›" de hoje; a tarefa 10 troca.

**Files:**

- Create: `src/features/workout/ExerciseDoneCard.tsx`
- Modify: `src/domain/workouts/progress.ts`, `src/features/workout/useLogSet.ts`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/domain/workouts/progress.test.ts`, `src/features/workout/ExerciseDoneCard.test.tsx`, `src/features/workout/useLogSet.test.tsx`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `isDone`, `formatSetTime`; `selectNewAtEnd` de `src/domain/workouts/selection.ts`; `Button` (`variant="outline"`).
- Produces:

```ts
// progress.ts
/**
 * The line of the card of a done exercise: "4 de 4 séries" (done of all, "1 de 1 série" in the
 * singular); when every done work set is measured by time, "3 de 3 séries · tempo total 2 min 15 s".
 */
export function exerciseDoneLine(sets: readonly { kind: SetKind; measure: Measure; seconds: number | null; completedAt: number | null }[]): string;
// useLogSet.ts — new members of LogSet
exerciseComplete: boolean; // every set done and no set chosen (view.selection === null)
addSet(): void; // one more set at the end, as the dashed plate does
// ExerciseDoneCard.tsx
export function ExerciseDoneCard(props: { sets: readonly WorkoutSet[]; onAddSet: () => void }): JSX.Element;
```

Regras:

- `exerciseComplete` = `view.selection === null && sets.length > 0 && sets.every(isDone)`: o estado em que a tela abre, ou volta depois de concluir a última série, quando não há série por fazer. Escolher qualquer halter, o tracejado ou "+ Mais uma série" sai dele; concluir a série a mais volta a ele.
- Nesse estado a fileira de halteres não tem série da vez: o halter provisório que `initialSelection` põe no fim (chave `'tentative'`) sai dos `items`, e o halter tracejado aparece depois do último, como no quadro 5. O resto do hook (o tipo, o número, a "última vez") continua calculado da seleção provisória e não aparece.
- `addSet()` faz o mesmo que `pressItem('add')`: `selectNewAtEnd(sets, kind)`, com a série preenchida como a anterior (o `prefillSet` de hoje). No estado do exercício feito a seleção provisória já é essa mesma série a mais no fim (mesma chave `tentative:${kind}:${n}`), e `choose()` não faz nada com uma chave igual: `addSet()` e o `pressItem('add')` gravam a seleção com `update({ selection: selectNewAtEnd(sets, kind) })` direto, para `view.selection` deixar de ser `null` e o estado sair.
- `ExerciseDoneCard`, no lugar do `SetCard`, com a mesma caixa (`colors.surface1`, raio `radius.xl`, `padding` `spacing.lg`), conteúdo centrado, `paddingTop` 20: "Séries deste exercício feitas" (`body`, `fontFamilies.semiBold`, `colors.text`); embaixo, a 6, `exerciseDoneLine(sets)` (`caption`, `colors.textMuted`); a 14 dele, o `Button` `label="+ Mais uma série"` `variant="outline"`. Não aparece o trabalho: ver as perguntas em aberto.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// progress.test.ts
expect(exerciseDoneLine([warmupDone, workDone, workDone, workDone])).toBe('4 de 4 séries');
expect(exerciseDoneLine([workDone])).toBe('1 de 1 série');
expect(exerciseDoneLine([timed(50), timed(45), timed(40)])).toBe('3 de 3 séries · tempo total 2 min 15 s');
expect(exerciseDoneLine([warmupTimed(30), workDone])).toBe('2 de 2 séries'); // a work set by reps: no time total

// ExerciseDoneCard.test.tsx
it('says "Séries deste exercício feitas" with the line and "+ Mais uma série", which calls onAddSet');

// useLogSet.test.tsx
it('is complete once every set is done, with no current plate and the dashed plate at the end');
// items: every key a set id, none current, the last one state 'add'
it('leaves the complete state for one more set, and comes back to it once that set is done');
// addSet() → exerciseComplete false, a current tentative at the end; confirm() → complete again
it('is not complete while a set is pending, nor while a done set is chosen');

// LogSetScreen.test.tsx
it('shows the card of a done exercise once its last set is concluded'); // 'Séries deste exercício feitas',
// '4 de 4 séries', no 'Concluir série' in the card, no 'Aquecimento'/'Trabalho' selector
it('opens one more set filled like the previous from "+ Mais uma série", as the dashed plate does');
it('writes the time total on the card of a done plank');
// existing tests that complete every set and then look at the set card ('offers one more set after the last one,
// filled like the previous', 'keeps "Encerrar treino" while one more set is written, so more sets can follow',
// and any other that reaches an exercise with every set done) press '+ Mais uma série' first
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/workouts/progress.test.ts src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar `exerciseDoneLine`, `exerciseComplete` e `addSet` no hook, `ExerciseDoneCard` e a troca do cartão em `LogSetScreen`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/workouts/progress.ts src/domain/workouts/progress.test.ts src/features/workout/ExerciseDoneCard.tsx src/features/workout/ExerciseDoneCard.test.tsx src/features/workout/useLogSet.ts src/features/workout/useLogSet.test.tsx src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: show the card of a done exercise with one more set on offer"
```

### Task 10: O pé de uma ação só, e as setas no alto

Desenho, seção 2, "O pé da tela"; tela 36, opção B (quadro 3) e quadros 5, 6 e 7.

**Files:**

- Create: `src/features/workout/LogSetFoot.tsx`
- Modify: `src/features/workout/ExerciseNav.tsx`, `src/features/workout/SetCard.tsx`, `src/features/workout/TimedSetSteps.tsx`, `src/features/workout/useLogSet.ts`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/features/workout/LogSetFoot.test.tsx`, `src/features/workout/TimedSetSteps.test.tsx`, `src/features/workout/useLogSet.test.tsx`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `footAction`, `FootAction`, `TimedStep` de `footAction.ts` e `nextPendingPosition`, `nextPosition`, `previousPosition` de `exerciseOrder.ts` (tarefa 7); `exerciseComplete` (tarefa 9); `isWorkoutComplete`, `isExerciseDone`; `EndWorkoutDialog` (já em `LogSetScreen`); `Icon` (`check`, `play`, `stop`, `finish`, `back`, `chevron-right`).
- Produces:

```ts
// LogSetFoot.tsx
export function LogSetFoot(props: {
  action: Exclude<FootAction, { type: 'pad' }>;
  /** The colour of the kind of the set: conclude, save, start and stop. */
  color: string;
  /** For conclude and saveCorrection: `canConfirm`. The others are always enabled. */
  enabled: boolean;
  /** The name under "Próximo exercício". */
  nextName?: string;
  onPress: () => void;
}): JSX.Element;
/** How long the foot ignores presses after its action changed type: a double tap would land on the new one. */
export const ACTION_CHANGE_GUARD_MS = 500;
// ExerciseNav.tsx — now the row at the top: "‹ Exercício 2 de 3 ›"
type Props = {
  exercises: WorkoutExercise[];
  position: number;
  onGo: (position: number) => void;
  /** Given, the right arrow calls it with its target instead of `onGo`. The left arrow always calls `onGo`. */
  onNext?: (position: number) => void;
};
// useLogSet.ts — new member of LogSet
timedStep: TimedStep; // measure 'time' and no time marked: 'running' with the stopwatch on, else 'start'; otherwise 'fields'
// SetCard.tsx — Editing loses canConfirm and onConfirm
// TimedSetSteps.tsx
export function StopwatchStart(props: { onType: () => void; onPressUnit: () => void }): JSX.Element;
export function StopwatchRunning(props: { color: string; elapsedSeconds: number }): JSX.Element;
```

Regras do pé (`LogSetFoot`, quadros 3, 5, 6 e 7, `.v36-go.big`):

- Botão da largura toda, altura 64, raio `radius.lg`, conteúdo centrado com `gap` 10; texto `heading` com `fontFamilies.semiBold` e `fontSize` 20; ícone 22.
- `conclude`: "Concluir série", ícone `check`; `saveCorrection`: "Salvar correção", ícone `check`; `startStopwatch`: "Iniciar cronômetro", ícone `play`; `stopStopwatch`: "Parar", ícone `stop`. Os quatro cheios em `color` (azul do aquecimento, amarelo do trabalho, como o botão do cartão de hoje), texto e ícone em `colors.background`. `enabled` falso: `accessibilityState={{ disabled: true }}`, sem toque, opacidade 0,4.
- `nextExercise`: cheio em `colors.accent`, duas linhas sem ícone: "Próximo exercício ›" e, embaixo, `nextName` (`caption`, `colors.background` com opacidade 0,75); `accessibilityLabel` `` `Próximo exercício, ${nextName}` ``.
- `finish`: contornado (borda 1,5 `colors.accent`, sem fundo), ícone `finish` e "Encerrar treino" em `colors.accent` (quadro 7).
- `back`: contornado em `colors.line2`, ícone `back` e "Voltar" em `colors.text`.
- Todos com `accessibilityRole="button"`. O pé guarda a hora (`Date.now()`) em que o tipo da ação mudou e ignora toques por `ACTION_CHANGE_GUARD_MS`; a primeira ação depois de montar não tem trava.

Regras da tela:

- `LogSetScreen` calcula `footAction({ padOpen: pad !== null, ended, exerciseComplete: logSet.exerciseComplete, timedStep: logSet.timedStep, mode: logSet.mode, finishable, nextTarget: nextPendingPosition(workout.exercises, position) })`. `pad` → o `NumberPad` de hoje, no lugar do pé. Senão `LogSetFoot`, num `View` `testID="log-set-foot"` fora da `ScrollView` e dentro do `PausedDim`: `conclude`/`saveCorrection` → `logSet.confirm()` com `enabled={logSet.canConfirm}`; `startStopwatch` → `logSet.startStopwatch()`; `stopStopwatch` → `logSet.stopStopwatch()`; `nextExercise` → `goTo(position)` (nunca pergunta: o exercício está com todas as séries feitas); `finish` → `setEndAsked(true)` (o `EndWorkoutDialog` de hoje); `back` → `router.back()`.
- Com o teclado aberto não há "Concluir série": "OK" grava o número no campo e o pé volta. Saem `confirmWithPad` e os campos `canConfirm`/`onConfirm` de `Editing`; `padOverride` fica, só para o `lastTimeWith` (a linha "última vez" acompanha o número digitado). O parâmetro `override` de `confirm` e `canConfirmWith` saem do hook (o pé chama `confirm()`); `PadOverride` fica, só para `lastTimeWith`. Em `useLogSet.test.tsx`: sai 'confirms with the numbers of the pad in place of the ones on the card'; 'saves a timed set with the seconds on the pad' passa a marcar o tempo com `setSeconds` e a olhar `canConfirm` (0 e 6000 recusados, 45 aceito); 'writes nothing while the stopwatch runs' troca `canConfirmWith` / `confirm({ seconds })` por `setSeconds`, `canConfirm` e `confirm()`; e os que usam `confirm({ seconds })` ou `confirm({ reps })` só como atalho ('saves a set switched to time on a repetitions exercise…', 'opens a done timed set with its stored time and load…', 'corrects a done timed set to repetitions…', 'offers the seconds of the last time, else the planned ones, to type', 'gives each plate the measure and the seconds of its own set') chamam `setSeconds` / `setReps` antes de `confirm()`.
- `SetCard` perde o botão de concluir: no passo dos campos, a "última vez" e os dois valores; no passo do cronômetro, `StopwatchStart` (o relógio em `0:00`, o seletor da unidade e "digitar o tempo") e `StopwatchRunning` (só o tempo correndo). `SetCard` deriva `'typing'` de `logSet.timedStep === 'start'` com o teclado aberto no tempo; `useLogSet.timedStep` é a única conta do passo.
- `ExerciseNav` vira a fileira do alto, no lugar de "Exercício 2 de 3" do cabeçalho (o `Tag` do grupo continua à direita): seta, texto, seta, com `gap` 8. Cada seta é uma caixa de 30 × 30, borda 1 `colors.line2`, raio `radius.sm`, ícone `back` / `chevron-right` 16 em `colors.textSecondary`, `hitSlop` 7 (44 de toque); `accessibilityLabel` `` `Ir para o exercício anterior, ${nome}` `` e `` `Ir para o próximo exercício, ${nome}` ``. Sem exercício anterior ou seguinte (`previousPosition` / `nextPosition`, que pulam os pulados), a seta daquele lado não aparece e fica um espaço vazio de 30, para o texto não pular. A da direita continua com `onNext={asksBeforeNext ? () => setSkipAsked(true) : undefined}` (regra da 1.0.0); a da esquerda nunca pergunta. Com o teclado aberto o cabeçalho continua sendo o nome do exercício e o número da série, sem setas. `onFinish` e o `EndButton` saem de `ExerciseNav`.
- Sair da correção: em `useLogSet.pressItem`, tocar no halter da série feita que está em correção (`mode === 'correct'` e a mesma `setId`) volta à série da vez (`update({ selection: null })`), largando o que foi mexido. Tocar de novo numa série por fazer já escolhida continua não fazendo nada.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// LogSetFoot.test.tsx
it('writes each action with its icon: "Concluir série", "Salvar correção", "Iniciar cronômetro", "Parar"');
// each Icon of the foot has testID `foot-icon-${name}`: foot-icon-check, foot-icon-play, foot-icon-stop,
// foot-icon-finish, foot-icon-back; nextExercise has none
it('fills the set actions with the colour of the kind and writes them in the background colour');
it('writes "Próximo exercício ›" with the name under it, and says both to the screen reader');
it('outlines "Encerrar treino" in the accent, and "Voltar" in the line colour');
it('takes no press while disabled'); // enabled false → onPress not called, accessibilityState disabled
it('ignores presses for 500 ms after the action changes, and not on the first action');
// jest.spyOn(Date, 'now'); rerender from conclude to nextExercise → a press at +100 ms is ignored, at +600 ms calls

// TimedSetSteps.test.tsx — replace the button tests:
it('starts with "0:00", the unit selector and "digitar o tempo", and no button to start');
it('shows only the running time while the stopwatch runs');

// useLogSet.test.tsx
it('gives the step of a timed set: start, running, then the fields once the time is marked');
it('leaves the correction when the set under correction is pressed again'); // mode back to 'record', edits dropped
it('keeps the adjustments when a pending set already chosen is pressed again');

// LogSetScreen.test.tsx — describe 'the foot'
it('shows "Concluir série" at the foot, outside the card, and records the set from there');
// within(getByTestId('log-set-foot')); the card (testID of SetCard) has no 'Concluir série'
it('disables "Concluir série" at the foot while the card cannot be saved');
it('shows "Salvar correção" while a done set is corrected, and goes back to the set of the turn when it is pressed again');
// Review Focus 3: a fully done exercise → press its first plate → 'Salvar correção' disabled → press it again →
// 'Séries deste exercício feitas' and the foot 'Próximo exercício'
it('turns the foot into "Próximo exercício" with the name once every set is done, and opens it');
it('points "Próximo exercício" back to an earlier exercise with sets to do when the last one is done'); // Review Focus 2
it('passes over skipped and fully done exercises when choosing the next one');
it('shows "Concluir série" on the last exercise while it has sets to do');
it('shows "Encerrar treino" once the whole workout is done or skipped, and asks before ending');
// the 'ending the workout once everything is done' tests move here: 'Encerrar o treino?', 'Cancelar' does
// nothing, 'Encerrar' ends once even with two taps and opens the finished workout
it('shows "Concluir série" for one more set of a finished workout, and "Encerrar treino" again after it');
it('shows the number pad in place of the foot, with no "Concluir série", and the action again after OK');
it('dims the foot with the rest of the screen while paused, and it takes no touch');
// describe 'sets measured by time'
it('starts and stops the stopwatch from the foot, then concludes the set from it');
it('ignores a second tap on "Parar" that lands on "Concluir série"'); // Review Focus 1: fake timers; the set stays pending
it('offers "Iniciar cronômetro" at the foot when a done set is switched to time while corrected'); // Review Focus 3
// describe 'the arrows at the top'
it('puts the arrows beside "Exercício 2 de 3", with no arrow on a side that has no exercise');
it('asks before skipping from the right arrow when no work set is done'); // the describe 'on "Próximo" with no
// work set done' moves to the arrow label; its tests keep what they prove
it('never asks on the left arrow');
it('hides the arrows while the number pad is open');
// describe 'in an ended workout'
it('never offers "Encerrar treino": "Próximo exercício" to the next one with a set to do, else "Voltar"'); // Review Focus 5
// tests that go away, with what they proved now proved above: 'pins "‹ Anterior" and "Próximo ›" at the bottom…',
// 'has no swap and skip buttons at the bottom any more', 'hides the navigation while the number pad is open and
// brings it back after OK', 'records the number typed on the pad when "Concluir série" is pressed without OK',
// 'saves the number typed on the pad when "Salvar correção" is pressed without OK', 'records the reps typed on
// the pad together with the load already on the card', 'disables "Concluir série" while the pad text is empty',
// 'saves the typed seconds when "Concluir série" is pressed with the pad open', 'records the load typed on the
// pad together with the time on the card'; every other test finds "Concluir série", "Salvar correção",
// "Iniciar cronômetro" and "Parar" at the foot. 'brings "Próximo ›" back when a set is undone, and takes
// "Encerrar treino" back when it is done again' (still through "Mais opções" → "Desfazer série" until task 11)
// now reads the foot: "Concluir série" after the undo, "Encerrar treino" again after concluding it. The tests
// 'shows where "Anterior" and "Próximo" lead…' and 'leads "Anterior" and "Próximo" by the new order…' move to
// the arrow labels
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar `LogSetFoot`, as setas em `ExerciseNav`, `timedStep` e o toque que sai da correção no hook, e tirar os botões de `SetCard` e `TimedSetSteps`; ligar tudo em `LogSetScreen`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/LogSetFoot.tsx src/features/workout/LogSetFoot.test.tsx src/features/workout/ExerciseNav.tsx src/features/workout/SetCard.tsx src/features/workout/TimedSetSteps.tsx src/features/workout/TimedSetSteps.test.tsx src/features/workout/useLogSet.ts src/features/workout/useLogSet.test.tsx src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: give the set screen a foot with one action and move the exercise arrows to the top"
```

### Task 11: Remover uma série feita; o fim de "Desfazer série"

Desenho, seção 2, "Remover uma série", itens 1, 3, 4 e 5; tela 36, quadro 10 (`.v36-link`).

**Files:**

- Modify: `src/db/repositories/workouts.ts`, `src/features/workout/useLogSet.ts`, `src/features/workout/SetCard.tsx`, `src/ui/Icon.tsx` (só o comentário de `undo`)
- Test: `src/db/repositories/workouts.sets.test.ts`, `src/features/workout/useLogSet.test.tsx`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `useAttempt` pelo `run` do hook; `Icon` `close`.
- Produces:

```ts
// workouts.ts
/**
 * Deletes a set, done or pending, and closes the gap in the positions. Never the last set of the
 * exercise. The workout clock, its status and its times are not changed.
 */
export function removeSet(db: Db, setId: string): void;
// uncompleteSet is deleted: nothing turns a done set back to pending any more.
// useLogSet.ts — LogSet loses `menu`, `uncomplete` and `remove`, and gains:
canRemove: boolean; // the exercise has more than one set
selectedSetId: string | null; // the stored set the card is on; null for a tentative one
removeSet(setId: string): void; // run('remover série', …); nothing for an unknown set or when !canRemove
```

Regras:

- `removeSet` deixa de recusar uma série feita (sai a mensagem "Desfaça a série antes de remover."); continua recusando a última série do exercício com "O exercício precisa de pelo menos uma série.". Num treino em andamento, `lastSetAt` e `elapsedAtLastSetMs` ficam como estão (como fazia `uncompleteSet`); num encerrado, a situação (`completed` / `incomplete`), o início, o fim e a duração ficam.
- O hook remove pelo `run` de hoje (trava contra toque duplo, `useAttempt`, `notifyWorkoutsChanged`, volta à série da vez). Remover a série em correção, ou com o cronômetro rodando, volta à série da vez sem gravar nada além da remoção.
- `SetCard`: o `Menu` (⋮) sai do cabeçalho. Em `mode === 'correct'`, no passo dos campos, abaixo das repetições (ou do tempo), a 18: um `Pressable` centrado de altura mínima 44, `accessibilityRole="button"`, com o ícone `close` 15 e "Remover série" (`label`, `fontFamilies.semiBold`) em `colors.danger`, que chama `logSet.removeSet(id)` com `id = logSet.selectedSetId` (`string | null`; em correção nunca é `null`, e com `null` o toque não faz nada). Com `!canRemove`, `accessibilityState={{ disabled: true }}`, sem toque e opacidade 0,4.
- Não sobra nenhum "Desfazer série" no app: era só o ⋮ do cartão. Continuam como estão os outros "Desfazer", que são de outras coisas: "pulado, toque para desfazer" do resumo (o pulo do exercício, proposta do desenho), "Desfazer falta" do dia e de Hoje, e o "Desfazer" dos avisos de arquivar. O ícone `undo` fica (é deles); o comentário dele em `Icon.tsx` passa a dizer "Desfazer falta and the undo of the archive toasts".

- [ ] **Step 1: Escrever os testes que falham**

```ts
// workouts.sets.test.ts — describe 'correctSet, uncompleteSet and removeSet' becomes 'correctSet and removeSet'
// 'returns a done set to pending' (in that describe) and 'clears the seconds when a timed set is undone, keeping its
// measure' (in a later describe) go away with uncompleteSet; 'leaves nothing half written when a step fails' loses
// only its `uncompleteSet(db, 'unknown-set')` line; 'removes a pending set and closes the gap; refuses a done set and
// the last set' is replaced by the first test below
it('removes a pending or a done set and closes the gap; refuses the last set');
// complete the warm-up, removeSet(warmup) → gone, positions [0, 1]; … the last one →
// 'O exercício precisa de pelo menos uma série.'
it('removes a done set of a running workout without moving its clock'); // lastSetAt and elapsedAtLastSetMs unchanged
it('removes a done set of an ended workout, keeping its status, start, end and duration');

// useLogSet.test.tsx — the `menu` assertions ('remove' in 'opens on the first pending set, with the planned numbers',
// null in 'records only one tentative set…', 'uncomplete' in 'corrects a done set, changing its kind…') go away;
// 'ignores every write for the cooldown after one went through, then accepts them again' writes with
// `result.current.removeSet(first.id)` in place of `uncomplete()` (the set stays inside the cooldown, leaves after it);
// and these are added:
it('removes the set under correction and goes back to the set of the turn');
it('removes a pending set by its id');
it('cannot remove the only set of an exercise'); // canRemove false; removeSet changes nothing, no error logged

// LogSetScreen.test.tsx
it('has no three-dots menu on the set card'); // no 'Mais opções'
it('offers "Remover série" under the reps of a done set, and the set leaves the workout');
// press a done plate → 'Remover série' → getWorkout sets one fewer, the set id gone, 'Salvar correção' gone
it('greys out "Remover série" on the only set of an exercise'); // Review Focus 4
it('removes a done set of an ended workout without changing its times'); // Review Focus 4
// replaced: 'returns a done set to pending from the menu', 'removes a pending set from the menu, and shows the
// reason when it is the only one'; 'brings "Próximo ›" back when a set is undone, and takes "Encerrar treino" back
// when it is done again' becomes 'keeps "Encerrar treino" after a done set of a finished workout is removed'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/workouts.sets.test.ts src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar** — `removeSet` sem a recusa da série feita; apagar `uncompleteSet`; o hook sem `menu`/`uncomplete`/`remove` e com `canRemove`, `selectedSetId`, `removeSet`; o "Remover série" do cartão.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS, e `grep -rn "uncompleteSet\|Desfazer série" src` sem resultado.

- [ ] **Step 5: Commit**

```bash
git add src/db/repositories/workouts.ts src/db/repositories/workouts.sets.test.ts src/features/workout/useLogSet.ts src/features/workout/useLogSet.test.tsx src/features/workout/SetCard.tsx src/features/workout/LogSetScreen.test.tsx src/ui/Icon.tsx
git commit -m "feat: remove a done set from the workout instead of undoing it"
```

### Task 12: Segurar o halter mostra o X que remove a série

Desenho, seção 2, "Remover uma série", itens 2, 3 e 5; tela 36, quadros 8 e 9 e o sinal 1 (`.v36-badge`, `.v36-hint`, `.v36-s.dim`, `.v36-s.held`).

**Files:**

- Create: `src/features/workout/RemoveSetOverlay.tsx`
- Modify: `src/features/workout/PlateBar.tsx`, `src/features/workout/Plate.tsx`, `src/features/workout/useLogSet.ts`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/features/workout/RemoveSetOverlay.test.tsx`, `src/features/workout/PlateBar.test.tsx`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `removeSet(setId)`, `canRemove` (tarefa 11); o padrão de `measureInWindow` de `src/ui/Menu.tsx`.
- Produces:

```ts
// PlateBar.tsx
/** Where a plate is in the window: what the X of the held plate is placed by. */
export type PlateAnchor = { x: number; y: number; width: number };
// PlateBarItem — new field
removable?: boolean; // a stored set of an exercise with more than one set
// Props — new
/** The plate showing its X: the others fade, the tables give way to the line that explains the gesture. */
armedKey?: string;
/** A long press on a removable plate: called at once with null, then again with where the plate is. */
onLongPressItem?: (key: string, anchor: PlateAnchor | null) => void;
/** The "Remover série" accessibility action of a removable plate. */
onRemoveItem?: (key: string) => void;
// Plate.tsx — new prop
held?: boolean; // drawn at 1.12 of its size
// RemoveSetOverlay.tsx
export function RemoveSetOverlay(props: {
  anchor: PlateAnchor | null;
  /** The plate's label ("trab. 3"): the X says "Remover trab. 3". */
  label: string;
  onRemove: () => void;
  onCancel: () => void;
}): JSX.Element;
```

Regras:

- `useLogSet` marca `removable: slot.setId !== null && canRemove` em cada item; o tracejado e o provisório nunca. Na única série do exercício o segurar não faz nada: o X não aparece.
- Segurar (o `onLongPress` do `Pressable` de cada coluna, demora padrão) chama `onLongPressItem(key, null)` na hora e mede o halter com `measureInWindow` (como o `Menu`), chamando de novo com `{ x, y, width }` quando a medida chega. O toque curto continua escolhendo a série.
- `LogSetScreen` guarda `armed: { key: string; anchor: PlateAnchor | null } | null`, passa `armedKey={armed?.key}` e desenha `RemoveSetOverlay` enquanto `armed` existir. Remover: `logSet.removeSet(key)` e `armed` nulo. Cancelar: `armed` nulo.
- `PlateBar` com `armedKey`: as outras colunas com opacidade 0,28; o halter segurado com `held`; as tabelas e os rótulos das linhas saem, e no lugar, a 10 da fileira, a linha "Toque no X para remover a série · toque fora para cancelar" (`caption`, `colors.textMuted`), como nos quadros 8 e 9.
- `RemoveSetOverlay`: um `Modal` transparente, sem animação, com `statusBarTranslucent` e `onRequestClose={onCancel}` (o botão voltar cancela). Embaixo, um `Pressable` da tela inteira, transparente, `accessibilityRole="button"`, `accessibilityLabel="Cancelar remoção"`, que cancela: é o "tocar em qualquer outro lugar". Em cima, o X: círculo de 26 em `colors.danger`, com o ícone `close` 15 em `colors.background` e um anel de 3 em `colors.background` (borda), `hitSlop` 9; `accessibilityRole="button"`, `` accessibilityLabel={`Remover ${label}`} ``. Posição: `left = anchor.x + anchor.width - 14`, `top = anchor.y - 12` (o canto de cima à direita do halter, `.v36-badge`). Sem medida ainda, o X fica com opacidade 0 (continua tocável e na árvore, e é assim que os testes o acham: o `measureInWindow` simulado nunca responde).
- Leitor de tela: cada coluna removível tem `accessibilityActions={[{ name: 'remove', label: 'Remover série' }]}` e `onAccessibilityAction` que chama `onRemoveItem(key)`, que remove direto (`logSet.removeSet`), sem o X. Com o X à mostra, ele é um botão com nome e o fundo é "Cancelar remoção".

- [ ] **Step 1: Escrever os testes que falham**

```ts
// RemoveSetOverlay.test.tsx
it('places the X at the top right corner of the measured plate'); // anchor { x: 100, y: 300, width: 50 } → left 136, top 288
it('keeps the X invisible but pressable until the plate is measured'); // opacity 0; press → onRemove
it('draws the X as a full red circle of 26 with the close icon in the background colour');
it('cancels on a press anywhere else and on the back button'); // 'Cancelar remoção'; onRequestClose

// PlateBar.test.tsx, describe 'removing'
it('reports a long press on a removable plate at once, without measuring first'); // onLongPressItem('k2', null)
it('does nothing on a long press of a plate that is not removable, or of the dashed plate');
it('fades the other plates, hides the tables and explains the gesture while a plate is armed');
it('offers "Remover série" to the screen reader on removable plates only'); // fireEvent(column, 'accessibilityAction',
// { nativeEvent: { actionName: 'remove' } }) → onRemoveItem('k2')

// LogSetScreen.test.tsx, describe 'removing a set by holding its plate'
it('shows the X after a long press on a pending set, and removes the set on the X'); // 'Remover trab. 3'
it('removes a done set the same way: it leaves the workout, with what was recorded');
it('cancels on a press anywhere else, and the set stays'); // 'Cancelar remoção'
it('shows no X on the only set of an exercise'); // Review Focus 4: long press → no 'Remover …', no hint line
it('removes a set from the accessibility action of its plate'); // Review Focus 4
it('goes back to the set of the turn when the set under correction is removed by its X');
it('cancels a running stopwatch when the running set is removed, writing nothing else'); // Review Focus 4
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar `removable` no hook, o segurar e o aviso no `PlateBar`, `held` no `Plate`, `RemoveSetOverlay` e o estado `armed` na tela**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/RemoveSetOverlay.tsx src/features/workout/RemoveSetOverlay.test.tsx src/features/workout/PlateBar.tsx src/features/workout/PlateBar.test.tsx src/features/workout/Plate.tsx src/features/workout/useLogSet.ts src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: remove a set by holding its plate and pressing the red X"
```

### Task 13: O menu do exercício

Desenho, seção 2, "O menu do exercício"; tela 39, quadros "O botão de menu, fechado" e "O menu do exercício, aberto" (`.v39-tool`, `.v39-sheet`, `.v39-mi`, `.v39-sw`), ícone A.

**Files:**

- Create: `src/features/workout/exerciseMenu.ts`
- Modify: `src/ui/Icon.tsx`, `src/ui/SwitchRow.tsx`, `src/ui/OptionSheet.tsx`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/features/workout/exerciseMenu.test.ts`, `src/ui/Icon.test.tsx`, `src/ui/OptionSheet.test.tsx`, `src/ui/SwitchRow.test.tsx`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `logSet.canToggleLast`, `logSet.showLast`, `logSet.toggleLast` (sem mudança); `SWAP_REFUSED_MESSAGE`, `replaceWorkoutExercise`, o `skip` e o `swapPicker` de hoje em `LogSetScreen`.
- Produces:

```ts
// Icon.tsx
'more-horizontal': Ellipsis, // the exercise menu of the set screen: three dots lying down (mockup 39, icon A)
// SwitchRow.tsx — the track and the knob of today, extracted (testIDs 'switch-track' and 'switch-knob' kept)
export function SwitchTrack(props: { value: boolean }): JSX.Element;
// OptionSheet.tsx
export type Option<T extends string | number = number> = {
  value: T;
  label: string;
  icon?: IconName;
  /** Makes the row a switch drawn at its right, in this state. Only in a sheet without `value`. */
  switchValue?: boolean;
};
// new optional prop: the button under the list, "Cancelar" when left out
closeLabel?: string;
// exerciseMenu.ts
export type ExerciseMenuAction = 'compare' | 'swap' | 'skip';
/**
 * The items of the exercise menu, in their order. Part 4 puts "Ajustes do aparelho" first: one more
 * entry here and one more case where the screen handles the pick.
 */
export function exerciseMenuOptions(input: {
  ended: boolean;
  canCompare: boolean;
  comparing: boolean;
}): Option<ExerciseMenuAction>[];
```

Regras:

- `exerciseMenuOptions`: `{ value: 'compare', label: 'Comparar com a última vez', icon: 'history', switchValue: comparing }` quando `canCompare`; `{ value: 'swap', label: 'Trocar exercício', icon: 'swap' }` e `{ value: 'skip', label: 'Pular exercício', icon: 'skip' }` quando `!ended`. Nessa ordem.
- `OptionSheet`: uma opção com `switchValue` é uma linha `accessibilityRole="switch"`, `accessibilityState={{ checked: switchValue }}`, com o ícone e o texto como as outras e o `SwitchTrack` à direita no lugar do visto; tocar chama `onSelect(value)`, como em qualquer linha (a folha não decide nada). O botão de baixo usa `closeLabel ?? 'Cancelar'`. As folhas de hoje não mudam.
- `LogSetScreen`: saem o lápis do alto (o `actions` de `WorkoutTopBar`, que fica com "Resumo do treino" e o pausar) e o botão do relógio da linha das séries. Na linha "4 séries: 1 aquec. + 3 trab.", à direita, o botão do menu, só quando `exerciseMenuOptions(...)` tem algum item: 44 × 44, raio `radius.md`, borda 1 `colors.line2`, ícone `more-horizontal` 20 em `colors.text`, `accessibilityRole="button"`, `accessibilityLabel="Menu do exercício"`. Ele abre a `OptionSheet` com o título do nome do exercício, os itens e `closeLabel="Fechar"` (quadro "aberto").
- Escolher `compare` chama `logSet.toggleLast()` e a folha fica aberta, com a chave mudando na hora; "Fechar" ou o fundo fecham. Escolher `swap` ou `skip` fecha a folha e faz o que o lápis fazia (o aviso `SWAP_REFUSED_MESSAGE` num exercício com série feita; a pergunta "Pular …?" com a linha de hoje).
- A comparação continua abrindo desligada em cada exercício e nunca é gravada (o `useFocusEffect` de `useLogSet`). Sem vez anterior, o item some. Num treino encerrado aberto para correção, só a comparação; sem ela, nenhum botão. Por isso a `OptionSheet` do menu sai do bloco `{ended ? null : …}` de hoje (onde ficava a do lápis); a pergunta "Pular …?" e o `EndWorkoutDialog` continuam nele.
- O fundo da `OptionSheet` já é um botão com `accessibilityLabel="Fechar"`: com `closeLabel="Fechar"` a folha tem dois botões com esse nome, e os testes acham o de baixo por `getByText('Fechar')`, não por `getByRole('button', { name: 'Fechar' })`.
- `TopBarIconButton` e a prop `actions` de `WorkoutTopBar` continuam (o resumo do treino usa o lápis dele). `EDIT_OPTIONS`, `EditAction` e o estado `editOpen` saem de `LogSetScreen`; o estado da folha passa a ser `menuOpen`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// exerciseMenu.test.ts
expect(exerciseMenuOptions({ ended: false, canCompare: true, comparing: false }).map((o) => o.label))
  .toEqual(['Comparar com a última vez', 'Trocar exercício', 'Pular exercício']);
expect(exerciseMenuOptions({ ended: false, canCompare: true, comparing: true })[0]?.switchValue).toBe(true);
expect(exerciseMenuOptions({ ended: false, canCompare: false, comparing: false }).map((o) => o.value)).toEqual(['swap', 'skip']);
expect(exerciseMenuOptions({ ended: true, canCompare: true, comparing: false }).map((o) => o.value)).toEqual(['compare']);
expect(exerciseMenuOptions({ ended: true, canCompare: false, comparing: false })).toEqual([]);

// Icon.test.tsx
it('has the more-horizontal icon of the exercise menu, lying down');
// SwitchRow.test.tsx — 'draws the track and the knob of each state' also renders <SwitchTrack value /> alone
// OptionSheet.test.tsx
it('draws a switch row with its state and reports its press, with no row checked');
it('writes the button under the list as given, "Cancelar" by default');

// LogSetScreen.test.tsx, describe 'the exercise menu'
it('has only "Resumo do treino" and the pause at the top'); // no 'Editar exercício'
it('has no history button on the set count line any more'); // no 'Mostrar a última vez'
it('opens the menu from the button of the set count, with the name, the three items in order and "Fechar"');
it('turns the comparison on and off from the switch, keeping the sheet open');
// switch checked → the bar shows the last-time header; press again → hidden; 'Fechar' closes
it('opens the comparison off on every exercise'); // moved from 'hides the comparison again when the screen opens on another exercise'
it('has no comparison item for an exercise never done');
it('swaps from the menu, and warns when the exercise already has a done set'); // moved from the pencil
it('asks before skipping from the menu, and skips only on "Pular"'); // moved from the pencil
it('offers only the comparison in an ended workout, and no menu button when there is nothing to compare'); // Review Focus 5
it('takes no touch on the menu button while paused');
// tests about the pencil and the history button are rewritten onto the menu, keeping what they prove:
// 'starts with the comparison hidden and shows the last-time column after the button is pressed',
// 'opens the sheet from the pencil with the exercise name, …', 'closes the sheet on "Cancelar" without doing
// anything' (now "Fechar"), 'shows no pencil while paused or when correcting a set of an ended workout',
// 'shows no pause, pencil, swap or skip in an ended workout', the 'when the exercise is swapped' describe,
// 'has no comparison button for an exercise that was never done', and task 8's 'heads the column of an ended
// workout of another day with its date once the comparison is on' (turns it on from the menu switch now);
// 'closes the number pad when the pencil opens, …' becomes 'hides the menu button while the number pad is open'
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/ui src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar o ícone, `SwitchTrack`, a linha de chave e `closeLabel` na `OptionSheet`, `exerciseMenuOptions` e o botão do menu na tela**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS, incluindo `RoutineEditorScreen.test.tsx` (a `SwitchRow` da variação) e `SettingsScreen.test.tsx` (as folhas de escolha).

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/exerciseMenu.ts src/features/workout/exerciseMenu.test.ts src/ui/Icon.tsx src/ui/Icon.test.tsx src/ui/SwitchRow.tsx src/ui/SwitchRow.test.tsx src/ui/OptionSheet.tsx src/ui/OptionSheet.test.tsx src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: gather the exercise actions in a menu on the set count line"
```

### Task 14: O cartão: valores alinhados e um respiro antes do pé

Desenho, seção 2, "O cartão"; tela 36, `.v36-arow` e `.v36-val` (número e unidade centrados na altura dos botões, o número terminando no meio, a unidade começando nele). Problema visto em `.superpowers/tools/out/pontos-execucao.png`: o texto de "reps ▾" começa 7 depois do "kg" (a borda e o recuo do seletor), e a linha de base deixa a unidade mais baixa que o centro dos botões.

**Files:**

- Modify: `src/features/workout/ValueStepper.tsx`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/features/workout/ValueStepper.test.tsx`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `UNIT_WIDTH` (sem mudança).
- Produces:

```ts
// ValueStepper.tsx
/** Border plus left padding of the unit selector: a plain unit starts its text this far in, so every unit's text starts at the same x. */
export const UNIT_TEXT_INSET = 7;
```

Regras:

- Linha de valor: a caixa do número e da unidade (o estilo `value`, no `View` com seletor e no `Pressable` sem ele; ganha o `testID` `` `${mode}-value` ``, que não existe no HEAD) passa de `alignItems: 'baseline'` para `'center'`, e também `numberPress`; a coluna da unidade centra o que tem na vertical; o seletor perde `alignSelf: 'flex-start'`. Os números continuam terminando no mesmo eixo (`numberColumn` à direita, `UNIT_WIDTH` igual em todas as linhas).
- A unidade simples ("kg", e "reps"/"s" sem seletor ou com o teclado aberto) ganha `marginLeft: UNIT_TEXT_INSET`; o seletor fica com borda 1 e `paddingLeft` 6 (soma 7). Assim "kg" e "reps" começam na mesma coluna.
- Respiro: a `ScrollView` `log-set-scroll` ganha `contentContainerStyle` com `paddingBottom: spacing.lg` (16) e o pé (`log-set-foot`, fora da rolagem) `paddingTop: spacing.sm`: no fim da rolagem sobram 24 entre o cartão e o botão, e um conteúdo maior que a tela rola e some sob a borda de cima do pé, nunca encostando no botão. Vale também com o cartão do exercício feito e com o cronômetro.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// ValueStepper.test.tsx
it('centres the number and the unit on the height of the step buttons');
// getByTestId('load-value') and 'reps-value' (selector) toHaveStyle({ alignItems: 'center' })
it('starts the text of a plain unit and of the unit selector at the same x');
// within(getByTestId('load-unit')).getByText('kg') toHaveStyle({ marginLeft: UNIT_TEXT_INSET });
// the selector (label 'Medida desta série: repetições') toHaveStyle({ borderWidth: 1, paddingLeft: 6 }) and
// 1 + 6 === UNIT_TEXT_INSET
// 'keeps the digits of every row on one axis, with or without the selector' stays

// LogSetScreen.test.tsx
it('leaves at least 16 between the end of the card and the foot, outside the scrolling content');
// getByTestId('log-set-scroll').props.contentContainerStyle → paddingBottom >= 16 (StyleSheet.flatten);
// within(getByTestId('log-set-scroll')).queryByTestId('log-set-foot') is null
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/ValueStepper.test.tsx src/features/workout/LogSetScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar o alinhamento em `ValueStepper` e o respiro em `LogSetScreen`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check` e `git diff --stat v1.0.0 -- drizzle src/db/schema.ts`. Expected: PASS, e o `diff` vazio.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/ValueStepper.tsx src/features/workout/ValueStepper.test.tsx src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "fix: line up the values of the set card and keep it clear of the foot"
```

### Task 15: O desenho registra o que o plano decidiu

Só texto. Leia o desenho no HEAD (ele pode ter mudado desde este plano) e só acrescente linhas, marcadas "(proposta, do plano)", sem reescrever as que estão lá.

**Files:**

- Modify: `docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md`

- [ ] **Step 1: Atualizar o texto** — na seção 1: a coluna "carga" sai também do resumo por posição ("carga média"), e "teve carga" é uma série de trabalho com carga maior que zero; uma série por tempo com carga fica "10 kg × 0:45"; a fileira de grupos das Análises tem todos os grupos da aba Exercícios, e um grupo sem exercício feito diz "Nenhum exercício encontrado"; a média das repetições arredonda o meio para cima (9,5 → 10); um nome digitado antes de desligar a chave também volta. Na seção 2, "O pé da tela": o pé ignora toques por meio segundo depois de mudar de ação; com o teclado aberto não há "Concluir série" (o "OK" grava o número e o pé volta); "Iniciar cronômetro" é cheio, na cor do tipo; numa série feita passada para tempo durante a correção, o pé é "Iniciar cronômetro"; tocar de novo na série em correção volta à série da vez; num treino encerrado aberto para correção, com o exercício feito, o pé é "Próximo exercício" para o próximo com série por fazer, ou "Voltar" quando não há; o cartão do exercício feito diz "4 de 4 séries" (e o tempo total, num exercício por tempo), sem o trabalho, pela regra do desenho geral; as setas somem com o teclado aberto. Em "Remover uma série": enquanto o X está à mostra, as tabelas sob os halteres dão lugar à linha que explica o gesto; o botão voltar também cancela; o leitor de tela remove pela ação "Remover série" do halter, sem o X; remover uma série de um treino encerrado não muda a situação nem os horários dele. Em "O menu do exercício": a chave "Comparar com a última vez" muda com a folha aberta; o botão do menu não aparece quando o menu não tem item (treino encerrado sem vez anterior).

- [ ] **Step 2: Conferir** — Run: `pnpm format:check`. Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md
git commit -m "docs: record what the plan of part 1 settled in the design after 1.0.0"
```

### Task 16: Versão 1.1.0 nos celulares (feita pelo orquestrador)

Ver a seção seguinte.

**Files:**

- Modify: `app.json` (`version` `1.1.0`, `android.versionCode` `6`), `package.json` (`version` `1.1.0`), `README.md`

- [ ] **Step 1: Subir a versão e rodar todas as verificações** — `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`, e `git diff --stat v1.0.0 -- drizzle src/db/schema.ts`. Expected: PASS, e o `diff` vazio.

- [ ] **Step 2: Provar a atualização no emulador** — o emulador (`bash scripts/emulator.sh`, AVD `fit-track-s23`) com a 1.0.0 e os dados de teste (se não tiver a 1.0.0, compilar a `v1.0.0` em x86_64 numa cópia de trabalho fora do repositório e instalar com `adb install -r`); `bash .superpowers/tools/dbsnap.sh antes-1.1.0`; `FITTRACK_ARCHS=x86_64 bash scripts/build-apk.sh` e copiar `dist/fit-track-1.1.0.apk` para `.superpowers/tools/out/fit-track-1.1.0-x86_64.apk` (o passo 4 grava o arm64 no mesmo nome); `adb -s emulator-5554 install -r` dessa cópia, que tem de dizer `Success` (falhou por assinatura ou versão: parar, nunca desinstalar); abrir o app; `bash .superpowers/tools/dbsnap.sh depois-1.1.0` e `diff` dos dois arquivos. Expected: idênticos; `bash .superpowers/tools/adbx.sh logs` sem queda nem erro de JS.

- [ ] **Step 3: Percorrer à mão no emulador** — a lista da seção seguinte, com capturas, numa tela de 360 dp e na do S23.

- [ ] **Step 4: Compilar e instalar** — `bash scripts/build-apk.sh` (arm64, mesma assinatura) e, com o usuário presente, `bash scripts/install-apk.sh <ip:porta>` em cada celular, por cima do que estiver lá (os dois estão na 0.4.0; entre a 0.4.0 e a 1.1.0 não há migração). O S23 só respondeu na rede Wi-Fi de 2,4 GHz; no Redmi, "Instalar via USB" ligado e o aviso aceito na tela. Nunca desinstalar.

- [ ] **Step 5: Conferência no aparelho, com o usuário** — a mesma lista, com os dados reais dele: um treino antigo aberto pelo calendário mostra a data dele na tabela, sem "Trocar" e "Pular" no menu, e as séries dele saem pelo X sem mexer nos horários.

- [ ] **Step 6: Documentar e publicar** — README: "Released as `v1.1.0`", e uma linha depois das cinco entregas, "After 1.0.0, part 1 of the adjustments: …" (o pé de uma ação, as setas no alto, remover série segurando o halter, o menu do exercício, as oito mudanças pequenas), "released as `v1.1.0`". `git merge --no-ff` do ramo na `main`, etiqueta `v1.1.0` e envio ao GitHub (autorizado pelo usuário ao fim de cada entrega), conferindo antes o e-mail noreply dos commits e que nada de `.superpowers/`, `android/`, `dist/` ou chave vai junto.

- [ ] **Step 7: Lembrar o usuário do que vem** — sem esperar ele pedir: as partes 2 a 5 (tipo de carga, volume da semana, locais com carga e ajustes, a tela dos locais e a ficha por local), as perguntas em aberto deste plano e, da lista dele para depois da 1.0.0, os dados de teste do emulador, o estudo do Garmin e a rodada de cores.

---

## Para a tarefa 16: o que conferir à mão

No emulador (passo 3) e depois no aparelho (passo 5), cada linha OK / PROBLEMA / NÃO DEU PARA CONFERIR, com o nome da captura:

- Edição da ficha: com o cursor no "Nome", tocar em "Descanso entre séries" deixa só o campo do descanso amarelo e o teclado fecha; uma ficha com "Foco peito": desligar e religar a chave devolve o nome, e sair diz que nada mudou.
- Configurações: "Descanso padrão" escrito `02:00` e a lista de `01:00` a `03:00`.
- Análises: a prancha sem carga mostra "maior tempo" e "tempo total" nos números, sem "carga"; com uma série de prancha com carga, a coluna volta; a lista "Treinos com este exercício" da prancha com "1:00 · 0:45" e "total 1 min 45 s"; a fileira de grupos sob a busca dos exercícios, inclusive com um arquivado; o simulador com "Usar a última sessão" num exercício feito com repetições diferentes (a média e o trabalho igual ao do treino).
- Tela de registrar série, num treino de hoje: no alto só "Resumo do treino" e o pausar; "‹ Exercício 1 de 4 ›" sem seta à esquerda no primeiro; o botão de três pontos deitados na linha das séries abre "Comparar com a última vez" (a chave liga e desliga a tabela com a folha aberta), "Trocar exercício", "Pular exercício" e "Fechar"; "Concluir série" grande e preso embaixo, o cartão nunca encostado nele, também com a fonte do sistema maior; "kg" e "reps ▾" começando na mesma coluna e centrados nos botões (comparar com a tela 36, quadro 3); um toque duplo rápido em "Concluir série" na última série não pula de exercício; o cartão "Séries deste exercício feitas" e "Próximo exercício" com o nome; no último exercício feito com um anterior por fazer, o pé aponta para o anterior; com tudo feito, "Encerrar treino" contornado e a confirmação.
- Série por tempo: "Iniciar cronômetro" no pé, "Parar", depois "Concluir série"; um toque duplo em "Parar" não conclui; a tela continua acesa com o cronômetro rodando.
- Remover: segurar um halter por fazer mostra o X vermelho no canto, os outros esmaecidos e a linha do gesto; tocar fora cancela, o botão voltar cancela, o X remove; o mesmo numa série feita (ela some, e "+ série" a refaz); a única série de um exercício não mostra X e o "Remover série" do cartão fica apagado; no cartão de correção, "Remover série" em vermelho; com o TalkBack ligado, a ação "Remover série" do halter.
- Treino encerrado de outro dia, aberto pelo calendário: a coluna com a data dele ("24/11") com a comparação ligada; o menu só com a comparação; nenhum "Encerrar treino"; com o exercício feito, "Próximo exercício" ou "Voltar"; remover uma série feita não muda os horários nem a marca de concluído.
- Pausado: a tela toda esmaece, o pé junto, e nada responde ao toque.

---

## Perguntas em aberto para o usuário

Respondido pelo usuário em 02/12/2026: em todos os pontos abaixo fica como este plano decidiu.

Cada linha: o que este plano decidiu, e o que mudaria se a resposta fosse outra.

- **Teclado de números aberto:** o pé é só o teclado (desenho); não dá mais para "Concluir série" com o número ainda no teclado, é preciso "OK" antes (na 1.0.0 o botão do cartão gravava o número digitado). Se quiser concluir direto, o pé põe o botão acima do teclado e volta o `confirm(padOverride)` em `LogSetScreen`.
  Isso também traz de volta o parâmetro `override` de `confirm` e o `canConfirmWith` no hook, tirados na tarefa 10.
- **Pé num treino encerrado aberto para correção, com o exercício feito:** "Próximo exercício" para o próximo com série por fazer, dando a volta, e "Voltar" (ao dia ou ao treino encerrado) quando não há nenhum. Se preferir só as setas do alto, a regra 2 de `footAction` devolve outra coisa num treino encerrado.
- **Cartão do exercício feito:** "4 de 4 séries", e "· tempo total 2 min 15 s" num exercício por tempo; sem o trabalho que a tela 36 mostra ("trabalho 1.762 kg"), porque o desenho geral decidiu que o trabalho não aparece nas telas de registro do treino. Se quiser o trabalho ali, muda `exerciseDoneLine`.
- **Sair da correção:** tocar de novo no halter da série em correção volta à série da vez (o cartão do exercício feito, e "Próximo exercício" no pé). Sem isso, a saída seria pelas setas ou pelo resumo. Se não quiser, sai um `if` de `pressItem`.
- **Trava do pé:** meio segundo sem aceitar toque depois que a ação do botão muda, para um toque duplo não cair na ação nova. Se o atraso incomodar, muda `ACTION_CHANGE_GUARD_MS`.
- **"Iniciar cronômetro":** cheio, na cor do tipo, como "Parar" (na 1.0.0 era só contornado). Se preferir contornado, muda um estilo de `LogSetFoot`.
- **Chave "Comparar com a última vez":** muda com a folha do menu aberta, que só fecha em "Fechar" ou no fundo. Se preferir que feche ao tocar, a tela fecha a folha no `compare` também.
- **Leitor de tela:** a ação "Remover série" de um halter remove direto, sem passar pelo X (para quem não enxerga, achar o X depois de segurar é difícil). Se preferir que ela só mostre o X, `onRemoveItem` passa a armar.
- **Setas do alto:** somem com o teclado aberto (o cabeçalho vira o nome e o número da série, como hoje); do lado sem exercício fica um espaço vazio, para "Exercício 1 de 4" não pular de lugar. Se quiser o texto encostado na borda, sai o espaço.
- **Linha do gesto:** enquanto o X está à mostra, as tabelas sob os halteres dão lugar a "Toque no X para remover a série · toque fora para cancelar", como os quadros 8 e 9. Se preferir as tabelas à mostra com a linha embaixo, muda só `PlateBar`.
- **Remover num treino encerrado:** a série sai e o treino fica como estava (concluído continua concluído, mesmo que sobre uma série por fazer em outro exercício). Se a situação devesse ser recalculada, `removeSet` passa a olhar `isWorkoutComplete` num treino encerrado.
- **Coluna "carga" da prancha:** some quando nenhuma série de trabalho do período teve carga; o resumo por posição perde "carga média" junto. Se o resumo devesse manter, só `PositionSummary` recebe as três colunas.
- **Série por tempo com carga na lista da evolução:** "10 kg × 0:45". Se preferir "0:45 com 10 kg" ou sem a carga, muda `setLine`.
- **Filtros por grupo nas Análises:** todos os grupos da aba Exercícios, mesmo os sem exercício feito ("Nenhum exercício encontrado" neles). Se quiser só os grupos com exercício feito, a fileira filtra os grupos pela lista.
- **Média das repetições no simulador:** arredonda o meio para cima (10 e 9 dão 10). Se preferir para baixo, muda o arredondamento em `fromLastSession`.
- **"hoje" na tabela:** um treino em andamento que começou antes da meia-noite mostra a data do começo depois dela. Se devesse continuar "hoje" enquanto estiver em andamento, `dayColumnLabel` recebe a situação do treino.
- **Nome da variação:** um nome digitado e não salvo antes de desligar a chave também volta ao religar. Se só o nome salvo devesse voltar, a memória guarda o nome carregado.

## Contradições e lacunas encontradas nos desenhos

- Desenho geral (`2026-11-30-fit-track-design.md`, "Trabalho", decidido): "O trabalho não aparece nas telas de registro do treino"; tela 36, quadro 5: "4 de 4 · trabalho 1.762 kg" no cartão do exercício feito, e o texto do desenho novo diz só "com o total". Vale o decidido: o cartão não mostra o trabalho. Decidido acima.
- Telas 36 (todos os quadros) e 38: o lápis no alto e nenhum botão de menu; vale a 39, como o desenho manda.
- Tela 39, menu aberto: um subtítulo com o nome do local ("Smart Fit Centro") e o item "Ajustes do aparelho" com "3 ajustes neste local"; são da parte 4. A folha desta parte tem só o título e os três itens.
- Tela 39: a chave do menu tem 40 × 24; o app usa o trilho de 44 × 26 da `SwitchRow`, para as duas chaves do app serem iguais.
- Tela 39: o ícone do botão é o `⋮` girado 90°; o app usa o `Ellipsis` do lucide, o mesmo desenho deitado.
- Tela 36, quadros 8 e 9: as tabelas sob os halteres somem enquanto o X está à mostra; o texto diz só que "uma linha explica o gesto". O plano segue a tela.
- Desenho, "O pé da tela": "corrigindo uma série já feita: 'Salvar correção'" não diz como sair da correção num exercício todo feito, em que o pé deixa de oferecer "Próximo exercício" / "Encerrar treino". Decidido acima (tocar de novo no halter).
- Desenho, "O pé da tela": não diz o que o pé mostra numa série feita passada para tempo durante a correção (o cartão está no passo do cronômetro). O plano segue o cartão: "Iniciar cronômetro".
- Desenho: "Com o teclado de números aberto, o pé da tela é o teclado, como hoje"; na 1.0.0 o "Concluir série" ficava no cartão e continuava à vista com o teclado aberto, e agora mora no pé. Decidido acima.
- Desenho, "O pé da tela": a regra do "Próximo exercício" é de um treino em andamento; não diz nada sobre um treino encerrado aberto para correção. Decidido acima.
- Desenho, "O pé da tela": "todas as séries previstas do exercício feitas"; o plano conta todas as séries do exercício, previstas ou acrescentadas (uma série a mais por fazer também é "série por fazer").
- Tela 36, `.v36-go.big`: altura 64, raio 16 e peso 700; os raios de `tokens.ts` são 14 e 18, e as fontes carregadas vão até o seminegrito. O pé usa `radius.lg` (14) e `fontFamilies.semiBold`.
- Tela 36, `.v36-badge`: o anel preto do X é `box-shadow`; no app é uma borda de 3 em `colors.background`.
- Tela 36, setas `.v36-ar`: 30 × 30, abaixo dos 44 de toque do app; o plano estende o toque com `hitSlop`.
