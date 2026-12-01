# fit-track, entrega 3b: nome da variação, ordem do treino e exercício por tempo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pôr em prática as regras novas de toast (sucesso, aviso e erro, todos fechando ao arrastar), dar a cada variação de ficha um nome próprio, deixar mudar a ordem dos exercícios de um treino (na "Conferir o treino" e, num modo de edição que também troca, tira e adiciona, no resumo do treino em andamento) e registrar exercícios medidos por tempo, como a prancha, com cronômetro ou tempo digitado, e entregar isso como a versão 0.4.0 por cima dos dados que já estão no celular.

**Architecture:** As mesmas três camadas das entregas anteriores. O `ToastProvider` ganha o aviso e o gesto de arrastar (Gesture Handler v3 com `Animated` do React Native), e a política "regra impedida vira aviso" fica num só gancho compartilhado, `src/errors/useAttempt.ts`. Duas migrações novas, só de colunas acrescentadas: o nome da variação, e a medida e o tempo (no exercício, na série prevista e na série do treino). O rótulo da variação continua nascendo num único lugar (`variationLabel`), agora com o nome dado; os títulos dizem "variação A1" ou o nome conforme o rótulo seja o automático. Mudar a ordem e os exercícios do treino em andamento é um rascunho em memória, gravado por uma única função do repositório numa transação, sem migração. O cronômetro é estado da tela de registrar série: nada é gravado até "Concluir série".

**Tech Stack:** O da entrega 3, sem dependência nova: Expo SDK 58, React Native 0.88, Expo Router, expo-sqlite, Drizzle ORM `1.0.0-rc.6`, `react-native-reorderable-list` (já usada na edição da ficha), Jest com `@testing-library/react-native` 14. Única exceção possível: a tarefa 26 (tela acesa), que depende de o usuário escolher a biblioteca.

**Spec:** três desenhos aprovados, que mandam no comportamento ("decidido" foi dito pelo usuário; "proposta" é construída como está escrita):

- [docs/superpowers/specs/2026-12-01-nome-da-variacao-design.md](../specs/2026-12-01-nome-da-variacao-design.md), tela `telas/20-nome-da-variacao` (opção A);
- [docs/superpowers/specs/2026-12-01-reordenar-exercicios-design.md](../specs/2026-12-01-reordenar-exercicios-design.md), tela `telas/22-reordenar-exercicios` (terceira versão: os primeiros quadros, "Conferir o treino" com a alça; os seguintes, o resumo com o lápis, o modo de edição com trocar, tirar, adicionar e "Salvar alterações", e o resumo depois de salvar). A seção "Nas análises (entrega 4)" NÃO entra;
- [docs/superpowers/specs/2026-12-01-exercicio-por-tempo-design.md](../specs/2026-12-01-exercicio-por-tempo-design.md), tela `telas/21-exercicio-por-tempo` (quadros 1 a 10). O item "Nas análises" e o quadro 11 NÃO entram: só o que o banco precisa guardar para elas (cada série sabe a sua medida e os seus segundos).

E, do desenho geral [2026-11-30-fit-track-design.md](../specs/2026-11-30-fit-track-design.md), as seções 5.1, 5.2, 5.5 e 5.9, em especial os itens "**Toasts.**" e "**Erros.**" de 5.9 (atualizados em 01/12/2026), com a tela `telas/23-toasts` (cinco quadros: sucesso, sucesso com ação, aviso, erro, fechar arrastando). Cada tarefa de interface cita a tela e o quadro: abra o `.html` da tela para tirar medidas, cores e textos.

## O que entra e o que fica para depois

Entra, nesta ordem: antes de tudo, as regras novas de toast (as tarefas seguintes já usam o aviso); (A) o nome próprio das variações, que muda títulos usados em toda parte; (B) mudar a ordem dos exercícios do treino, e no resumo também trocar, tirar e adicionar; (C) o exercício medido por tempo, a parte maior. Por fim a versão 0.4.0 no celular.

Fica para a entrega 4: a posição de cada exercício nas análises, a evolução de exercício por tempo, o "trabalho" e o simulador. Fica fora: medida série a série na ficha, contagem regressiva, alarme, cronômetro de descanso, mudar a ordem de um treino encerrado, guardar a ordem do dia como a ordem da ficha.

## Global Constraints

- Plataforma: só Android (Samsung Galaxy S23). Tudo local: nenhuma chamada de rede.
- **O celular tem dados reais.** Nenhuma migração existente (`drizzle/20261130185123_great_puff_adder`, `20261201015513_workouts`, `20261201105230_planning`) é editada ou renomeada. Cada tarefa que muda o banco gera UMA migração nova com `pnpm exec drizzle-kit generate --name <nome>`, e o SQL gerado só pode ter `ALTER TABLE ... ADD ...`. As colunas novas não têm `check()`: o SQLite não acrescenta CHECK por `ALTER TABLE`, e o drizzle-kit recriaria a tabela. O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando. Os testes de atualização semeiam o banco antigo só com SQL cru (`src/db/testing/legacySeed.ts`, tarefa 4): o Drizzle escreve todas as colunas do `schema.ts` em cada INSERT, então `seedDatabase`, `saveTestRoutine` e os repositórios só rodam depois da migração completa.
- Interface em português do Brasil, com vírgula decimal; código inteiro em inglês (identificadores, comentários, nomes de testes, mensagens de commit).
- Tema escuro único; nenhuma cor escrita à mão fora de `src/theme/tokens.ts`. Aquecimento `colors.warmup`, trabalho `colors.accent`, repetições `colors.reps` (igual a `colors.text`, mas o nome continua), carga `colors.text`. O app não usa verde, com uma única exceção: o triângulo de "subiu" das setas de comparação do cartão da série (`colors.up`, tarefa 14). Os nomes `Plate`, `PlateBar` e `MiniPlates` ficam, embora desenhem halteres deitados.
- Ícones só por `src/ui/Icon.tsx`. Fontes Barlow e Barlow Condensed.
- Todo erro passa por `reportError`; nenhum `catch` vazio. Regra violada pelo usuário é `ValidationError` (`src/db/types.ts`), mostrada como toast de **aviso** (azul) com a própria mensagem. A partir da tarefa 2, toda gravação disparada por uma tela passa por `useAttempt(SCREEN)` de `src/errors/useAttempt.ts` (`ValidationError` vira aviso, o resto vai para `reportError`); erros de campo de formulário (edição de ficha, cadastro de exercício) continuam no próprio campo. O que roda depois de uma gravação que deu certo (avisar outras telas, toast, voltar) fica fora do `attempt`.
- Toasts (tarefas 1 a 3): sucesso `toast.show` (neutro, 4 s, botão de ação opcional), aviso `toast.warn` (azul, 6 s, sem botão), erro por `reportError` (fica até ser arrastado). Todo toast fecha arrastando para o lado; não há botão de fechar. Nenhum toast de sucesso com o treino em andamento (concluir série, trocar, pular, tirar, mudar a ordem, salvar alterações do resumo, pausar, continuar, adicionar exercício); "Iniciar treino" e "Continuar treino" também não têm; o toast de "Encerrar" continua.
- Uma gravação que o usuário pode tocar duas vezes tem proteção contra o segundo toque. Na tela de registrar série vale a espera de 500 ms depois de uma gravação (`writeCooldown.ts`).
- Regras da tela de registrar série que continuam: a **tabela** de comparação sob os halteres (botão do relógio, `showLast`) começa escondida e volta escondida a cada exercício e a cada foco; a linha "última vez" do cartão (tarefa 14) fica sempre à vista e não depende desse botão; o que foi ajustado numa série só é descartado quando a seleção muda de verdade; com o teclado numérico aberto, os botões de ajuste do campo aberto agem sobre o número digitado; "Concluir série" grava o que a tela mostra, inclusive o número ainda no teclado.
- Cada série concluída é gravada na hora, em transação própria. Do treino em andamento, só vivem na tela a série ainda não concluída, a medida escolhida para ela e o cronômetro e, no resumo, o rascunho do modo de edição até "Salvar alterações" (tarefa 11).
- Um treino por dia: `startWorkout` recusa um dia que já tem treino (`'Você já fez um treino hoje.'`) e `createPastWorkout` também (`'Já existe um treino neste dia.'`). Testes que iniciam mais de um treino usam dias diferentes (parâmetro `now`) ou `withSecondWorkoutOn` de `src/testing/workoutFixtures.ts`.
- O rótulo de uma variação é calculado só por `variationLabel` (`src/domain/routines/recurrence.ts`). Nenhuma tela monta "variação X" por conta própria: usa `workoutTitle`, `workoutShortTitle` ou `variationMention` (`src/domain/workouts/titles.ts`).
- Os campos novos dos rascunhos de ficha são opcionais no tipo (`VariationDraft.name?`, `RoutineExerciseDraft.measure?`, `SetDraft.seconds?`): os retratos de versão já gravados e os testes existentes continuam válidos. Toda leitura do repositório preenche os três; quem consome lê com `?? null` ou `?? 'reps'`.
- Tempo de série em segundos inteiros, de 1 a 5999 (99 min 59 s). Uma série gravada tem repetições OU segundos, nunca os dois: o repositório garante.
- TypeScript estrito, sem `any`. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit; nunca `--no-verify`.
- Telas em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha; testes ao lado do arquivo testado; repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()`.
- Datas em testes por componentes locais (`new Date(2026, 11, 1, 18, 42)`), nunca por texto ISO em UTC.
- Os trechos de teste são esboços: cada teste listado precisa de asserções reais que correspondam ao nome (`await render(...)` no `@testing-library/react-native` 14). Telas com lista arrastável são renderizadas dentro de `GestureHandlerRootView`, como em `RoutineEditorScreen.test.tsx`, e o arraste é simulado chamando o `onReorder` da lista com `reorder(testID, from, to)` de `src/testing/reorder.ts` (criado na tarefa 10, a partir do auxiliar local de `RoutineEditorScreen.test.tsx`).
- Nenhuma dependência nova, exceto na tarefa 26, e só se o usuário escolher.

## Review Focus

1. **Atualizar por cima de dados reais.** Fichas de duas variações sem nome continuam "A1" e "A2" em todo lugar; os treinos já feitos mantêm o título; exercícios, séries previstas e séries feitas passam a valer como "repetições"; um retrato de versão antigo, sem nome e sem medida, abre no histórico. Testes nas tarefas 4, 6, 16 e 18.
2. **Nome que parece automático, ou repetido de outro jeito.** Digitar exatamente "A1" grava sem nome e o rótulo acompanha a ficha renomeada depois; "foco peito" numa ficha que já tem "Foco Peito" é recusado; um nome igual ao rótulo automático de outra variação ("A2" na primeira de duas) também. Testes nas tarefas 5 e 6.
3. **Cronômetro e o mundo lá fora.** Com a tela bloqueada ou o app no fundo, ao voltar o tempo está certo (conta pelo relógio, não pelos redesenhos); sair da tela, pausar o treino ou ir a outra série descarta a contagem sem gravar nada. Testes nas tarefas 24 e 25.
4. **Toque duplo numa série por tempo.** Dois toques em "Concluir série" gravam uma série; "Parar" seguido de toque duplo não grava nada sem o usuário ver o tempo; o número ainda no teclado é o que se grava. Testes nas tarefas 24 e 25.
5. **Editar o treino no meio do treino.** Depois de salvar uma ordem nova, "Continuar: …" leva ao mesmo exercício de antes (ou, se ele foi tirado, ao seguinte, ou ao anterior quando era o último), "Anterior / Próximo" seguem a ordem nova, as séries feitas ficam com o exercício, um treino reaberto depois continua do exercício certo, e uma gravação que falha no meio não deixa nada pela metade. Testes nas tarefas 9 e 11.

---

## File Structure

```text
src/ui/toast/ToastProvider.tsx         três tipos de toast, sem botão de fechar
src/ui/toast/SwipeToDismiss.tsx        arrastar para o lado fecha
src/ui/toast/useToast.ts               + warn
src/errors/useAttempt.ts               a política de gravação, saída de src/features/workout
src/theme/tokens.ts                    + info, infoSurface, infoLine
drizzle/<timestamp>_variation_names/   migração: routine_variations.name
drizzle/<timestamp>_timed_sets/        migração: exercises.measure, planned_sets.seconds,
                                       workout_sets.measure, .seconds, .planned_seconds
src/db/schema.ts                       + as colunas acima
src/db/variationNamesSchema.test.ts    prova da atualização (tarefa 4)
src/db/timedSetsSchema.test.ts         prova da atualização (tarefa 16)
src/db/testing/legacySeed.ts           banco antigo semeado só com SQL cru (tarefa 4)
src/testing/reorder.ts                 arraste simulado pelo onReorder da lista (tarefa 10)
src/domain/measure.ts                  Measure, limites, formatos do tempo, segundos decorridos
src/domain/list.ts                     moveItem: tirar de um lugar e pôr em outro
src/domain/routines/
  recurrence.ts   variationLabel com o nome, automaticVariationLabel, normalizeVariationName
  types.ts        VariationDraft.name?, RoutineExerciseDraft.measure?, SetDraft.seconds?
  validate.ts     regras do nome; tempo previsto dentro dos limites
  versioning.ts   "Variação A1 passou a se chamar Foco peito."
src/domain/workouts/
  titles.ts       variationIndex no título; hasCustomVariationName, variationMention
  types.ts        WorkoutSet.measure/seconds/plannedSeconds, WorkoutExercise.defaultMeasure
  prefill.ts      PastSet com medida; prefillSeconds; última vez com medida
src/db/repositories/
  routines.ts     nome e tempo previsto gravados, lidos, normalizados e versionados
  exercises.ts    measure no cadastro
  workouts.ts     rótulo com o nome; medida e tempo nas séries; applyWorkoutEdits
  workoutQueries.ts  última vez com medida e segundos
src/features/routines/   campo "Nome desta variação", abas que rolam, séries previstas por tempo
src/features/exercises/ExerciseForm.tsx   "Como se mede"
src/features/workout/
  ReviewWorkoutScreen.tsx, useReviewDraft.ts, ReviewExerciseRow.tsx   arrastar
  WorkoutSummaryScreen.tsx, WorkoutTopBar.tsx, useWorkoutEditDraft.ts  modo de edição do resumo
  PlateBar.tsx, WorkoutExerciseBlock.tsx                              cabeçalho por série
  ValueStepper.tsx, numberPadInput.ts, TimedSetSteps.tsx              peças da série por tempo
  LogSetScreen.tsx, ExerciseNav.tsx                                   lápis, pular com confirmação, navegação fixa
  ValueStepper.tsx, SetCard.tsx                                       cartão mais alto e alinhado
  LastTimeRow.tsx (+ src/domain/workouts/lastTimeLine.ts)             a última vez e as setas no cartão
  useFinishWorkout.ts                                                 encerrar treino, um caminho só
  useLogSet.ts, SetCard.tsx, LogSetScreen.tsx                         a série por tempo
src/ui/OptionSheet.tsx, ConfirmDialog.tsx, TextField.tsx, Icon.tsx    pequenas extensões
```

---

## Antes de tudo: toasts

Regras do desenho geral, seção 5.9, itens "**Toasts.**" e "**Erros.**", e a tela `telas/23-toasts`. Ficam primeiro porque as tarefas seguintes já usam o aviso (`toast.warn`) e o gancho compartilhado (`src/errors/useAttempt.ts`).

### Task 1: Toast de aviso, e todo toast fecha arrastando para o lado

Tela de referência: `23-toasts`, os cinco quadros.

**Files:**

- Modify: `src/theme/tokens.ts`, `src/ui/Icon.tsx`, `src/ui/toast/useToast.ts`, `src/ui/toast/ToastProvider.tsx`
- Create: `src/ui/toast/SwipeToDismiss.tsx`
- Test: `src/theme/tokens.test.ts`, `src/ui/Icon.test.tsx`, `src/ui/toast/ToastProvider.test.tsx`

**Interfaces:**

- Consumes: `usePanGesture` e `GestureDetector` de `react-native-gesture-handler` (v3.3, já no projeto; o app já fica dentro de `GestureHandlerRootView` em `app/_layout.tsx`); `Animated` do React Native; nos testes, `fireGestureHandler` e `getByGestureTestId` de `react-native-gesture-handler/jest-utils`.
- Produces:

```ts
// tokens.ts — the warm-up blue gets a second, semantic name for the aviso
colors.info // same value as colors.warmup, '#5B9BF0'
colors.infoSurface // '#101827' (mockup 23, frame 3)
colors.infoLine // '#3D5F92'
colors.dangerSurface // '#1F1413' (mockup 23, frame 4): the error toast takes the same tinted look
colors.dangerLine // '#6A3F3A'
// Icon.tsx
info: Info // lucide
// useToast.ts
export type WarningInput = { message: string };
export type ToastApi = {
  show: (input: ToastInput) => void; // success, 4 s, optional action
  warn: (input: WarningInput) => void; // aviso, 6 s, no action
  showError: (entry: ErrorEntry) => void; // error, stays; screens use reportError
};
// SwipeToDismiss.tsx
export function SwipeToDismiss(props: { onDismiss: () => void; children: ReactNode }): JSX.Element;
```

Regras:

- **Sucesso:** como hoje (superfície `surface2`, `check` branco, botão de ação opcional), some em 4 s.
- **Aviso:** fundo `colors.infoSurface`, contorno de 1 `colors.infoLine`, ícone `info` em `colors.info`, a mensagem; sem botão. Some em 6 s (`WARNING_MS = 6000`). `testID="toast"` como os outros, `accessibilityLiveRegion="polite"`. Um toast novo, de qualquer tipo, substitui o atual, como hoje.
- **Erro:** a mensagem, o ícone e "Copiar log" de hoje, agora com o visual da tela 23: fundo `colors.dangerSurface` e contorno de 1 `colors.dangerLine` (no lugar de `surface1` com contorno `colors.danger`), a mesma linguagem do aviso. O `IconButton` "Fechar" sai. Fica até ser arrastado.
- **Arrastar:** `SwipeToDismiss` embrulha os três tipos. Um `usePanGesture` com `testID: 'toast-swipe'`, `activeOffsetX: [-10, 10]`, `failOffsetY: [-12, 12]` e `runOnJS: true` move o toast com um `Animated.Value` (`translateX`, e a opacidade caindo com a distância). Ao soltar: com `|translationX| >= 96` ou `|velocityX| >= 800`, desliza para fora pelo mesmo lado (`Animated.timing`, 180 ms) e chama `onDismiss`; senão volta ao lugar (`Animated.spring`). Esquerda e direita valem igual. Sem Reanimated: a animação é curta e não precisa de worklet.
- **Leitor de tela:** o toast expõe `accessibilityActions={[{ name: 'dismiss', label: 'Fechar' }]}` e fecha em `onAccessibilityAction` com `dismiss`.
- `toast.warn` também cancela o temporizador do toast anterior, como `show`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('names the aviso blue after the warm-up blue, with the tinted toast colours'); // colors.info === colors.warmup; infoSurface, infoLine, dangerSurface, dangerLine values
it('has the info icon'); // Icon
it('shows a success toast that goes away after 4 seconds');
it('shows an aviso with the info icon and no button, gone after 6 seconds and not before');
it('keeps the error toast until it is swiped, tinted red, with "Copiar log" and no "Fechar" button');
it('dismisses any toast swiped past the threshold, to the left or to the right');
// fireGestureHandler(getByGestureTestId('toast-swipe'), [{ state: BEGAN }, { state: ACTIVE, translationX: -40 },
//   { state: END, translationX: -140 }]) → after the slide-out, no testID "toast"
it('springs a short drag back and keeps the toast');
it('dismisses from the "Fechar" accessibility action');
it('replaces an aviso with a new toast and cancels its timer');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/ui src/theme`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the warning toast and dismiss every toast by swiping"
```

### Task 2: Regra impedida vira aviso, num gancho compartilhado

**Files:**

- Move: `src/features/workout/useAttempt.ts` → `src/errors/useAttempt.ts` (e o teste, `useAttempt.test.tsx`)
- Modify (importação nova): `src/features/workout/LogSetScreen.tsx`, `useLogSet.ts`, `WorkoutSummaryScreen.tsx`, `WorkoutTopBar.tsx`, `WorkoutDetailScreen.tsx`, `ReviewWorkoutScreen.tsx`, `src/features/calendar/DayView.tsx`, `src/features/today/TodayScreen.tsx`
- Modify (gravações que passam a usar o gancho): `src/features/routines/RoutineMenu.tsx`, `ArchivedRoutinesScreen.tsx`, `ArchivedRoutineScreen.tsx`, `RoutineEditorScreen.tsx`, `src/features/exercises/ExerciseForm.tsx`, `ArchivedExercisesScreen.tsx`, `src/features/settings/SettingsScreen.tsx`, `src/features/workout/ReviewWorkoutScreen.tsx`, `src/db/repositories/routines.ts` (`duplicateRoutine`)
- Test: `src/errors/useAttempt.test.tsx`, `RoutineEditorScreen.test.tsx`, `ArchivedRoutinesScreen.test.tsx`, `ArchivedRoutineScreen.test.tsx`, `ExerciseFormScreen.test.tsx`, `ArchivedExercisesScreen.test.tsx`, `SettingsScreen.test.tsx`, `ReviewWorkoutScreen.test.tsx`, `useLogSet.test.tsx`, `routines.test.ts`

**Interfaces:**

- Consumes: `toast.warn` (tarefa 1).
- Produces:
  - `useAttempt(screen: string): (action: string, work: () => void) => boolean`, em `src/errors/useAttempt.ts`, com a mesma assinatura de hoje; `ValidationError` agora vai para `toast.warn({ message })`.
  - `duplicateRoutine(db, id): { id: string; name: string }` (o nome da cópia, para o toast não precisar de uma segunda leitura).

Regras:

- Passam a usar `attempt`, cada uma com a ação de hoje: em `RoutineMenu`, duplicar, arquivar, desfazer arquivamento e excluir (assim "Esta ficha já foi usada em treinos e só pode ser arquivada." e um `ValidationError` de `duplicateRoutine` aparecem como aviso, não como erro); reativar em `ArchivedRoutinesScreen` e `ArchivedRoutineScreen`; arquivar e desfazer em `ExerciseForm`; reativar em `ArchivedExercisesScreen`; mudar um ajuste em `SettingsScreen`. As leituras que falham ao abrir uma tela continuam com `reportError`, e os erros de campo de `saveRoutine` e `saveExercise` continuam no campo.
- `ReviewWorkoutScreen.start` troca a cópia escrita à mão da política (`ValidationError` → `toast.show`) por `attempt('iniciar treino', ...)`. Só a gravação fica dentro: `notifyWorkoutsChanged()` e a navegação vêm depois, e a trava de toque duplo (`starting`) só volta a falso quando a gravação falha.
- Fora do `attempt`, depois de dar certo: em `RoutineMenu.duplicate`, o toast usa o `name` devolvido por `duplicateRoutine` (sai o `getRoutineDraft` da cópia); em `ArchivedRoutinesScreen`, o `toast.show`; em `ArchivedExercisesScreen`, o `reload()`.
- "Nada mudou" em `RoutineEditorScreen` passa a `toast.warn({ message: 'Nada mudou' })`.
- Em `useLogSet.confirm`, a ação é `'corrigir série'` quando `mode === 'correct'`, e `'concluir série'` nos outros casos.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('shows a ValidationError as an aviso and reports any other error'); // src/errors/useAttempt.test.tsx
it('warns "Esta ficha já foi usada em treinos e só pode ser arquivada." instead of the error toast');
// RoutineEditorScreen: delete a routine whose workout was created after the menu opened
it('warns when a routine cannot be duplicated, and names the copy in the toast when it can');
it('says "Nada mudou" as an aviso');
it('shows a rule broken on "Iniciar treino" as an aviso and starts once with two presses'); // "Você já fez um treino hoje."
it('reports a failed reactivation as an error and a successful one with its toast'); // archived routines and exercises
it('reports a failed setting change through the shared hook');
it('reports a failed correction as "corrigir série"'); // useLogSet, the action in the error log
it('gives the name of the copy when duplicating a routine'); // routines.test.ts
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/errors src/features src/db/repositories/routines.test.ts`. Expected: FAIL.

- [ ] **Step 3: Mover, trocar as importações e implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS; `grep -rn "workout/useAttempt\|from './useAttempt'" src/features` não acha nada (em `src/errors`, o teste movido continua importando `./useAttempt`, e está certo).

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: show broken rules as warnings through one shared write hook"
```

### Task 3: Toasts de sucesso que faltavam, e o aviso do treino esquecido

**Files:**

- Modify: `src/features/today/TodayScreen.tsx`, `useToday.ts`, `src/features/routines/RoutineMenu.tsx`, `src/features/exercises/ExerciseForm.tsx`, `src/features/settings/SettingsScreen.tsx`, `src/features/workout/ReviewWorkoutScreen.tsx`
- Test: `TodayScreen.test.tsx`, `RoutineEditorScreen.test.tsx`, `ExerciseFormScreen.test.tsx`, `SettingsScreen.test.tsx`, `ReviewWorkoutScreen.test.tsx`

**Interfaces:**

- Consumes: `toast.show`, `toast.warn` (tarefa 1); `useAttempt` de `src/errors/useAttempt.ts` (tarefa 2); `describeReactivation(name)` de `src/features/routines/archivedText.ts` ("Ficha A reativada"); `FinishOutcome` de `workoutLifecycle.ts`.

Regras (só fora do treino em andamento; os textos são exatamente estes):

- Desfazer a falta na tela Hoje, pelo botão do cartão e pelo "Desfazer" do toast "Falta registrada": `"Falta desfeita"`.
- "Desfazer" do toast de ficha arquivada (`RoutineMenu.undoArchive`): `describeReactivation(nome)`, isto é `"<nome> reativada"`.
- "Desfazer" do toast de exercício arquivado (`ExerciseForm.undoArchive`): `"Exercício reativado"`.
- Mudar um ajuste nas configurações: `"Configuração salva"`.
- "Lançar treino" em data passada: `"Treino lançado"`, depois de abrir o treino criado.
- O treino esquecido que o app fecha sozinho (`closeStaleWorkout` em `useToday.reload`): com o resultado `'completed'` ou `'incomplete'`, o aviso `"O treino que ficou aberto foi encerrado."`; com `'discarded'`, o aviso `"O treino que ficou aberto, sem séries feitas, foi descartado."`. `useToday` passa a usar `useToast`.
- Continuam sem toast: "Iniciar treino", "Continuar treino" (reabrir) e toda ação dentro do treino em andamento. O toast de "Encerrar" continua.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('says "Falta desfeita" when the absence is undone from the card and from the toast');
it('says "Ficha A reativada" after undoing the archive of a routine');
it('says "Exercício reativado" after undoing the archive of an exercise');
it('says "Configuração salva" after a setting changes');
it('says "Treino lançado" after launching a past workout, and nothing after "Iniciar treino"');
it('warns that a forgotten workout was closed, or discarded when it had no done set');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: confirm undo, settings and past workouts, and warn about closed workouts"
```

---

## Parte A: nome próprio das variações

### Task 4: Coluna do nome da variação

**Files:**

- Modify: `src/db/schema.ts`, `src/db/planningSchema.test.ts`, `src/db/workoutsSchema.test.ts`
- Create: `drizzle/<timestamp>_variation_names/` (gerado), `drizzle/migrations.js` regenerado, `src/db/testing/legacySeed.ts`
- Test: `src/db/variationNamesSchema.test.ts`

**Interfaces:**

- Produces:
  - `routineVariations.name`: `text('name')`, nulo. Nulo quer dizer "sem nome, rótulo automático".
  - `src/db/testing/legacySeed.ts`: semeia, só com SQL cru (`db.run` com um `INSERT` escrito à mão), um banco que ainda está numa migração antiga, usando apenas as colunas da primeira migração (`20261130185123_great_puff_adder`): um grupo muscular, um exercício, uma ficha "Ficha A" com duas variações e séries previstas; e, quando o banco já tem as tabelas de treino, um treino encerrado com uma série feita (o mesmo SQL de `insertFinishedWorkoutWithoutTimesKnown`, que sai de `planningSchema.test.ts` e passa a morar aqui). Devolve os ids que os testes precisam (ficha, exercício, treino).

Por que o semeador: o Drizzle escreve todas as colunas do `schema.ts` em cada INSERT (`buildInsertQuery` de `drizzle-orm/sqlite-core`). Assim que `routineVariations.name` entra no `schema.ts`, `saveTestRoutine` num banco antigo falha ("no column named name"), e a partir da tarefa 16 `seedDatabase` também (`exercises.measure`). Regra: **os testes de atualização semeiam o banco antigo só com SQL cru**; `seedDatabase`, `saveTestRoutine` e os repositórios só rodam depois da migração completa.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// src/db/variationNamesSchema.test.ts — same pattern as planningSchema.test.ts:
// OLD_MIGRATIONS = the three existing folders, copied to a temp folder with fs.mkdtempSync + cpSync,
// applied with migrateWithForeignKeysOff; then the whole drizzle/ folder.
it('adds a null name to every variation that already existed');
// old migrations; legacySeed (routine with two variations, and a finished workout); record
// rowCounts → migrate all → counts unchanged, every routine_variations.name is null,
// workouts.variation_label still 'A1', PRAGMA foreign_key_check is []
it('stores a name given to a variation'); // after the full migration, by saveTestRoutine
```

Em `src/db/planningSchema.test.ts` e no teste "adds the tables to a delivery 1 database" de `src/db/workoutsSchema.test.ts`, o banco antigo passa a ser semeado por `legacySeed` no lugar de `seedDatabase` e `saveTestRoutine` (sem isso, os dois quebram nesta tarefa). Em `src/db/planningSchema.test.ts`, os dois números fixos (`toHaveLength(3)` depois de aplicar a pasta inteira, e `lists three migrations`) passam a contar as pastas de `drizzle/` (como `workoutsSchema.test.ts` já faz com `readdirSync`), para que a migração desta tarefa e a da tarefa 16 não os quebrem; o teste da lista continua exigindo as migrações antigas que já exige, agora sem número fixo. A contagem "uma migração por pasta" já está em `src/db/migrate.test.ts`: não se escreve outra.

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/variationNamesSchema.test.ts`. Expected: FAIL.

- [ ] **Step 3: Declarar e gerar** — `pnpm exec drizzle-kit generate --name variation_names`. Conferir que o SQL é só `ALTER TABLE \`routine_variations\` ADD \`name\` text;`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db drizzle
git commit -m "feat: add a name column to routine variations"
```

### Task 5: Rótulo, títulos e regras do nome, num lugar só

**Files:**

- Modify: `src/domain/routines/recurrence.ts`, `types.ts`, `validate.ts`, `versioning.ts`, `src/domain/workouts/titles.ts`
- Modify (só para compilar com a assinatura nova, sem mudar comportamento): `src/db/repositories/routines.ts`, `workouts.ts`, `workoutQueries.ts`, `planning.ts`, `src/features/exercises/usedIn.ts`, `src/features/routines/VariationTabs.tsx`, `PlannedSetsScreen.tsx`, `RoutineSnapshot.tsx`, `ArchivedRoutineScreen.tsx`, `src/features/workout/ReviewWorkoutScreen.tsx`
- Test: `src/domain/routines/recurrence.test.ts`, `validate.test.ts`, `versioning.test.ts`, `src/domain/workouts/titles.test.ts`

**Interfaces:**

- Consumes: `cleanName`, `normalizeText` de `src/domain/text.ts`.
- Produces:

```ts
// types.ts
export type VariationDraft = { name?: string | null; exercises: RoutineExerciseDraft[] }; // undefined/null: automatic

// recurrence.ts
export const VARIATION_NAME_MAX_LENGTH = 20;
export function automaticVariationLabel(routineName: string, index: number, total: number): string; // today's body of variationLabel
export function variationLabel(routineName: string, index: number, total: number, name: string | null): string; // name ?? automatic
export function draftVariationLabels(draft: Pick<RoutineDraft, 'name' | 'variations'>): string[];
export function normalizeVariationName(
  typed: string | null | undefined, routineName: string, index: number, total: number,
): string | null; // null when absent or equal to the automatic label after cleanName; otherwise cleanName(typed), '' included

// validate.ts
export function variationNameField(index: number): string; // "variationName:<index>"
export function variationNameIndex(field: string): number | null; // the index back, or null for other fields
export function countSets(sets: { kind: SetDraft['kind'] }[]): { warmup: number; work: number }; // parameter widened
export function describeSets(sets: { kind: SetDraft['kind'] }[]): string; // parameter widened

// titles.ts
export type TitleSource = {
  routineName: string; variationIndex: number; variationLabel: string; variationCount: number;
};
export function hasCustomVariationName(w: TitleSource): boolean; // label !== automaticVariationLabel(routineName, index, count)
export function variationMention(w: TitleSource): string; // "variação A1", or the name itself: "Foco peito"
export function workoutTitle(w: TitleSource): string; // one variation: routine name; else `${routineName}, ${variationMention(w)}`
export function workoutShortTitle(w: TitleSource): string; // automatic: as today; custom name: same as workoutTitle
```

Regras:

- `hasCustomVariationName` não precisa de coluna nova: o treino já guarda `routineName`, `variationIndex`, `variationCount` e o `variationLabel` do dia, então um treino antigo continua "Ficha A, variação A1" e um feito com nome sai "Ficha A, Foco peito" (tela 20, quadro 4).
- `validateRoutine`, logo depois do nome da ficha, para cada variação com `name` não nulo (o rascunho já chega normalizado do repositório), com o campo `variationNameField(index)`:
  - vazio: `'Dê um nome a esta variação.'`;
  - mais de 20 caracteres: `'Use até 20 caracteres.'`;
  - rótulo igual ao de outra variação da mesma ficha, comparando por `normalizeText` (sem diferenciar maiúsculas e acentos) os rótulos efetivos (`draftVariationLabels`): `'Já existe uma variação com este nome nesta ficha.'`, no campo da variação que tem nome digitado; se as duas têm, no da que vem depois.
- `summarizeChanges`: quando as duas versões têm a variação do mesmo índice e `(before.name ?? null) !== (after.name ?? null)`, a primeira linha daquela variação é `` `Variação ${rótulo anterior} passou a se chamar ${rótulo novo}.` `` (rótulos efetivos de cada versão). As demais linhas usam o rótulo novo, como hoje.
- Chamadas que mudam só para compilar, todas com o comportamento de hoje: em `routines.ts`, `toListItem` passa a usar `draftVariationLabels(draft)` e `listRoutinesUsingExercise` passa `null`; em `workouts.ts`, `insertWorkoutCopy` passa `null`; em `workoutQueries.ts` (`listStartOptions`) e `planning.ts` (`titleOf`), o nome da variação do rascunho (`?? null`) e o `variationIndex` no `workoutTitle`; em `usedIn.ts`, `null`; nas quatro telas de fichas, o nome da variação do rascunho que elas já têm; em `ReviewWorkoutScreen`, `null` (a tarefa 8 troca). As tarefas 6, 7 e 8 completam cada uma.

- [ ] **Step 1: Escrever os testes que falham**

```ts
expect(variationLabel('Ficha A', 0, 2, null)).toBe('A1');
expect(variationLabel('Ficha A', 0, 2, 'Foco peito')).toBe('Foco peito');
expect(automaticVariationLabel('Ficha Teste', 1, 2)).toBe('Ficha Teste 2');
expect(normalizeVariationName('  A1 ', 'Ficha A', 0, 2)).toBeNull(); // Review Focus 2
expect(normalizeVariationName('Foco  peito ', 'Ficha A', 0, 2)).toBe('Foco peito');
expect(normalizeVariationName('', 'Ficha A', 0, 2)).toBe('');
expect(normalizeVariationName(undefined, 'Ficha A', 0, 2)).toBeNull();
expect(draftVariationLabels({ name: 'Ficha A', variations: [{ name: 'Foco peito', exercises: [] }, { exercises: [] }] }))
  .toEqual(['Foco peito', 'A2']);
it('asks for a name when the field was emptied'); // field 'variationName:1', 'Dê um nome a esta variação.'
it('refuses a name longer than 20 characters');
it('refuses a name already used in the routine, ignoring case and accents'); // 'Foco Peito' and 'foco peito'
it('refuses a name equal to the automatic label of another variation'); // name 'A2' on the first of two
it('says a variation was renamed, with the old and the new label');
// A1 → 'Foco peito': 'Variação A1 passou a se chamar Foco peito.'; 'Foco peito' → null: 'Variação Foco peito passou a se chamar A1.'
it('says nothing about names when only the routine name changed'); // Ficha A → Ficha B, no names
expect(workoutTitle({ routineName: 'Ficha A', variationIndex: 0, variationLabel: 'Foco peito', variationCount: 2 }))
  .toBe('Ficha A, Foco peito');
expect(workoutTitle({ routineName: 'Ficha B', variationIndex: 0, variationLabel: 'B1', variationCount: 2 }))
  .toBe('Ficha B, variação B1');
expect(workoutShortTitle({ routineName: 'Ficha B', variationIndex: 0, variationLabel: 'B1', variationCount: 2 }))
  .toBe('Ficha B1');
expect(variationMention({ routineName: 'Ficha A', variationIndex: 1, variationLabel: 'A2', variationCount: 2 }))
  .toBe('variação A2');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain`. Expected: FAIL.

- [ ] **Step 3: Implementar** as funções acima e ajustar as chamadas listadas nas Regras.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS (os testes existentes de telas e repositórios continuam passando sem mudança).

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: compute variation labels and titles with an optional custom name"
```

### Task 6: Repositório: gravar, ler e versionar o nome

**Files:**

- Modify: `src/db/repositories/routines.ts`, `workouts.ts`, `exercises.ts` (tipo de `usedIn`), `src/features/exercises/usedIn.ts`
- Test: `src/db/repositories/routines.test.ts`, `workouts.start.test.ts`, `src/features/exercises/usedIn.test.ts`

**Interfaces:**

- Consumes: `variationLabel`, `normalizeVariationName`, `draftVariationLabels` (tarefa 5); `routineVariations.name` (tarefa 4).
- Produces:
  - `getRoutineDraft(...).draft.variations[i].name`: `string | null`, sempre preenchido.
  - `RoutineListItem.variationLabels` com os nomes.
  - `listRoutinesUsingExercise(db, exerciseId): { routineName: string; variationCount: number; variationLabels: string[] }[]`; `ExerciseDetail.usedIn` com o mesmo tipo; `Usage` em `usedIn.ts` ganha `variationCount: number`.
  - O treino iniciado (`insertWorkoutCopy`) grava em `variationLabel` o rótulo com o nome que a variação tem naquele momento.

Regras:

- `readDraft` lê `routineVariations.name`; `insertChildren` grava `variation.name ?? null`.
- `normalizeDraft` passa cada nome por `normalizeVariationName` com o nome da ficha já limpo e o total de variações final. Validação, linhas, retrato, comparação e resumo usam só a forma normalizada (como hoje com o nome da ficha).
- `contentKey` inclui o nome normalizado de cada variação: renomear é uma alteração como outra qualquer, com versão nova e linha no histórico.
- `describeUsage` decide "ficha de uma variação só" por `variationCount === 1`, não mais comparando o rótulo: uma ficha de uma variação nunca mostra o detalhe, com ou sem nome.
- `duplicateRoutine` copia os nomes das variações.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('saves a variation name and reads it back');
it('stores no name when the automatic label was typed, so the label follows a later routine name');
// save 'A1' typed on Ficha A → name null; rename the routine to 'Ficha B' → list labels ['B1', 'B2']
it('creates a version with a history line when only a variation name changes');
// summary ['Variação A1 passou a se chamar Foco peito.'], changed: true, version + 1
it('refuses a duplicate name with the field of that variation'); // ValidationError field 'variationName:1'
it('keeps the names in the version snapshot, and opens an old snapshot without names');
// getRoutineVersion of a version saved before (raw JSON without "name") → labels A1, A2
it('lists the routine card labels with the names'); // ['Foco peito', 'A2']
it('names the variations that use an exercise with their names, and the variation count');
it('copies the label of the day into a workout started from a named variation'); // workouts.variation_label 'Foco peito'
it('keeps the label of an earlier workout after the variation is renamed'); // Review Focus 1
// usedIn.test.ts
it('shows no detail for a routine with one variation, even with a name');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db src/features/exercises`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: store, version and copy custom variation names"
```

### Task 7: Edição da ficha: "Nome desta variação" e abas que rolam

Tela de referência: `20-nome-da-variacao`, quadros 1 e 2.

**Files:**

- Modify: `src/ui/TextField.tsx`, `src/features/routines/routineDraftOps.ts`, `useRoutineEditor.ts`, `RoutineForm.tsx`, `VariationTabs.tsx`, `RoutineEditorScreen.tsx`
- Test: `src/ui/TextField.test.tsx`, `src/features/routines/useRoutineEditor.test.tsx`, `RoutineEditorScreen.test.tsx`

**Interfaces:**

- Consumes: `automaticVariationLabel`, `draftVariationLabels`, `normalizeVariationName`, `VARIATION_NAME_MAX_LENGTH` (tarefa 5); `variationNameIndex` (tarefa 5); `saveRoutine` com as regras do nome (tarefa 6).
- Produces:

```ts
// TextField: new optional prop
maxLength?: number;
// routineDraftOps.ts
export function setVariationNameAt(draft: RoutineDraft, index: number, name: string): RoutineDraft;
// useRoutineEditor.ts — RoutineEditor gains
setVariationName(index: number, name: string): void;
// VariationTabs props become
type Props = {
  labels: string[]; selected: number;
  onSelect: (index: number) => void; onDuplicate: () => void; onRemove: (index: number) => void;
};
// RoutineForm props gain
variationNameError?: string;
```

Regras:

- Logo abaixo das abas, `TextField` com rótulo `"Nome desta variação"`, `maxLength={20}`, valor `variation.name ?? automaticVariationLabel(draft.name, selected, total)`, e `onChangeText` → `setVariationName(selected, text)` (o texto cru; a limpeza é do repositório). Sem texto "(automático)". Um campo por variação: trocar de aba mostra o nome da aba escolhida. O campo aparece também numa ficha de uma variação só.
- `draftKey` compara o nome normalizado (`normalizeVariationName`), para que digitar de volta o rótulo automático não conte como mudança.
- `duplicateVariationAt`: a cópia nasce sem nome (rótulo automático), para não repetir o nome da original.
- `VariationTabs` recebe os rótulos prontos (`draftVariationLabels(draft)`), numa única linha que rola para os lados (`ScrollView` horizontal, sem `flexWrap`), com o "+" no fim; um rótulo vazio continua virando `Variação N`. O diálogo de remover usa o mesmo rótulo.
- `RoutineEditorScreen`: um `ValidationError` cujo campo dá `variationNameIndex(field) !== null` seleciona aquela variação, rola a lista ao topo (como faz com o nome) e mostra a mensagem embaixo do campo, enquanto o rascunho não mudar.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('limits the typed text to maxLength'); // TextField
it('shows the automatic label in the name field and keeps it untouched when nothing is typed');
it('renames the selected variation and shows the new name on its tab');
it('does not count typing the automatic label back as a change'); // dirty false
it('starts a duplicated variation without a name');
it('shows "Dê um nome a esta variação." under the field when it was emptied, on that variation');
// name typed on A2, A1 selected when saving → A2 selected, error under the field
it('shows the duplicate-name error under the field');
it('saves a new name and leaves with "Ficha salva"');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/ui src/features/routines`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: name each variation in the routine editor"
```

### Task 8: O nome nas outras telas

Telas de referência: `20-nome-da-variacao`, quadros 3, 4 e 5.

O que as tarefas 5 e 6 deixaram: o card da lista de fichas, "Usado em", os títulos da tela Hoje, do resumo e do treino encerrado e o calendário já mostram o nome, porque leem rótulos e títulos dos repositórios. Faltam as telas que montam o rótulo por conta própria; esta tarefa troca cada uma e prova as que já estão certas.

**Files:**

- Modify: `src/features/workout/useReviewDraft.ts`, `ReviewWorkoutScreen.tsx`, `RoutineSwitchSheet.tsx`, `src/features/routines/PlannedSetsScreen.tsx`, `RoutineSnapshot.tsx`, `ArchivedRoutineScreen.tsx`
- Test: `ReviewWorkoutScreen.test.tsx`, `PlannedSetsScreen.test.tsx`, `RoutineHistoryScreen.test.tsx`, `ArchivedRoutineScreen.test.tsx`, `RoutineListScreen.test.tsx`, `src/features/today/TodayScreen.test.tsx`

**Interfaces:**

- Consumes: `draftVariationLabels`, `variationMention`, `workoutTitle` (tarefa 5).
- Produces: `Review` (em `useReviewDraft.ts`) ganha `variationLabels: string[]`.

Regras:

- "Conferir o treino" (normal e lançamento): as abas mostram `review.variationLabels`, com "a da vez" e "próxima" como hoje. As abas ficam numa linha que rola para os lados (`ScrollView` horizontal, conteúdo com `flexGrow: 1`, cada aba com `flexGrow: 1`, `minWidth: 140`, rótulo em uma linha): duas abas curtas dividem a largura, como no quadro 5; nomes compridos rolam.
- Folha "Qual ficha você vai fazer?": a linha diz `"programada para hoje, Foco peito"` ou `"programada para terça, variação B1"`, por `variationMention(option)`.
- Séries previstas: título `workoutTitle(...)` da variação selecionada ("Ficha A, Foco peito"; uma variação só: o nome da ficha).
- Retrato de versão e ficha arquivada: rótulos por `draftVariationLabels`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('shows the variation names on the review tabs, with "a da vez" and "próxima"');
it('says the name in the routine sheet: "programada para hoje, Foco peito"');
it('titles the planned sets with the name: "Ficha A, Foco peito"');
it('shows the names as chips on the routine card, and B1 B2 for a routine without names');
it('titles the Today rows "Ficha A, Foco peito" and "Ficha B, variação B1"');
it('shows the rename line in the routine history and the name in the version snapshot');
it('shows the names on the tabs of an archived routine');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: show variation names on the review, routine and history screens"
```

---

## Parte B: mudar a ordem e os exercícios do treino

Nada da ficha muda, e não há migração: o treino já tem `workout_exercises.position`. O pré-preenchimento, a última vez e a série da vez dependem só do exercício e das suas séries, não da posição, e não mudam. O estado da tela de registrar série é guardado por `workoutId:position`; as mudanças só são gravadas no resumo, com nenhuma tela de registro aberta, então não há ajuste por fazer ali. "Trocar exercício" e "Pular" continuam valendo na tela de registrar série, pela folha do lápis (tarefa 12), e gravam na hora; "Adicionar exercício" fora do modo de edição continua gravando na hora, como hoje.

### Task 9: Repositório: aplicar as alterações do treino numa transação

**Files:**

- Create: `src/domain/list.ts`
- Modify: `src/db/repositories/workouts.ts`
- Test: `src/domain/list.test.ts`, `src/db/repositories/workouts.edits.test.ts` (novo)

**Interfaces:**

- Produces:

```ts
// src/domain/list.ts
export function moveItem<T>(items: T[], from: number, to: number): T[]; // as dragging a row does; out of range: an unchanged copy
// workouts.ts
/** One exercise of the workout as it should end up, in the final order. */
export type WorkoutEditRow = {
  workoutExerciseId: string | null; // null: added now
  exerciseId: string; // different from the stored one: swapped
};
export function applyWorkoutEdits(db: Db, workoutId: string, rows: WorkoutEditRow[]): void;
```

Regras (`applyWorkoutEdits`, tudo numa transação; uma recusa não deixa nada gravado):

- Recusa com `ValidationError('workout', 'Este treino já foi encerrado.')` quando o treino não está `in_progress`, e com `ValidationError('exercises', 'O treino precisa de pelo menos um exercício.')` (a mesma mensagem de `startWorkout`) quando `rows` está vazio.
- Um `workoutExerciseId` de outro treino, ou repetido, é `Error` comum.
- Exercício do treino que não está em `rows`: **tirado**. Recusado com `ValidationError('exercise', 'Este exercício já tem séries feitas e não pode ser tirado.')` se tem série feita; senão, as suas séries e ele são apagados.
- `exerciseId` diferente do gravado: **trocado**, pelas mesmas regras de `replaceWorkoutExercise` (recusa com série feita, guarda o original da primeira troca, apaga a previsão). Extraia o miolo de `replaceWorkoutExercise` num auxiliar interno usado pelas duas, sem mudar o comportamento dela.
- `workoutExerciseId` nulo: **acrescentado**, com duas séries de trabalho pendentes, como `addWorkoutExercises` (extraia também o miolo dela num auxiliar).
- As posições são regravadas 0, 1, 2… na ordem de `rows`.
- `currentPosition` acompanha o exercício em andamento: a posição nova dele; se ele foi tirado, a do primeiro exercício que vinha depois dele na ordem antiga e ficou; se nenhum ficou depois, a do último que ficou antes dele.
- As séries feitas e o "pulado" ficam com o exercício.

- [ ] **Step 1: Escrever os testes que falham**

```ts
expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
it('rewrites the order and keeps done sets and the skip with their exercise');
it('keeps the exercise in progress when it moves, and when others move around it'); // Review Focus 5
it('swaps, removes and adds in one save'); // getWorkout: order, originalExerciseName, two work sets on the added one
it('moves the exercise in progress to the next one when it is removed, or the previous when it was last');
it('continues from the right exercise after the app is reopened'); // fresh getWorkout: currentPosition
it('refuses to remove or swap an exercise with a done set, writing nothing'); // Review Focus 5: order unchanged after the refusal
it('refuses to leave the workout without exercises, and an ended workout');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/list.test.ts src/db/repositories/workouts.edits.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db src/domain && pnpm typecheck`. Expected: PASS (os testes de `replaceWorkoutExercise` e `addWorkoutExercises` continuam passando).

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: apply reorders, swaps, removals and additions to a workout at once"
```

### Task 10: Conferir o treino: arrastar os exercícios

Tela de referência: `22-reordenar-exercicios`, os quadros da "Conferir o treino". Vale também no modo de lançar treino em data passada, que é a mesma tela. Nada mais muda nela: ela já é um rascunho até "Iniciar treino".

**Files:**

- Modify: `src/features/workout/useReviewDraft.ts`, `ReviewExerciseRow.tsx`, `ReviewWorkoutScreen.tsx`, `MiniPlates.tsx`, `src/features/routines/RoutineEditorScreen.test.tsx` (passa a usar o auxiliar compartilhado)
- Create: `src/testing/reorder.ts`
- Test: `useReviewDraft.test.ts`, `ReviewWorkoutScreen.test.tsx`, `MiniPlates.test.tsx`

**Interfaces:**

- Consumes: `moveItem` (tarefa 9); `describeSets` com parâmetro alargado (tarefa 5); `useReorderableDrag` e `ReorderableList` de `react-native-reorderable-list`, como em `src/features/routines/EditorExerciseList.tsx` e `ExerciseRow.tsx`.
- Produces:

```ts
// useReviewDraft.ts
export function moveInReview(list: ReviewExercise[], from: number, to: number): ReviewExercise[];
// ReviewDraftApi gains
move(from: number, to: number): void;
// ReviewExerciseRow props become (must be rendered inside a ReorderableList)
type Props = {
  exercise: { exerciseName: string; groupName: string; sets: { kind: SetKind; done?: boolean }[] };
  launching?: boolean; // as today: past-day launch says "Tirar X deste treino", else "do treino de hoje"
  highlighted?: boolean; // name in the accent colour (the exercise in progress, task 11)
  skipped?: boolean; // "pulado" before the set summary (task 11)
  onSwap?: () => void; // without it, no swap button
  onRemove?: () => void; // without it, no remove button
};
// MiniPlates gains an optional prop
done?: boolean[]; // a done set is drawn filled
// src/testing/reorder.ts — moved from RoutineEditorScreen.test.tsx, with the list's testID as a parameter
export async function reorder(testID: string, from: number, to: number): Promise<void>;
```

Regras:

- Cada linha ganha, à esquerda, a alça (`grip`, 44 × 44) com `accessibilityLabel` `` `Arrastar ${exerciseName}` ``, `onLongPress={drag}` e `delayLongPress={200}`, exatamente como `ExerciseRow` da edição da ficha. Trocar e tirar continuam à direita.
- A tela passa de `ScrollView` a `ReorderableList` (`testID="review-exercise-list"`), que é o rolador da tela inteira: data, título, abas e fatos são o cabeçalho; "Adicionar exercício" é o rodapé. A frase e o botão de iniciar ficam fixos embaixo, como hoje.
- `onReorder({ from, to })` → `draft.move(from, to)`. O treino começa (ou é lançado) na ordem da lista. Trocar de variação ou de ficha recomeça a lista, como hoje.
- O auxiliar `reorder` de `RoutineEditorScreen.test.tsx` (hoje local, preso a `getByTestId('exercise-list')`) vai para `src/testing/reorder.ts` como `reorder(testID, from, to)`; `RoutineEditorScreen.test.tsx` passa a chamar `reorder('exercise-list', …)`, e os testes desta tarefa `reorder('review-exercise-list', …)`. Nenhuma cópia local.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('moves a review row and keeps its key, swap and planned sets'); // moveInReview
it('shows a drag handle on each row: "Arrastar Leg press 45°"');
it('starts the workout in the order the exercises were dragged to'); // getWorkout(...).exercises order
it('launches a past workout in the dragged order');
it('swaps the right exercise after a move'); // swap the row that was moved
it('draws done sets filled in the mini dumbbells'); // MiniPlates done
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: drag exercises into another order before the workout starts"
```

### Task 11: Resumo do treino: modo de edição com "Salvar alterações"

Tela de referência: `22-reordenar-exercicios`, os quadros do resumo: normal com o lápis, "Editar ligado" e "Depois de salvar" (terceira versão da tela: no resumo, mudar a ordem, trocar, tirar e adicionar acontecem num modo de edição, num rascunho gravado por "Salvar alterações").

**Files:**

- Create: `src/features/workout/useWorkoutEditDraft.ts`
- Modify: `src/features/workout/WorkoutTopBar.tsx`, `WorkoutSummaryScreen.tsx`
- Test: `useWorkoutEditDraft.test.tsx` (novo), `WorkoutTopBar.test.tsx`, `WorkoutSummaryScreen.test.tsx`, `LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `applyWorkoutEdits`, `WorkoutEditRow`, `moveItem` (tarefa 9); `ReviewExerciseRow` com ações opcionais e `MiniPlates` com `done` (tarefa 10); nos testes, `reorder('summary-edit-list', from, to)` de `src/testing/reorder.ts` (tarefa 10); `getExercise` (para o nome e o grupo do exercício escolhido, como `lookUp` em `useReviewDraft.ts`); `usePickerResult` de `src/features/exercises/pickerResult.ts`, como `LogSetScreen` usa em "Trocar exercício" (`swapPicker.open({ mode: 'single', exclude })`) e o resumo já usa em "Adicionar exercício" (`mode: 'multiple'`); `positionInProgress` de `exerciseOrder.ts`; `useAttempt` de `src/errors/useAttempt.ts` e `toast.warn` (tarefas 1 e 2).
- Produces:

```ts
// WorkoutTopBar: new optional prop, drawn left of the pause button, only while the workout runs
actions?: ReactNode;
// WorkoutTopBar.tsx — the square 44 × 44 top-bar button, also used for the pause button
export function TopBarIconButton(props: {
  icon: IconName; label: string; active?: boolean; onPress: () => void;
}): JSX.Element; // outline colors.line2; active: outline and icon in colors.accent, accessibilityState.selected

// useWorkoutEditDraft.ts
export type EditRow = {
  key: string; // the workout exercise id, or "added-<n>"
  workoutExerciseId: string | null;
  exerciseId: string;
  exerciseName: string;
  groupName: string;
  sets: { kind: SetKind; done: boolean }[]; // a swapped row keeps the kinds, none done
  hasDoneSet: boolean;
  skipped: boolean;
  inProgress: boolean;
};
export type WorkoutEditDraft = {
  editing: boolean;
  rows: EditRow[]; // empty while not editing
  changed: boolean; // rows differ from the workout (order, exercise, removed, added)
  start(): void; // rows from the workout as it is now
  discard(): void;
  move(from: number, to: number): void;
  replace(key: string, exerciseId: string): void; // throws for an unknown exercise; ignored on a row with a done set
  remove(key: string): void; // ignored on a row with a done set, and on the last row
  add(exerciseIds: string[]): void; // at the end, two work sets each, like addToReview
  toEdits(): WorkoutEditRow[];
};
export function useWorkoutEditDraft(workout: Workout): WorkoutEditDraft;
```

Regras:

- O botão de pausar de `WorkoutTopBar` vira `TopBarIconButton` (ícone `pause`, rótulo `"Pausar treino"`), sem mudar de aparência. No topo do resumo, em `actions`, ao lado dele, outro `TopBarIconButton` com o ícone `edit` (lápis), `label="Editar exercícios"` e `active={editing}` (`accessibilityState={{ selected: editing }}`). Ligado, o lápis continua lápis, com contorno e ícone em `colors.accent`. Nenhuma outra cópia do estilo do botão.
- **Desligado** (o padrão): o resumo é exatamente o de hoje: blocos de `WorkoutExerciseBlock`, "Adicionar exercício" gravando na hora, e "Continuar: …" embaixo.
- **Ligado** (`draft.start()`): no lugar dos blocos, uma `ReorderableList` (`testID="summary-edit-list"`) de linhas `ReviewExerciseRow` com alça, nome (o exercício em andamento em `colors.accent`), grupo, mini-halteres com as séries feitas cheias e `describeSets` ("1 aquec. + 3 trab."; um pulado diz `pulado`). Trocar e tirar aparecem só num exercício sem série feita; tirar não aparece quando resta um exercício só. Tirar não pede confirmação. Trocar abre o mesmo seletor de exercício de "Trocar exercício" (`mode: 'single'`, excluindo os exercícios do rascunho) e muda só o rascunho. "Adicionar exercício" continua no fim da lista e acrescenta ao rascunho (`mode: 'multiple'`, excluindo os do rascunho). Tocar numa linha não abre nada.
- Com o editar ligado, o botão de baixo é `"Salvar alterações"` (ícone `check`, `variant="primary"`) no lugar de "Continuar: …". Ele grava por `attempt('salvar alterações', () => applyWorkoutEdits(db, workout.id, draft.toEdits()))`, uma vez só mesmo com dois toques (referência de "salvando", como `starting` em `ReviewWorkoutScreen`); deu certo: `notifyWorkoutsChanged()` e o resumo volta ao normal, na ordem nova, sem toast de sucesso (regra das tarefas 1 a 3: nenhum toast de sucesso com o treino em andamento; a própria lista mostra o que mudou). Sem nada mudado (`changed` falso): só desliga o editar e mostra o aviso `toast.warn({ message: 'Nada mudou' })`. Falhou: o editar continua ligado, com o rascunho, e o erro aparece pelo caminho de sempre.
- Tocar no lápis com o editar ligado, ou o botão voltar do celular (`BackHandler`, só com a tela em foco, como em `RoutineEditorScreen`), desliga o editar e descarta o rascunho, sem perguntar.
- O modo de edição é só da tela: começa desligado sempre que o resumo ganha foco. Com o treino pausado, o topo é o de pausa (sem o lápis) e a lista está apagada e sem toque, como o resto.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useWorkoutEditDraft.test.tsx
it('starts from the workout, marks done sets and the exercise in progress');
it('moves, swaps, removes and adds in the draft only'); // getWorkout unchanged
it('refuses to swap or remove a row with a done set, and to remove the last row');
it('gives the final rows to save, with null ids for the added ones');
// WorkoutSummaryScreen.test.tsx
it('shows the pencil next to pause, and the summary of today while it is off');
it('shows short rows with handles, swap and remove, and "Salvar alterações" when it is on'); // no plate-bar-* testIDs
it('shows only the handle on an exercise with a done set, and no remove on the last one');
it('saves a reorder, a swap, a removal and an addition at once, with no success toast'); // Review Focus 5
it('says "Nada mudou" as an aviso when nothing changed');
it('keeps "Continuar" on the same exercise after saving'); // Review Focus 5
it('discards the draft from the pencil and from the back button');
it('saves once for two quick taps on "Salvar alterações"');
it('starts with edit off when the summary gains focus again');
it('leads "Anterior" and "Próximo" by the new order'); // LogSetScreen after applyWorkoutEdits
it('renders the actions only while the workout runs'); // WorkoutTopBar
it('draws TopBarIconButton with the accent outline and selected state when active'); // WorkoutTopBar
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: edit the exercises of a workout in progress from its summary"
```

### Task 12: Registrar série: o lápis, pular com confirmação e a navegação no fim da página

Desenho geral, seção 5.5, item "**Editar na tela de registrar série.**"; tela de referência: `25-editar-na-tela-do-exercicio`, quadros 2 a 4 (o quadro 1 é a tela de hoje; o 5 é da tarefa 15). Vem antes da tarefa 15 e das tarefas da série por tempo, que se apoiam nesta tela.

**Files:**

- Modify: `src/features/workout/LogSetScreen.tsx`, `ExerciseNav.tsx`, `src/ui/OptionSheet.tsx`, `src/ui/ConfirmDialog.tsx`
- Test: `LogSetScreen.test.tsx`, `src/ui/OptionSheet.test.tsx` (novo), `src/ui/ConfirmDialog.test.tsx`

**Interfaces:**

- Consumes: `WorkoutTopBar.actions` e `TopBarIconButton` de `WorkoutTopBar.tsx` (tarefa 11); `useAttempt` (tarefa 2); `replaceWorkoutExercise`, `setExerciseSkipped`, `positionAfterSkip`, `usePickerResult` como `LogSetScreen` já usa hoje.
- Produces:

```ts
// OptionSheet becomes generic: optional icons, and an optional value (no row checked: a list of actions)
export type Option<T extends string | number = number> = { value: T; label: string; icon?: IconName };
export function OptionSheet<T extends string | number>(props: {
  visible: boolean; title: string; options: Option<T>[]; value?: T;
  onSelect: (value: T) => void; onClose: () => void;
}): JSX.Element;
// ConfirmDialog: `message` becomes optional (no paragraph when absent)
message?: string;
```

Regras:

- No topo, ao lado do botão de pausar, o lápis: `<TopBarIconButton icon="edit" label="Editar exercício" onPress={…} />` (tarefa 11) passado em `actions` de `WorkoutTopBar`, sem `active` e sem estilo próprio. Ele abre a `OptionSheet` com o título igual ao nome do exercício, as opções `"Trocar exercício"` (ícone `swap`) e `"Pular exercício"` (ícone `skip`), sem nenhuma marcada, e "Cancelar". O ícone de cada opção fica num quadrado arredondado à esquerda do rótulo (quadro 3). As telas de configurações e o descanso da ficha continuam iguais (passam `value`).
- A fileira de rodapé com "Trocar exercício" e "Pular" sai. Como hoje: o lápis não existe com o treino pausado (o topo é o de pausa) nem num treino encerrado aberto para corrigir uma série (o topo é o `TopBar` com voltar, sem pausar, trocar nem pular).
- "Trocar exercício" faz o que o botão faz hoje: abre o seletor (`mode: 'single'`), e um exercício com série feita é recusado pelo repositório, que vira aviso pelo `attempt`. Hoje o botão fica desligado com série feita; na folha a opção aparece sempre, e a recusa é o aviso `"Este exercício já tem séries feitas e não pode ser trocado."`.
- "Pular exercício" abre o `ConfirmDialog` com o título `` `Pular ${exerciseName}?` ``, sem mensagem, `confirmLabel="Pular"` (sem `danger`) e `cancelLabel="Cancelar"`. Confirmar faz o que "Pular" faz hoje (`skip`, com a espera de 500 ms e a ida ao exercício seguinte ou ao anterior). Sem toast de sucesso.
- "‹ Anterior" e "Próximo ›" (`ExerciseNav`) ficam fixos no fim da página, no lugar do rodapé, fora da rolagem, em duas caixas iguais: no primeiro exercício só "Próximo", à direita; no último, só "Anterior", à esquerda (o lugar vazio continua guardado, como hoje). O conteúdo de cima rola por baixo deles: numa tela baixa, o cartão nunca fica coberto, só rola.
- Com o teclado numérico aberto, a fileira de navegação some e o teclado ocupa o lugar dela, como o rodapé fazia hoje; ao fechar o teclado, ela volta.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('lists actions with icons and no checked row when there is no value'); // OptionSheet
it('draws the dialog without a message when none is given'); // ConfirmDialog
it('opens the sheet from the pencil with the exercise name, "Trocar exercício" and "Pular exercício"');
it('has no swap and skip buttons at the bottom any more');
it('swaps from the sheet, and warns when the exercise already has a done set');
it('asks "Pular Remada curvada com barra?" and skips only on "Pular"'); // cancel: still on the exercise, not skipped
it('pins "‹ Anterior" and "Próximo ›" at the bottom, only "Próximo" on the first and only "Anterior" on the last');
it('hides the navigation while the number pad is open and brings it back after OK');
it('shows no pencil while paused or when correcting a set of an ended workout');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/LogSetScreen.test.tsx src/ui`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: move swap and skip into a sheet and pin the exercise navigation"
```

### Task 13: Cartão da série mais alto e alinhado

Desenho geral, seção 5.5, item "**Cartão da série mais alto e alinhado.**"; tela de referência: `26-cartao-da-serie-alinhado`, a opção escolhida: A, sem os rótulos "carga" e "repetições".

**Files:**

- Modify: `src/features/workout/ValueStepper.tsx`, `SetCard.tsx`
- Test: `ValueStepper.test.tsx`, `SetCard` pelos testes de `LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: nada novo.
- Produces: `ValueStepper` com as mesmas props e os mesmos rótulos de acessibilidade de hoje; só o desenho muda. E `export const UNIT_WIDTH: number` em `ValueStepper.tsx` (a largura da coluna da unidade, usada pelo teste).

Regras:

- Cada linha (`ValueStepper`): os botões de menos e de mais com 56 × 56, encostados nas bordas do cartão; entre eles, o número alinhado à direita até um eixo fixo e a unidade alinhada à esquerda logo depois dele, numa coluna de largura fixa (`UNIT_WIDTH`, o bastante para "reps"). Assim, nas duas linhas, os algarismos terminam no mesmo x e "kg" e "reps" começam no mesmo x. A linha pontilhada continua sob o número, e tocar no número continua abrindo o teclado.
- Continua sem rótulo "carga" ou "repetições" sobre os números (hoje já não há): a unidade diz. Não se acrescenta nenhum.
- O cartão fica mais alto: mais espaço entre as linhas e entre o cartão e "Concluir série", ocupando a altura que o rodapé deixou (tarefa 12). Seletor de tipo, número da série e "Concluir série" como hoje.
- A frase de origem da carga ("última vez 65 kg, mais 2,5 de hoje") não é tocada aqui: a tarefa 14 a troca pela linha "última vez 65 kg × 10" com as setas.
- Tem de caber "137,5 kg" e "999 reps" numa tela de 360 dp de largura sem cortar nem quebrar linha: o número usa `numberOfLines={1}` e, só se faltar espaço, encolhe (`adjustsFontSizeToFit`, `minimumFontScale` 0,8).
- O cartão da série por tempo (tarefas 23 e 25) usa este mesmo `ValueStepper`, então as linhas do tempo e da carga ficam no mesmo eixo.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('keeps the stepper labels: "Diminuir carga", "Aumentar repetições", "Carga, 62,5 kg, toque para digitar"');
it('draws the unit in its own fixed-width column right after the number'); // testID per part, style width === UNIT_WIDTH
it('keeps a 3-digit load and 999 reps on one line'); // numberOfLines 1 on the number
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar** — e conferir no emulador, com a largura de 360 dp, "137,5 kg" e "999 reps".

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: align the load and reps rows of a taller set card"
```

### Task 14: A linha da última vez, com setas, no cartão da série

Desenho geral, seção 5.5, item "**Setas de comparação no cartão da série.**" (forma final, decidida em 01/12/2026: opção A da tela `27-ultima-vez-com-setas`, a última vez e a diferença na mesma linha). A frase de origem da carga sai.

**Files:**

- Create: `src/domain/workouts/lastTimeLine.ts`, `src/features/workout/LastTimeRow.tsx` (o componente `LastTimeRow`, que recebe a `LastTimeLine`; nomes diferentes para o tipo e o componente)
- Modify: `src/theme/tokens.ts`, `src/domain/workouts/prefill.ts`, `src/features/workout/useLogSet.ts`, `SetCard.tsx`
- Test: `src/domain/workouts/lastTimeLine.test.ts` (novo), `prefill.test.ts`, `src/theme/tokens.test.ts`, `useLogSet.test.tsx`, `LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `lastTimeValues(slots, last)` de `prefill.ts` (a busca da série equivalente que a tabela de comparação já usa; não se escreve outra); `formatLoad` de `src/domain/load.ts`.
- Produces:

```ts
// tokens.ts — the app's only green
colors.up // '#5FD4A8'

// lastTimeLine.ts
export type ValueDiff = {
  field: 'load' | 'reps';
  direction: 'up' | 'down';
  text: string; // "2,5 kg", "2 reps", "1 rep"
  spoken: string; // "2,5 kg a mais", "1 repetição a menos"
};
export type LastTimeLine = {
  lastText: string; // "última vez 65 kg × 10", or "última vez --" when there is no equivalent set
  diffs: ValueDiff[]; // load first, then reps; a value with no difference, or null on either side, is left out
  spoken: string; // "última vez 65 kg, 10 repetições; hoje 2,5 kg a mais, 1 repetição a menos" | "sem registro da última vez"
};
export function lastTimeLine(
  current: { loadGrams: number | null; reps: number | null },
  last: { loadGrams: number | null; reps: number | null } | null,
): LastTimeLine;

// LogSet gains
lastTime: LastTimeLine; // the values on the card now (edits included) against the equivalent set last time
lastTimeWith(override: PadOverride): LastTimeLine; // the same, with the number on the pad in place (like canConfirmWith)
```

Regras:

- **Sai a frase de origem.** Hoje ela nasce em `applyTodaysDifference` (`prefill.ts`), que devolve `note`, passa por `Prefill.note` e `LogSet.note`, e é desenhada em `SetCard` (`mode === 'record' && logSet.note !== null`). A regra do pré-preenchimento não muda (a diferença de hoje continua aplicada à carga); somem só `note` de `Prefill` e de `LogSet`, o texto que `applyTodaysDifference` montava, o trecho de `SetCard` que o desenhava, e o `formatLoad` de `prefill.ts` se ficar sem uso.
- **A linha está sempre lá**, centralizada na vertical no espaço entre o seletor de tipo e as linhas de valores, e centralizada na largura: `lastText` em `colors.textMuted`, seguido de cada `ValueDiff` com um triângulo cheio (para cima em `colors.up`, para baixo em `colors.danger`) desenhado por uma `View` (bordas transparentes, sem caractere de fonte; `testID` `diff-up` ou `diff-down`) e o texto ao lado ("2,5 kg", "1 rep") na cor do triângulo. Como ela nunca some, o cartão não muda de altura.
- A comparação é com a mesma série do treino anterior daquele exercício: a mesma `last` da tabela de comparação de `useLogSet` (`sameVariation ?? anywhere`) e a mesma busca, `lastTimeValues`, no item da série da vez. Vale também para a série a mais (equivalente pelo tipo e pelo número dentro do tipo) e para a correção de uma série feita. Sem treino anterior, ou sem aquela série nele: `"última vez --"`, sem setas.
- Um valor sem diferença não ganha seta; tudo igual: só `"última vez 65 kg × 10"`.
- A diferença acompanha ao vivo os toques em − e + e o número que está sendo digitado no teclado.
- Leitor de tela: a linha é um texto só, `accessibilityLabel={lastTime.spoken}`. Com tudo igual: `"última vez 65 kg, 10 repetições"`.
- Plural: "1 rep" e "2 reps"; falado, "1 repetição" e "2 repetições". A carga sempre com vírgula, por `formatLoad`.
- As tarefas da série por tempo estendem isto aos segundos (tarefas 17 e 24).

- [ ] **Step 1: Escrever os testes que falham**

```ts
expect(lastTimeLine({ loadGrams: 67500, reps: 9 }, { loadGrams: 65000, reps: 10 })).toEqual({
  lastText: 'última vez 65 kg × 10',
  diffs: [
    { field: 'load', direction: 'up', text: '2,5 kg', spoken: '2,5 kg a mais' },
    { field: 'reps', direction: 'down', text: '1 rep', spoken: '1 repetição a menos' },
  ],
  spoken: 'última vez 65 kg, 10 repetições; hoje 2,5 kg a mais, 1 repetição a menos',
});
expect(lastTimeLine({ loadGrams: 65000, reps: 12 }, { loadGrams: 65000, reps: 10 }).diffs).toEqual([
  { field: 'reps', direction: 'up', text: '2 reps', spoken: '2 repetições a mais' },
]);
expect(lastTimeLine({ loadGrams: 65000, reps: 10 }, { loadGrams: 65000, reps: 10 })).toEqual({
  lastText: 'última vez 65 kg × 10', diffs: [], spoken: 'última vez 65 kg, 10 repetições',
});
expect(lastTimeLine({ loadGrams: 65000, reps: 10 }, null)).toEqual({
  lastText: 'última vez --', diffs: [], spoken: 'sem registro da última vez',
});
expect(lastTimeLine({ loadGrams: null, reps: 10 }, { loadGrams: 60000, reps: 8 }).diffs).toHaveLength(1);
expect(lastTimeLine({ loadGrams: 62500, reps: 8 }, { loadGrams: 60000, reps: 8 }).diffs[0]?.text).toBe('2,5 kg');
it('adds the up green token'); // colors.up === '#5FD4A8'
it('keeps the pre-filled load with today\'s difference, without a note'); // prefill.test.ts
it('compares the card with the equivalent set of the last time, and follows + and −'); // useLogSet
it('follows the number being typed on the pad');
it('shows "última vez 65 kg × 10", "2,5 kg" after an up triangle in colors.up and "1 rep" after a down triangle in colors.danger, read as one sentence');
// LogSetScreen: the triangles are Views (testIDs diff-up, diff-down), no "▲"/"▼" in the text
it('shows "última vez --" on the first time of an exercise, and only the last time when nothing changed');
it('no longer shows "última vez 65 kg, mais 2,5 de hoje"');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/workouts src/theme src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: show the last time and the difference to it on the set card"
```

### Task 15: Encerrar treino quando tudo está feito

Desenho geral, seção 5.5, item "**Encerrar quando tudo está feito.**"; tela de referência: `24-encerrar-treino`, os cinco quadros. Fica depois da tarefa 11, porque as duas mudam o botão de baixo do resumo, e das tarefas 12 e 13, porque o botão da tela de registrar série mora na fileira de navegação fixa no fim da página que a tarefa 12 criou.

**Files:**

- Create: `src/features/workout/useFinishWorkout.ts`
- Modify: `src/features/workout/WorkoutTopBar.tsx`, `WorkoutSummaryScreen.tsx`, `ExerciseNav.tsx`, `LogSetScreen.tsx`
- Test: `useFinishWorkout.test.tsx` (novo), `WorkoutTopBar.test.tsx`, `WorkoutSummaryScreen.test.tsx`, `LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `isWorkoutComplete(exercises)` de `src/domain/workouts/progress.ts`, a mesma regra que `finishWorkout` (`workoutLifecycle.ts`, `finishRow`) usa para decidir `'completed'`: pelo menos uma série feita, e todo exercício não pulado com todas as séries feitas. Não se escreve outra regra. `finishWorkout`, `FinishOutcome`; `useAttempt` de `src/errors/useAttempt.ts` (tarefa 2); `ConfirmDialog` com `message` opcional e a fileira fixa de `ExerciseNav` (tarefa 12).
- Produces:

```ts
// useFinishWorkout.ts — the one way to end a workout from a screen
export function useFinishWorkout(workout: Workout): { finish(): void };
// ExerciseNav gains
onFinish?: () => void; // given: the right slot is "Encerrar treino" instead of "Próximo ›"
```

Regras:

- `useFinishWorkout.finish` é o miolo de hoje de `WorkoutTopBar.end`, extraído sem mudar a ordem: a trava de toque duplo (`ending`), `attempt('encerrar treino', () => finishWorkout(db, id))`, `router.dismissAll()` ANTES de `notifyWorkoutsChanged()` (essa ordem corrigiu uma queda do Fabric na entrega 2). A novidade: com o resultado `'completed'` ou `'incomplete'`, depois do `dismissAll` vem ``router.push(`/workout/${id}`)``, que abre a tela do treino encerrado ("Treino concluído" ou "Treino não concluído", `WorkoutDetailScreen`) por cima de Hoje, e voltar dali leva a Hoje; toast `"Treino encerrado"`. Com `'discarded'`: fica em Hoje, toast `"Treino descartado"`, como hoje. `WorkoutTopBar` (pausar → "Encerrar") passa a usar o gancho e continua sem confirmação.
- **Resumo do treino:** com `isWorkoutComplete(workout.exercises)`, o botão de baixo é `"Encerrar treino"` (`variant="primary"`, ícone `stop`) no lugar de "Continuar: …". Com o modo de edição ligado, vale "Salvar alterações" (tarefa 11).
- **Registrar série:** nada muda de lugar (o cartão com "Concluir série" continua, para acrescentar séries, e o lápis da tarefa 12 também). Só quando tudo está feito, em qualquer exercício, o lugar da direita da fileira fixa de `ExerciseNav` no fim da página (onde fica "Próximo ›", vazio no último exercício) mostra `"Encerrar treino"`: mesma caixa dos botões de navegação, contorno e texto em `colors.accent`, ícone `stop`. Uma série a mais acrescentada (ou uma desfeita) que deixa o treino com série pendente traz "Próximo ›" de volta. Um treino encerrado aberto para correção não mostra o botão.
- Os dois botões abrem o `ConfirmDialog` com o título `"Encerrar o treino?"`, sem mensagem, `confirmLabel="Encerrar"` (sem `danger`: o botão principal amarelo) e `cancelLabel="Cancelar"`. "Cancelar" só fecha; "Encerrar" chama `finish()`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// isWorkoutComplete is already covered by progress.test.ts (skipped exercises, at least one done set): no new test there
it('shows "Continuar", "Encerrar treino" when everything is done, and "Salvar alterações" in edit mode'); // summary
it('swaps "Próximo ›" for "Encerrar treino" on any exercise once everything is done');
it('brings "Próximo ›" back after an extra set leaves the workout with a pending set');
it('does nothing on "Cancelar" and ends once on "Encerrar", even with two taps');
it('opens the ended workout over Today after ending, completed or incomplete, with "Treino encerrado"');
it('goes back to Today with "Treino descartado" when no set was done');
it('ends from pause without a dialog and lands on the ended workout'); // WorkoutTopBar
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: end the workout from the summary or the set screen once everything is done"
```

---

## Parte C: exercício medido por tempo

Modelo: a medida padrão é do exercício (`exercises.measure`). A série prevista segue o exercício: o rascunho da ficha leva a medida no nível do exercício (`RoutineExerciseDraft.measure`, lida sempre do cadastro atual) e, em cada série prevista, o tempo previsto (`planned_sets.seconds`); não há escolha de medida série a série na ficha. Cada série do treino guarda a sua medida e os seus segundos (`workout_sets.measure`, `seconds`, `planned_seconds`), e pode diferir do exercício.

### Task 16: Colunas da medida e do tempo

**Files:**

- Modify: `src/db/schema.ts`, `src/db/workoutsSchema.test.ts` (a linha inteira de `workout_sets` comparada com `toEqual`, perto da linha 131, ganha `measure: 'reps', seconds: null, plannedSeconds: null`)
- Create: `drizzle/<timestamp>_timed_sets/` (gerado), `drizzle/migrations.js` regenerado
- Test: `src/db/timedSetsSchema.test.ts`

**Interfaces:**

- Produces:
  - `exercises.measure`: `text('measure', { enum: ['reps', 'time'] }).notNull().default('reps')`.
  - `plannedSets.seconds`: `integer('seconds')`, nulo.
  - `workoutSets.measure`: igual a `exercises.measure`; `workoutSets.seconds` e `workoutSets.plannedSeconds` (`planned_seconds`): inteiros, nulos.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// same upgrade pattern; OLD_MIGRATIONS = the four folders before this one
it('makes every existing exercise, planned set and workout set a repetitions one'); // Review Focus 1
// old migrations; legacySeed from src/db/testing/legacySeed.ts (task 4: routine, planned sets and a
// finished workout with a done set, raw SQL only); rowCounts → migrate all → counts unchanged;
// exercises.measure all 'reps'; planned_sets.seconds null; workout_sets measure 'reps', reps and
// load kept, seconds and planned_seconds null; foreign_key_check []
it('stores a timed exercise and a timed set with its seconds'); // after the full migration
```

O banco antigo é semeado só por `legacySeed` (tarefa 4), nunca por `seedDatabase` ou `saveTestRoutine`: com `exercises.measure` e `plannedSets.seconds` no `schema.ts`, os INSERTs do Drizzle num banco antigo falham. Se `legacySeed` ainda usar alguma coluna nova, ele é que está errado. A contagem "uma migração por pasta" já está em `src/db/migrate.test.ts`: não se escreve outra.

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/timedSetsSchema.test.ts`. Expected: FAIL.

- [ ] **Step 3: Declarar e gerar** — `pnpm exec drizzle-kit generate --name timed_sets`. Conferir que o SQL tem só cinco `ALTER TABLE ... ADD`, as duas de medida com `DEFAULT 'reps' NOT NULL`, e nenhuma recriação de tabela.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db drizzle
git commit -m "feat: add measure and seconds columns for timed exercises"
```

### Task 17: Tipos e regras puras da medida

**Files:**

- Create: `src/domain/measure.ts`
- Modify: `src/domain/routines/types.ts`, `validate.ts`, `versioning.ts`, `src/domain/workouts/types.ts`, `prefill.ts`, `lastTimeLine.ts` (criado na tarefa 14)
- Modify (leituras que preenchem os tipos novos): `src/db/repositories/workouts.ts` (`readWorkout`), `workoutQueries.ts` (`findLastTime`); auxiliares de teste que montam `WorkoutSet`, `WorkoutExercise` ou `PastSet` à mão (`prefill.test.ts`, `selection.test.ts`, `progress.test.ts`, `WorkoutExerciseBlock.test.tsx`, `src/features/workout/exerciseOrder.test.ts`); `src/db/repositories/workoutQueries.test.ts` (o `toEqual` de `last.sameVariation?.sets` ganha `measure`, `seconds` e `plannedSeconds`)
- Modify (só para compilar, sem mudar comportamento): `src/features/workout/useLogSet.ts` — passa `planned.seconds: selectedSet?.plannedSeconds ?? null` a `prefillSet` e, a `lastTimeLine`, `measure: 'reps'` e `seconds: null` no valor atual do cartão; a tarefa 24 troca pela medida e pelos segundos da tela
- Test: `src/domain/measure.test.ts`, `prefill.test.ts`, `validate.test.ts`, `versioning.test.ts`, `src/domain/workouts/lastTimeLine.test.ts`

**Interfaces:**

- Consumes: `formatSeconds` de `src/domain/duration.ts`; as colunas da tarefa 16.
- Produces:

```ts
// src/domain/measure.ts
export type Measure = 'reps' | 'time';
export const MIN_SET_SECONDS = 1;
export const MAX_SET_SECONDS = 5999;
export const TIME_STEP_SECONDS = 5;
export function clampSetSeconds(seconds: number): number; // whole, within [1, 5999]
export function elapsedSeconds(startedAt: number, now: number): number; // whole seconds, never negative
export function formatSetTime(seconds: number): string; // "45 s", "1 min 10 s", "2 min" (formatSeconds)
export function formatTableTime(seconds: number): string; // "45 s" under a minute, "1:10" from a minute on
// the running stopwatch uses formatClock from src/domain/workouts/estimate.ts: "0:32"

// routines/types.ts
export type SetDraft = { kind: 'warmup' | 'work'; loadGrams: number | null; reps: number | null; seconds?: number | null };
export type RoutineExerciseDraft = { exerciseId: string; exerciseName: string; groupName: string; measure?: Measure; sets: SetDraft[] };

// workouts/types.ts
export type WorkoutSet = {
  id: string; kind: SetKind; measure: Measure; planned: boolean;
  plannedLoadGrams: number | null; plannedReps: number | null; plannedSeconds: number | null;
  loadGrams: number | null; reps: number | null; seconds: number | null; completedAt: number | null;
};
export type WorkoutExercise = { /* as today */ defaultMeasure: Measure /* the exercise's measure now */ };

// prefill.ts
export type PastSet = {
  kind: SetKind; measure: Measure; done: boolean;
  loadGrams: number | null; reps: number | null; seconds: number | null;
  plannedLoadGrams: number | null; plannedReps: number | null; plannedSeconds: number | null;
};
export type PrefillInput = { /* as today, and */ planned: { loadGrams: number | null; reps: number | null; seconds: number | null } };
export function prefillSeconds(input: PrefillInput): number | null;
export type LastValues = { measure: Measure; loadGrams: number | null; reps: number | null; seconds: number | null };
export function lastTimeValues(slots: Pick<Slot, 'kind' | 'ordinal'>[], last: LastTime | null): (LastValues | null)[];

// lastTimeLine.ts (task 14), extended to the measure
export type ValueDiff = { field: 'load' | 'reps' | 'seconds'; direction: 'up' | 'down'; text: string; spoken: string };
export function lastTimeLine(
  current: { measure: Measure; loadGrams: number | null; reps: number | null; seconds: number | null },
  last: LastValues | null,
): LastTimeLine;
```

Regras:

- `prefillSet` não muda de regra: a carga segue as regras de hoje e as repetições de uma série equivalente feita por tempo são nulas, então caem para a fonte seguinte.
- `prefillSeconds`: os segundos da série equivalente (mesmo tipo e mesmo número dentro do tipo) da última vez na mesma ficha e variação, se ela foi feita por tempo; senão, a da última vez em qualquer ficha; senão, o tempo previsto; senão, nulo. É o número com que o teclado abre em "digitar o tempo"; o cartão não vem com tempo preenchido.
- `validateRoutine`: um `seconds` presente fora de 1 a 5999 é `{ field: 'variations', message: '${exercício}, na variação ${rótulo}, tem um tempo previsto fora do limite.' }`.
- `summarizeChanges`: a previsão de uma série muda também quando muda `seconds`.
- `lastTimeLine` (tarefa 14, em `src/domain/workouts/lastTimeLine.ts`) passa a saber a medida. A última vez é escrita na medida em que foi feita: por repetições `"última vez 65 kg × 10"`; por tempo `"última vez 50 s"` com carga zero e `"última vez 10 kg × 50 s"` com carga (falado `"última vez 50 segundos"`, `"última vez 10 kg, 50 segundos"`). A carga é comparada sempre; as repetições só quando as duas séries são por repetições; os segundos só quando as duas são por tempo (`"5 s"`, falado `"5 segundos a mais"`, `"1 segundo"`). Medidas diferentes: a última vez aparece na medida dela, sem seta para aquele valor.

- [ ] **Step 1: Escrever os testes que falham**

```ts
expect(formatSetTime(45)).toBe('45 s');
expect(formatSetTime(70)).toBe('1 min 10 s');
expect(formatTableTime(50)).toBe('50 s');
expect(formatTableTime(70)).toBe('1:10');
expect(clampSetSeconds(0)).toBe(1);
expect(clampSetSeconds(7200)).toBe(5999);
expect(elapsedSeconds(1_000, 33_999)).toBe(32);
expect(elapsedSeconds(5_000, 1_000)).toBe(0);
it('fills seconds from the last time the same set was timed, then anywhere, then the plan');
it('gives no seconds when the equivalent set last time was by repetitions and nothing is planned');
it('fills the load of a timed set by the usual rules');
it('marks the measure of each last-time value'); // lastTimeValues
it('refuses a planned time out of the limits');
it('says the prediction changed when only the planned seconds changed');
expect(lastTimeLine({ measure: 'time', loadGrams: 0, reps: null, seconds: 50 }, { measure: 'time', loadGrams: 0, reps: null, seconds: 45 }))
  .toMatchObject({ lastText: 'última vez 45 s', diffs: [{ field: 'seconds', direction: 'up', text: '5 s', spoken: '5 segundos a mais' }] });
it('writes the last time in its own measure and draws no arrow for a value measured differently'); // load still compared
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain`. Expected: FAIL.

- [ ] **Step 3: Implementar**, e em `readWorkout` e `findLastTime` mapear `measure`, `seconds`, `plannedSeconds` e (`readWorkout`) `defaultMeasure` de `exercises.measure`.

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add measure types and the timed set rules"
```

### Task 18: Repositório: exercício e ficha com medida

**Files:**

- Modify: `src/db/repositories/exercises.ts`, `routines.ts`
- Test: `exercises.test.ts`, `routines.test.ts`

**Interfaces:**

- Consumes: `Measure` (tarefa 17); colunas da tarefa 16.
- Produces:
  - `SaveExerciseInput.measure?: Measure` (ausente: `'reps'` num exercício novo; mantém a atual numa edição).
  - `ExerciseListItem.measure: Measure` (e portanto `ExerciseDetail.measure`).
  - `getRoutineDraft(...).draft`: cada exercício com `measure` (do cadastro atual) e cada série com `seconds` (de `planned_sets.seconds`).

Regras:

- `readDraft` junta `exercises.measure`; `insertChildren` grava `set.seconds ?? null`.
- `normalizeDraft`: num exercício por tempo, as séries ficam com `reps: null`; num por repetições, com `seconds: null`. O valor do outro campo fica no banco só enquanto a ficha não for salva de novo (assim, trocar a medida no cadastro e voltar antes de salvar a ficha não perde as repetições previstas).
- `contentKey` inclui `seconds` de cada série. A medida não entra na chave: ela é do exercício, não da ficha, e trocar a medida no cadastro não cria versão de ficha.
- Mudar a medida de um exercício já usado é permitido (vale dali em diante: cada série do treino guarda a sua).

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('creates an exercise by repetitions unless told otherwise, and saves a timed one');
it('changes the measure of a used exercise without touching its done sets');
it('keeps the measure when an edit does not say it');
it('reads the measure of each routine exercise from the exercise, as it is now');
it('saves and reads planned seconds, clearing the planned reps of a timed exercise');
it('creates a version when only the planned seconds change');
it('opens an old version snapshot without measure or seconds as repetitions'); // Review Focus 1
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/exercises.test.ts src/db/repositories/routines.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: store the measure of exercises and planned seconds in routines"
```

### Task 19: Repositório: séries do treino com medida

**Files:**

- Modify: `src/db/repositories/workouts.ts`
- Test: `workouts.start.test.ts`, `workouts.sets.test.ts`

**Interfaces:**

- Consumes: `Measure`, `MIN_SET_SECONDS`, `MAX_SET_SECONDS` (tarefa 17); `exercises.measure` (tarefa 16).
- Produces:

```ts
export type SetValues =
  | { kind: SetKind; measure?: 'reps'; loadGrams: number; reps: number }
  | { kind: SetKind; measure: 'time'; loadGrams: number; seconds: number };
// completeSet, addCompletedSet and correctSet take the union; the existing calls without `measure` stay valid
```

Regras:

- `insertWorkoutCopy` (iniciar e lançar treino): a medida de cada série é a do exercício no cadastro naquele momento (lida pelo `exerciseId`, que já reflete uma troca feita na "Conferir o treino"). Série por tempo: `plannedSeconds = set.seconds ?? null`, `plannedReps = null`; por repetições: `plannedReps = set.reps`, `plannedSeconds = null`.
- `completeSet`, `addCompletedSet`, `correctSet` gravam `measure` e o número da medida, e anulam o outro (`reps` ou `seconds`). Segundos fora de 1 a 5999 ou carga inválida numa série por tempo: `ValidationError('values', 'Carga ou tempo inválidos.')`. `correctSet` pode trocar a medida de uma série feita.
- `uncompleteSet` anula também `seconds`; a série volta a pendente com a medida que tinha.
- `replaceWorkoutExercise`: as séries passam à medida do exercício novo e perdem também `plannedSeconds`. `addWorkoutExercises`: as duas séries novas nascem com a medida do exercício. A mudança vai nos auxiliares internos que a tarefa 9 extraiu, então as trocas e adições de `applyWorkoutEdits` seguem a mesma regra (um teste para cada).

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('copies the measure of each exercise and the planned seconds into a started workout');
it('takes the measure of the exercise swapped in on the review screen');
it('completes a timed set with its seconds and no repetitions');
it('completes one set by time in an exercise by repetitions, leaving the others as they were');
it('adds an extra timed set and corrects a set from time to repetitions');
it('refuses seconds out of the limits: "Carga ou tempo inválidos."');
it('clears the seconds when a timed set is undone, keeping its measure');
it('gives swapped and added exercises the measure of their exercise, also through applyWorkoutEdits');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/db/repositories/workouts`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test src/db && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: record workout sets by time or by repetitions"
```

### Task 20: Cadastro do exercício: "Como se mede"

Tela de referência: `21-exercicio-por-tempo`, quadro 1.

**Files:**

- Modify: `src/features/exercises/ExerciseForm.tsx`
- Test: `src/features/exercises/ExerciseFormScreen.test.tsx`

**Interfaces:**

- Consumes: `SaveExerciseInput.measure`, `ExerciseDetail.measure` (tarefa 18); `Segmented` de `src/ui/Segmented.tsx`.

Regras:

- Entre "Nome" e "Grupo muscular": o rótulo `"Como se mede"` (caption, `colors.textMuted`, como o rótulo dos campos) e um `Segmented` com `"Repetições"` (`'reps'`) e `"Tempo"` (`'time'`). Novo exercício começa em "Repetições"; edição começa na medida gravada.
- Mudar a medida conta como mudança não salva ("Sair sem salvar?" e voltar) e vai em `saveExercise`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('creates an exercise measured by time');
it('starts a new exercise on "Repetições" and an edit on the stored measure');
it('asks before leaving after only the measure changed');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/exercises`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: choose how an exercise is measured"
```

### Task 21: Séries previstas por tempo

Tela de referência: `21-exercicio-por-tempo`, quadro 2.

**Files:**

- Modify: `src/features/routines/routineDraftOps.ts`, `useRoutineEditor.ts`, `PlannedSetsScreen.tsx`, `PlannedSetRow.tsx`
- Test: `PlannedSetsScreen.test.tsx`, `useRoutineEditor.test.tsx`

**Interfaces:**

- Consumes: `ExerciseDetail.measure` (tarefa 18); `RoutineExerciseDraft.measure`, `SetDraft.seconds` (tarefa 17).
- Produces:

```ts
// routineDraftOps.ts
export function newRoutineExercise(exercise: { id: string; name: string; groupName: string; measure: Measure }): RoutineExerciseDraft;
export type SetPatch = { loadGrams?: number | null; reps?: number | null; seconds?: number | null };
// PlannedSetRow gains
measure: Measure;
// PlannedSetsColumns gains
measure: Measure;
```

Regras:

- `useRoutineEditor.addExercises` e `replaceExercise` passam `exercise.measure` a `newRoutineExercise`. `draftKey` inclui `seconds`.
- Num exercício por tempo, a frase vira `"Carga e tempo previstos são opcionais: servem de ponto de partida no primeiro treino."`, a coluna "Repetições" vira `"Tempo"`, e o segundo campo de cada série é o tempo em segundos: só dígitos, até 4, sufixo `"s"`, `accessibilityLabel` `` `Tempo do ${label}` ``, vazio é nulo. A carga continua (zero é só o peso do corpo).
- Por repetições, a tela é a de hoje.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('plans seconds instead of repetitions for a timed exercise, with its own hint and column');
it('keeps the load of a timed set, zero meaning body weight');
it('adds an exercise to the routine with the measure of its registration');
it('saves the planned seconds with the routine');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/routines`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: plan seconds for timed exercises in the routine"
```

### Task 22: A tabela sob os halteres com cabeçalho por série

Telas de referência: `21-exercicio-por-tempo`, quadros 3, 9 e 10.

O que a entrega 2 deixou: a tabela simples tem um cabeçalho igual em toda série ("carga | reps"), e a de comparação tem os nomes das linhas fixos à esquerda ("carga", "reps"). Esta tarefa faz o cabeçalho ser de cada série. Como o resumo, o treino encerrado e a visão de dia do calendário usam `WorkoutExerciseBlock`, as três mudam juntas.

**Files:**

- Modify: `src/features/workout/PlateBar.tsx`, `WorkoutExerciseBlock.tsx`, `useLogSet.ts` (só montar `measure` nos itens, com a medida gravada; a medida escolhida na tela vem na tarefa 24)
- Test: `PlateBar.test.tsx`, `WorkoutExerciseBlock.test.tsx`

**Interfaces:**

- Consumes: `Measure`, `formatTableTime` (tarefa 17); `WorkoutSet.measure/seconds`, `LastValues` (tarefa 17).
- Produces:

```ts
export type PlateValues = { loadGrams: number | null; reps: number | null; seconds: number | null };
export type PlateBarItem = { /* as today, and */ measure: Measure; last?: LastValues | 'none' };
```

Regras:

- Tabela simples: cada série tem o seu cabeçalho, `"carga" | "reps"` ou `"carga" | "tempo"`; os dois convivem no mesmo exercício. O valor de tempo é `formatTableTime` ("50 s").
- Tabela de comparação: a coluna da última vez mostra o tempo da série equivalente se ela também foi por tempo e a série de hoje é por tempo; com as medidas diferentes, um traço. O nome fixo da segunda linha é `"tempo"` quando todas as séries da fileira são por tempo, e `"reps"` nos demais casos; um valor de tempo sempre leva a unidade.
- `accessibilityLabelOf` não muda.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('heads each set with its own measure: "carga reps" and "carga tempo" in the same row');
it('writes the seconds of a done timed set as "50 s" and "1:10"');
it('shows a dash last time when the measures differ, and the seconds when both were timed');
it('names the second row "tempo" only when every set is timed');
it('shows the timed exercise in the summary block with "carga tempo"'); // WorkoutExerciseBlock
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/PlateBar.test.tsx src/features/workout/WorkoutExerciseBlock.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: head each set of the table with its own measure"
```

### Task 23: Peças da série por tempo

Tela de referência: `21-exercicio-por-tempo`, quadros 3 a 8.

**Files:**

- Modify: `src/features/workout/ValueStepper.tsx`, `numberPadInput.ts`, `src/ui/Icon.tsx`
- Create: `src/features/workout/TimedSetSteps.tsx`
- Test: `ValueStepper.test.tsx`, `numberPadInput.test.ts`, `NumberPad.test.tsx`, `src/ui/Icon.test.tsx`, `TimedSetSteps.test.tsx` (novo)

**Interfaces:**

- Consumes: `MIN_SET_SECONDS`, `MAX_SET_SECONDS`, `TIME_STEP_SECONDS`, `formatSetTime` (tarefa 17); `formatClock` de `estimate.ts`; o `ValueStepper` alinhado da tarefa 13 e a `OptionSheet` genérica com ícones da tarefa 12.
- Produces:

```ts
// numberPadInput.ts
export type PadMode = 'load' | 'reps' | 'seconds'; // seconds: digits only, up to 4, value 1..5999
// ValueStepper gains mode 'seconds' and an optional unit selector
type Props = { /* as today */ mode: PadMode; onPressUnit?: () => void };
// Icon: new name
'chevron-down': ChevronDown
// TimedSetSteps.tsx
export function StopwatchStart(props: { color: string; onStart: () => void; onType: () => void; onPressUnit: () => void }): JSX.Element;
export function StopwatchRunning(props: { color: string; elapsedSeconds: number; onStop: () => void }): JSX.Element;
```

Regras:

- `ValueStepper` em `'seconds'`, com o mesmo desenho alinhado da tarefa 13 (botões de 56 nas bordas, número até o eixo, unidade na coluna fixa logo depois), para a linha do tempo e a da carga ficarem no mesmo eixo: passo 5, de 1 a 5999, número em segundos inteiros ("32"), unidade `"s"`, cor `colors.text`; rótulos `"Diminuir tempo"`, `"Aumentar tempo"` e `` `Tempo, ${formatSetTime(value)}, toque para digitar` `` (sem valor: `"Tempo, sem valor, toque para digitar"`).
- Com `onPressUnit`, a unidade ("reps" ou "s") vira um botão com o ícone `chevron-down` ao lado, `accessibilityLabel` `"Medida desta série: repetições"` ou `"Medida desta série: tempo"`; sem ele, é texto como hoje.
- O teclado em `'seconds'` não tem a tecla de vírgula (o `NumberPad` já só a mostra em `'load'`).
- `StopwatchStart` (quadro 3): `"0:00"` grande, com a unidade `"s"` e o `chevron-down` ao lado (botão `"Medida desta série: tempo"`); embaixo o botão contornado `"Iniciar cronômetro"` (ícone `play`, na cor do tipo) e o atalho sublinhado `"digitar o tempo"`. Sem carga, sem "Concluir série", sem frases de dica.
- `StopwatchRunning` (quadro 4): o tempo correndo por `formatClock` ("0:32"), grande, na cor do tipo, `accessibilityLabel` `` `Cronômetro, ${formatSetTime(elapsedSeconds)}` ``, e o botão cheio `"Parar"` (ícone `stop`). Mais nada.
- Folha "Como medir esta série" (quadro 8): é a `OptionSheet` com ícones da tarefa 12, agora com `value` (a medida atual marcada).

- [ ] **Step 1: Escrever os testes que falham**

```ts
expect(pressKey('599', '9', 'seconds', false)).toBe('5999');
expect(pressKey('5999', '1', 'seconds', false)).toBe('5999');
expect(pressKey('45', ',', 'seconds', false)).toBe('45');
expect(parsePadValue('6000', 'seconds')).toBeNull();
expect(parsePadValue('0', 'seconds')).toBeNull();
expect(parsePadValue('45', 'seconds')).toBe(45);
it('steps the time by 5 seconds within 1 and 5999');
it('opens the measure from the unit when it is a selector'); // "Medida desta série: repetições"
it('shows no comma key for seconds'); // NumberPad
it('starts with "0:00", "Iniciar cronômetro" and "digitar o tempo", and nothing else');
it('shows the running time and "Parar" only');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout src/ui`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: add the stopwatch, seconds stepper and measure selector pieces"
```

### Task 24: Estado da série: medida, tempo e cronômetro

**Files:**

- Modify: `src/features/workout/useLogSet.ts`
- Test: `src/features/workout/useLogSet.test.tsx`

**Interfaces:**

- Consumes: `prefillSeconds`, `lastTimeValues` com medida, `elapsedSeconds`, `clampSetSeconds`, `MAX_SET_SECONDS` (tarefa 17); `SetValues` em união (tarefa 19); `PlateBarItem.measure` (tarefa 22).
- Produces — `LogSet` ganha:

```ts
measure: Measure; // of the selected set: as chosen on screen, else as stored, else the exercise's defaultMeasure
seconds: number | null; // marked time; null until the stopwatch stops or a time is typed (a done set: as stored)
prefillSeconds: number | null; // what "digitar o tempo" opens with
stopwatch: { running: boolean; elapsedSeconds: number };
setMeasure(measure: Measure): void;
setSeconds(seconds: number): void;
startStopwatch(): void;
stopStopwatch(): void; // marks clampSetSeconds(elapsed) as the time
// PadOverride gains
seconds?: number;
```

Regras:

- A medida escolhida e o tempo marcado são edições da seleção (`Edits` ganha `measure?` e `seconds?`): somem quando a seleção muda de verdade, como hoje. Trocar para repetições descarta o tempo marcado e devolve o número de repetições que já vinha; trocar para tempo volta ao começo (sem tempo marcado).
- O cronômetro é estado da tela (`View` ganha `stopwatchStartedAt: number | null`): guarda só a hora em que começou, e `elapsedSeconds` é `elapsedSeconds(startedAt, Date.now())` a cada redesenho, com um redesenho a cada 250 ms enquanto roda. Ele zera, sem gravar nada, quando a seleção muda, quando a tela perde o foco (limpeza do `useFocusEffect` que já existe), quando o exercício muda (`scope`) e quando o treino fica pausado.
- `canSave`: por repetições, como hoje; por tempo, carga não nula e segundos entre 1 e 5999. Em correção, conta também mudança de medida ou de segundos.
- `confirm(override)` grava a série com a medida e o número que a tela mostra (o do teclado, se aberto), pelas mesmas três funções de hoje; nada é gravado com o cronômetro rodando.
- Os itens da fileira levam `measure`: a série da vez com a medida escolhida na tela (quadro 9: o cabeçalho dela muda na hora), as outras com a gravada, a série a mais com a do exercício.
- `lastTime` e `lastTimeWith` (tarefa 14) passam a medida e os segundos do cartão a `lastTimeLine`, no lugar do `measure: 'reps'` e `seconds: null` fixos que a tarefa 17 deixou; enquanto não há tempo marcado, a série por tempo compara só a carga.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('opens a set of a timed exercise without a time and with the load prefilled');
it('switches only the selected set to time and back to repetitions with its number'); // quadro 9
it('drops the marked time when switching back to repetitions');
it('counts the stopwatch by the clock, not by redraws'); // Review Focus 3: jest.setSystemTime +50 s, one redraw → 50
it('marks the stopped time, clamped to at least 1 second');
it('drops the stopwatch on another set, on blur and when the workout is paused, writing nothing');
it('saves a timed set with the seconds on the pad'); // Review Focus 4: confirm({ seconds: 45 })
it('records one set for two quick taps on "Concluir série" by time'); // Review Focus 4
it('opens a done timed set with its stored time and load, ready to correct');
it('offers the seconds of the last time, else the planned ones, to type');
it('heads the selected set with the measure chosen on screen');
it('compares the marked time with the last timed set: an up diff of "5 s"'); // lastTime.diffs
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/useLogSet.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: keep the measure, the time and the stopwatch of the set on screen"
```

### Task 25: Registrar série por tempo: o cartão em duas etapas

Tela de referência: `21-exercicio-por-tempo`, quadros 3 a 9.

**Files:**

- Modify: `src/features/workout/SetCard.tsx`, `LogSetScreen.tsx`
- Test: `LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `LogSet` da tarefa 24; `StopwatchStart`, `StopwatchRunning`, `ValueStepper` em `'seconds'` com `onPressUnit` e `PadMode` `'seconds'` (tarefa 23); `OptionSheet` genérica (tarefa 12).
- Produces: `SetCard` ganha a prop `onPressMeasure: () => void`; `Editing.field` aceita `'seconds'`.

Regras (o cartão por tempo; o de repetições é o de hoje, com a unidade "reps" virando seletor):

- **Começo** (tempo não marcado, cronômetro parado, teclado fechado): `StopwatchStart`. "Iniciar cronômetro" → `startStopwatch`; "digitar o tempo" abre o teclado em `'seconds'` com `prefillSeconds` (vazio se nulo) e `fresh: true`, para o primeiro dígito substituir.
- **Rodando:** `StopwatchRunning`; "Parar" → `stopStopwatch`. O seletor de tipo continua no cabeçalho do cartão; trocar de tipo é trocar de seleção e descarta a contagem.
- **Digitando** do começo: só o campo do tempo (com os botões de ±5, agindo sobre o número digitado), unidade `"s"` sem seletor, e o teclado; o cabeçalho da tela é o de hoje com o teclado aberto (`"Prancha, 2ª série de trabalho"`). "OK" → `setSeconds`.
- **Tempo marcado** (ou correção de uma série por tempo): carga e tempo, cada um com os seus botões e o toque no número, e "Concluir série" (ou "Salvar correção"). Tocar no tempo abre o teclado em `'seconds'`, e a carga continua à vista.
- O seletor da unidade (no "0:00" do começo e no tempo marcado; no "reps" do cartão de repetições) abre a `OptionSheet` `"Como medir esta série"` com `"Repetições"` (ícone `repeat`) e `"Tempo (segundos)"` (ícone `clock`), marcando a atual, e "Cancelar". Escolher chama `setMeasure`. Não aparece com o cronômetro rodando nem com o teclado aberto no tempo.
- "Concluir série" com o teclado aberto grava o que está digitado (`PadOverride.seconds`), como já acontece com carga e repetições.
- Com o tempo marcado (etapa 4, e na correção), a linha da última vez da tarefa 14 fica no mesmo lugar do cartão de repetições, sempre presente: `"última vez 50 s"` (ou `"última vez --"`) e o texto `"5 s"` depois do triângulo para cima (a `View` com `testID` `diff-up` de `LastTimeRow`, tarefa 14). No começo, com o cronômetro rodando e digitando o tempo do começo, o cartão é o dos quadros 3 a 5 da tela 21, sem linha e sem linhas de valores; nenhuma outra frase de dica.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('opens a timed set on the stopwatch only: no load, no "Concluir série"'); // quadro 3
it('runs the stopwatch, stops it and shows time, load and "Concluir série"'); // quadros 4 e 6
it('types the time from "digitar o tempo", starting from the last time, and confirms with OK'); // quadro 5
it('hides the measure selector while the stopwatch runs and while the time is typed');
it('switches one set to time from the unit selector and back'); // quadros 7, 8 e 9
it('records the timed set once for a double tap on "Concluir série"'); // Review Focus 4
it('saves the typed seconds when "Concluir série" is pressed with the pad open');
it('drops the running stopwatch when leaving for the summary or another exercise'); // Review Focus 3
it('corrects a done timed set from its time and load');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/LogSetScreen.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat: record timed sets with a stopwatch or a typed time"
```

### Task 26: Tela acesa enquanto o cronômetro roda (depende da escolha do usuário)

**Depende de o usuário escolher a biblioteca, vendo a tabela de idade, uso e risco** (preferência registrada: decidir vendo a comparação, partindo da mais consolidada). A candidata é `expo-keep-awake`, pacote do próprio Expo SDK, que precisa ser instalado. **Se o usuário não tiver escolhido quando esta tarefa chegar, pule-a e registre "tela acesa com o cronômetro" como pendência no README e no fim deste plano.** Nada das outras tarefas depende desta.

**Files:**

- Modify: `package.json` (`pnpm expo install expo-keep-awake`), `jest.setup.ts` (simular o módulo), `src/features/workout/LogSetScreen.tsx`
- Create: `src/features/workout/useKeepAwakeWhile.ts`
- Test: `useKeepAwakeWhile.test.tsx`

**Interfaces:**

- Consumes: `LogSet.stopwatch.running` (tarefa 24).
- Produces: `export function useKeepAwakeWhile(active: boolean): void` — com `activateKeepAwakeAsync('stopwatch')` ao ligar e `deactivateKeepAwake('stopwatch')` ao desligar e ao desmontar; uma falha passa por `reportError` com a tela `'Registrar série'` e a ação `'manter a tela acesa'`.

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

### Task 27: A fileira de halteres começa na borda esquerda

Achado na conferência da 0.3.0 no emulador: com mais séries do que cabem, a fileira hoje fica centralizada entre duas margens iguais, e no começo sobra uma margem vazia à esquerda (cerca de 150 px na tela do treino concluído com 7 séries). As telas aprovadas (`19-esconder-comparacao`, `25-editar-na-tela-do-exercicio`) desenham a fileira começando na borda esquerda, cortada só na ponta direita, com a marca "N ›".

**Files:**

- Modify: `src/features/workout/plateBarLayout.ts`, `PlateBar.tsx`
- Test: `plateBarLayout.test.ts`, `PlateBar.test.tsx`

**Interfaces:**

- Consumes: as tabelas por série da tarefa 22 (nada muda nelas).
- Produces:

```ts
export const MIN_GUTTER = 28; // stays: the width of the strip where an edge mark sits
export type BarLayout = {
  gutter: number; // MIN_GUTTER when the row scrolls, 0 when every set fits
  maxOffset: number; // count * itemWidth - viewportWidth, never below 0: the last set flush with the right edge
};
export function barLayout(measures: Measures): BarLayout;
export function restingOffsets(measures: Measures): number[];
export function hiddenCounts(input: Measures & { offsetX: number }): { left: number; right: number };
export function offsetToCenter(input: Measures & { index: number }): number;
```

Regras:

- O conteúdo da fileira não tem mais margem dos lados: no deslocamento 0 a primeira série encosta na borda esquerda, sem nada escondido à esquerda e sem marca "‹ N".
- Pontos de parada (`restingOffsets`): `0`; depois, para cada índice de série `s` a partir de 1, `s * itemWidth - gutter` (a série `s` começa logo depois da faixa da esquerda, onde aparece a borda da anterior com a marca "‹ N"), enquanto for menor que `maxOffset`; por fim `maxOffset`, que mostra a última série inteira encostada na borda direita.
- `hiddenCounts`: a borda útil da esquerda é `0` no deslocamento 0 e `offsetX + gutter` nos outros; a da direita é `offsetX + viewportWidth` no último ponto e `offsetX + viewportWidth - gutter` nos outros. Uma série cortada por uma borda útil conta como escondida (a mesma tolerância de meio ponto de hoje).
- `offsetToCenter`: entre os pontos de parada em que a série `index` fica inteira dentro das bordas úteis, o que deixa o centro dela mais perto do centro da fileira.
- `PlateBar`: tira o `paddingHorizontal` do conteúdo, usa `restingOffsets` em `snapToOffsets`, e só desenha a faixa da esquerda (com o véu e "‹ N") quando `hidden.left > 0`, e a da direita quando `hidden.right > 0`, cada uma com a largura `gutter`. Sem séries a mais que a largura, nada muda.

- [ ] **Step 1: Escrever os testes que falham** (substituem os de hoje, que esperam as duas margens iguais)

```ts
const bar = { viewportWidth: 370, itemWidth: 78, count: 7 }; // 546 wide in all
expect(barLayout({ viewportWidth: 300, itemWidth: 60, count: 5 })).toEqual({ gutter: 0, maxOffset: 0 });
expect(barLayout(bar)).toEqual({ gutter: 28, maxOffset: 176 });
expect(restingOffsets(bar)).toEqual([0, 50, 128, 176]);
expect(restingOffsets({ viewportWidth: 300, itemWidth: 60, count: 4 })).toEqual([0]);
expect(hiddenCounts({ ...bar, offsetX: 0 })).toEqual({ left: 0, right: 3 });
expect(hiddenCounts({ ...bar, offsetX: 50 })).toEqual({ left: 1, right: 2 });
expect(hiddenCounts({ ...bar, offsetX: 128 })).toEqual({ left: 2, right: 1 });
expect(hiddenCounts({ ...bar, offsetX: 176 })).toEqual({ left: 3, right: 0 });
expect(offsetToCenter({ ...bar, index: 0 })).toBe(0);
expect(offsetToCenter({ ...bar, index: 3 })).toBe(50);
expect(offsetToCenter({ ...bar, index: 4 })).toBe(176); // whole at 50, 128 and 176; centre 351 is closest to 361
expect(offsetToCenter({ ...bar, index: 6 })).toBe(176);
it('keeps every resting offset increasing and within 0 and maxOffset, for any width'); // widths 250..500, items 64 and 78, 12 sets
it('starts the row at the left edge with only the right mark'); // PlateBar: no edge-left testID at offset 0, edge-right "3 ›"
it('shows the left mark once the row is scrolled'); // after a scroll event to 50: "‹ 1"
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/workout/plateBarLayout.test.ts src/features/workout/PlateBar.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "fix: start the row of sets at the left edge"
```

### Task 28: Versão 0.4.0 no celular (feita pelo orquestrador)

**Files:**

- Modify: `app.json` (`version` `0.4.0`, `android.versionCode` `4`), `package.json` (`version` `0.4.0`), `README.md`

- [ ] **Step 1: Subir a versão e rodar todas as verificações** — `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`. Expected: PASS.

- [ ] **Step 2: Provar a atualização no emulador** — instalar a `v0.3.0` num emulador limpo; criar uma ficha "Ficha A" com duas variações e uma "Ficha B", fazer dois treinos em dias diferentes (um concluído, um não concluído) e registrar uma falta; instalar esta versão com `adb install -r`. Expected: os dados continuam; as abas, os cards e os títulos dizem A1, A2, B1; os treinos antigos têm o mesmo título; todas as séries antigas mostram "carga | reps"; o histórico da ficha abre as versões antigas.

- [ ] **Step 3: Percorrer à mão no emulador** — os três toasts (salvar uma ficha; "Nada mudou" e uma troca recusada como aviso azul; um erro forçado) fecham arrastando para os dois lados e voltam ao lugar com um arraste curto, e o de erro não tem "X"; nenhum toast de sucesso aparece durante o treino; na tela de registrar série, o lápis abre "Trocar exercício" e "Pular exercício", pular pergunta antes ("Cancelar" não pula, "Pular" pula), "Anterior / Próximo" ficam no fim da página e somem com o teclado aberto, e uma carga de três algarismos ("137,5 kg") fica alinhada com as repetições numa tela de 360 dp; a linha "última vez 65 kg × 10" mostra as setas que mudam a cada toque em − e + ("▲ 2,5 kg" verde, "▼ 1 rep" vermelho), e num exercício feito pela primeira vez diz "última vez --" sem o cartão mudar de altura; um exercício de 7 séries começa a fileira na borda esquerda, com só a marca "N ›" à direita, no resumo, no treino encerrado e na tela de registrar série, e a marca "‹ N" só aparece depois de rolar; dar o nome "Foco peito" a A1 (a linha nova no histórico; "Ficha A, Foco peito" na tela Hoje e no resumo; o nome vazio e o repetido dão erro no campo); arrastar exercícios na "Conferir o treino" e iniciar; no resumo, ligar o lápis, arrastar um exercício feito e o em andamento, trocar um, tirar outro, adicionar um, descartar pelo lápis (nada muda), repetir e tocar em "Salvar alterações", e conferir "Continuar" e "Anterior / Próximo"; terminar todas as séries e encerrar pelo "Encerrar treino" do resumo (confirmação, tela do treino concluído, voltar leva a Hoje) e, noutro treino, pelo "Encerrar treino" que toma o lugar de "Próximo ›" na tela de registrar série; encerrar pela pausa também abre o treino encerrado; cadastrar "Prancha" por tempo, pô-la numa ficha com 45 s previstos, fazer uma série com o cronômetro (bloquear a tela no meio e voltar), outra digitando o tempo, e uma série por tempo num exercício de repetições; sair da tela com o cronômetro rodando não grava nada; conferir a tabela no resumo, no treino encerrado e na visão de dia.

- [ ] **Step 4: Compilar e instalar** — `bash scripts/build-apk.sh` (arm64, mesma assinatura das versões anteriores) e, com o usuário presente, `bash scripts/install-apk.sh <ip:porta>`. Nunca desinstalar.

- [ ] **Step 5: Documentar e publicar** — README com a entrega 3b em `v0.4.0` (e, se a tarefa 26 foi pulada, a tela acesa como pendência). Juntar na `main`, etiquetar `v0.4.0` e enviar (o usuário autorizou ao fim de cada entrega).

---

## Perguntas em aberto para o usuário

Cada linha: o que este plano decidiu, e o que mudaria se a resposta fosse outra.

- **Ficha de uma variação só:** o campo "Nome desta variação" aparece, o nome vai para a aba, o histórico e o retrato, mas o título do treino continua só o nome da ficha ("Ficha C"), como hoje. Se o nome dever aparecer no título, `workoutTitle` passa a usar o nome também com uma variação.
- **Variação duplicada:** nasce sem nome (rótulo automático), para não repetir o nome da original. Se ela dever copiar o nome com um sufixo, muda só `duplicateVariationAt`.
- **Título curto com nome** (topo do treino pausado, correção de série, treino encerrado): fica igual ao título longo, "Ficha A, Foco peito", cortado com reticências se faltar espaço. Se preferir só "Foco peito", muda só `workoutShortTitle`.
- **Nome repetido:** a comparação ignora maiúsculas e acentos ("Foco peito" e "foco peito" são o mesmo nome). Se só nomes idênticos devessem conflitar, muda uma linha de `validateRoutine`.
- **Texto do erro de nome comprido:** "Use até 20 caracteres." (o campo já não deixa passar de 20; o erro só aparece se algo escapar). Troca de texto apenas.
- **Abas da "Conferir o treino" com nomes longos:** a linha rola para os lados e duas abas curtas continuam dividindo a largura. Se preferir que o nome quebre em duas linhas dentro de meia largura, muda só o estilo das abas.
- **Medida da série prevista:** guardada no nível do exercício da ficha e sempre igual à do cadastro atual (não há coluna de medida por série prevista). Mudar o cadastro de uma prancha muda na hora a previsão das fichas, sem versão nova de ficha. Se a ficha devesse guardar a medida de quando foi salva, entra uma coluna em `planned_sets` e uma versão nova a cada mudança de cadastro.
- **Série a mais** (o halter tracejado) e exercício acrescentado no treino: nascem com a medida do cadastro do exercício, não com a da série anterior. Se devessem copiar a anterior, muda só `useLogSet` e `addWorkoutExercises`.
- **Tempo na tabelinha:** abaixo de um minuto "50 s"; a partir de um minuto "1:10", porque "1 min 10 s" não cabe na coluna de uma série. No cartão e na ficha o tempo é escrito por extenso. Se preferir sempre por extenso, a coluna precisa ficar mais larga.
- **Tabela de comparação com séries das duas medidas:** o nome fixo da segunda linha é "tempo" só quando todas as séries são por tempo; senão "reps", e o tempo leva a unidade ("50 s"). Se preferir outro rótulo misto, muda só `PlateBar`.
- **Comparação entre medidas diferentes:** série de hoje por repetições contra série equivalente feita por tempo mostra um traço (o desenho só falava do caso inverso). Se devesse mostrar o tempo mesmo assim, muda só `PlateBar`.
- **Parar o cronômetro antes de 1 segundo** marca 1 s; passar de 99 min 59 s marca 99 min 59 s. Se o tempo zero devesse impedir "Concluir série", muda `stopStopwatch`.
- **Número do tempo no cartão:** em segundos inteiros ("70 s"), como se digita, não "1 min 10 s". Se preferir por extenso, muda só `ValueStepper`.
- **Corrigir uma série por tempo trocando para repetições:** o número de repetições vem do pré-preenchimento normal daquela série. Se devesse vir vazio, muda `useLogSet`.
- **Medida escolhida numa série ainda não concluída:** vale só enquanto aquela série está selecionada; ir a outra série e voltar desfaz a escolha (mesma regra do que é ajustado na série). Se devesse ficar guardada até concluir, a série pendente passaria a gravar a medida na hora da troca.
- **Duração estimada:** uma série por tempo conta como uma série qualquer (tempo por série das configurações), sem usar os segundos previstos. Se a estimativa devesse usar o tempo previsto, muda `estimateSeconds` e quem a chama.
- **Resumo em modo de edição:** exercício pulado aparece como linha curta com "pulado" no lugar do resumo das séries (e pode ser trocado ou tirado se não tem série feita), e tocar numa linha não abre o exercício. Se tocar devesse abrir, a linha ganha `onPress`, e o rascunho precisaria ser salvo ou descartado antes.
- **"Salvar alterações" sem nada mudado:** só desliga o editar, com o aviso "Nada mudou" (o mesmo da edição de ficha), sem gravar.
- **Limite do arraste do toast:** fecha a partir de 96 pontos para o lado, ou com um arraste rápido; menos que isso volta ao lugar. Se fechar cedo ou tarde demais no aparelho, muda uma constante.
- **Sair do modo de edição com alterações** (lápis ou voltar do celular): descarta sem perguntar, como o usuário pediu para o lápis. Se o voltar devesse perguntar ("Sair sem salvar?", como na edição de ficha), entra um `ConfirmDialog`.
- **Linha da última vez numa série por tempo:** "última vez 50 s" quando a carga foi zero e "última vez 10 kg × 50 s" quando houve carga; a carga é comparada mesmo entre medidas diferentes. Se preferir sempre só o tempo, muda uma linha de `lastTimeLine` (tarefa 17).
- **Rótulo do lápis para leitor de tela:** "Editar exercícios" no resumo e "Editar exercício" na tela de registrar série. Troca de texto apenas.
- **"Trocar exercício" na folha do lápis com série feita:** a opção aparece sempre e a troca é recusada com o aviso "Este exercício já tem séries feitas e não pode ser trocado." (hoje o botão do rodapé fica desligado). Se preferir a opção apagada ou escondida, muda só a folha.
- **Navegação com o teclado numérico aberto:** "Anterior / Próximo" somem enquanto o teclado está aberto, como o rodapé de hoje, e voltam com OK ou voltar. Se devessem ficar à vista acima do teclado, a tela perde a altura de uma fileira.

## Contradições e lacunas encontradas nos desenhos

- Nome da variação, "Abas com nomes compridos rolam para os lados, como já acontece com muitas variações": no código as abas da edição quebram em várias linhas (`flexWrap: 'wrap'` em `VariationTabs`); a tarefa 7 passa a rolar de verdade.
- Nome da variação, quadro 5: "cada aba ocupa metade da largura" não cabe com dois nomes de 20 caracteres; resolvido pela rolagem (tarefa 8).
- Exercício por tempo: "1 min 10 s" a partir de um minuto não cabe na coluna da tabelinha; resolvido com "1:10" só ali (pergunta acima).
- Exercício por tempo, "Para quem for construir": "a medida em cada série prevista da ficha (segue o exercício)". Seguir o exercício e guardar a medida em cada série prevista se contradizem quando o cadastro muda depois; o plano guarda a medida no exercício da ficha, lida do cadastro (pergunta acima).
- Nenhum dos três desenhos fala do título curto do treino (`workoutShortTitle`); decidido acima.
- Reordenar: o desenho mudou duas vezes durante a escrita deste plano (modo de edição no resumo; depois trocar, tirar, adicionar e "Salvar alterações"). O plano segue a terceira versão do documento e da tela 22. O documento diz que "Tirar" apaga "o exercício e as suas séries previstas": como só se tira exercício sem série feita, todas as séries dele são pendentes, e o plano apaga todas.
- Reordenar, "Para quem for construir": pede uma função de tirar à parte; o plano usa uma única `applyWorkoutEdits`, porque "Salvar alterações" precisa gravar ordem, trocas, retiradas e adições numa só transação.
