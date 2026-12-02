# fit-track, ajustes de uso — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Nenhuma migração.** Os sete itens foram conferidos no código: o descanso continua gravado em segundos (`routines.rest_seconds`), a chave de variação não é gravada, o passo da carga é uma linha de texto na tabela `settings` (chave e valor, sem lista de valores aceitos), o "Próximo" usa o pulo que já existe (`setExerciseSkipped`), o dia do calendário só muda o que mostra, a repetição só muda o estado da tela de edição e a tela acesa não toca no banco. Nenhum arquivo novo ou alterado em `drizzle/` nem em `src/db/schema.ts`.

**Goal:** Fazer os seis ajustes pedidos pelo usuário depois de usar a 0.4.0 (descanso escrito `01:30` com relógio, variações escondidas atrás da chave "Variação de ficha", passo de carga de 10 kg, "Próximo" perguntando antes de pular, dia do calendário e treino encerrado só com o que foi feito, repetição da ficha que não esquece o que estava marcado) e manter a tela acesa enquanto o cronômetro de uma série por tempo roda, tudo dentro da versão 1.0.0, junto com as análises que já estão no ramo.

**Architecture:** As mesmas três camadas. As regras novas que não dependem de tela ficam no domínio (`formatClockTime` em `src/domain/duration.ts`, `showsVariations` em `src/domain/routines/recurrence.ts`, `isExerciseDone` em `src/domain/workouts/progress.ts`, a única definição de "exercício feito", usada pelo "Próximo" e pelo dia do calendário, e `splitDone` em `src/domain/workouts/doneOnly.ts`); o estado da tela de edição da ficha (a chave de variação e o que cada tipo de repetição guardava) fica em `useRoutineEditor`, que já vive enquanto a edição está aberta, inclusive indo e voltando das séries previstas; as peças novas de interface são `src/ui/SwitchRow.tsx`, `src/features/workout/NotDoneCard.tsx` e o gancho `src/features/workout/useKeepAwakeWhile.ts`, este o único lugar que fala com `expo-keep-awake`.

**Tech Stack:** O da entrega 4: Expo SDK 58, React Native 0.88, Expo Router, TypeScript estrito (`noUncheckedIndexedAccess`), pnpm, expo-sqlite, Drizzle ORM `1.0.0-rc.6`, Jest com better-sqlite3 e `@testing-library/react-native` 14. Dependência nova: só `expo-keep-awake` (tarefa 6), aprovada pelo usuário em 01/12/2026.

**Spec:** [docs/superpowers/specs/2026-12-01-ajustes-de-uso-design.md](../specs/2026-12-01-ajustes-de-uso-design.md) ("decidido" foi dito pelo usuário; "proposta" é construída como está escrita), inclusive a seção "Regra que vale para os pontos 4 e 5: só série de trabalho conta". Telas: `telas/33-descanso-entre-series` (segunda fileira, "Como fica"), `telas/34-variacoes-so-quando-ligadas` (opção B, a chave), `telas/35-dia-so-com-o-feito` (fileira "Como fica: só o feito, com um botão para os não feitos", quadros 1 e 2). E a tela acesa com o cronômetro, aprovada pelo usuário em 01/12/2026, que era a tarefa 19 do [plano das análises](2026-11-30-fit-track-entrega-4-analises.md) e passa a ser a tarefa 6 deste.

Este plano roda depois das tarefas 1 a 18 do plano das análises e antes da tarefa 20 dele (versão 1.0.0, versionCode 5, README), que não muda: ela compila, instala por cima da 0.4.0 e confere à mão. A tarefa 19 de lá fica substituída pela tarefa 6 daqui. Uma leva de correções das análises pode entrar antes deste plano e mexer de leve em `DayView.tsx` e `WorkoutDetailScreen.tsx`: **leia cada arquivo como está no HEAD antes de mudar**, e não confie nos números de linha.

## Global Constraints

- Plataforma: só Android (Samsung Galaxy S23). Tudo local: nenhuma chamada de rede.
- **O celular tem dados reais e este plano não mexe no banco.** Nenhum arquivo novo ou alterado em `drizzle/`, nenhuma mudança em `src/db/schema.ts`, nenhuma migração. `git diff --stat v0.4.0 -- drizzle src/db/schema.ts` sai vazio no fim de cada tarefa. O APK é assinado com a mesma chave e instalado com `adb install -r`, nunca desinstalando. As fichas, treinos e configurações gravados pela 0.4.0 abrem como estavam: descanso de 30 ou 45 s, fichas de uma variação com nome próprio, fichas de várias variações, treinos encerrados sem nada feito.
- Repositório público: nenhum dado pessoal, chave ou dado real de treino no git. `.superpowers/`, `android/` e `dist/` ficam fora.
- Interface em português do Brasil, com vírgula decimal; código inteiro em inglês (identificadores, comentários, nomes de testes, mensagens de commit).
- Tema escuro único; nenhuma cor escrita à mão fora de `src/theme/tokens.ts`. Os nomes `Plate`, `PlateBar` e `MiniPlates` ficam, embora desenhem halteres deitados.
- Ícones só por `src/ui/Icon.tsx`. Fontes Barlow e Barlow Condensed.
- Todo erro passa por `reportError`; nenhum `catch` vazio. Toasts: sucesso `toast.show`, aviso `toast.warn` (azul), erro por `reportError`. Toda gravação disparada por uma tela passa por `useAttempt(SCREEN)` de `src/errors/useAttempt.ts`. Leitura que falha passa por `reportError` com a tela e a ação.
- Títulos de treino só por `workoutTitle`, `workoutShortTitle` e `variationMention` (`src/domain/workouts/titles.ts`); o rótulo de uma variação só por `variationLabel` / `automaticVariationLabel` / `draftVariationLabels` (`src/domain/routines/recurrence.ts`). Nenhuma tela monta "variação X" por conta própria.
- **Só série de trabalho conta** (pontos 4 e 5): um exercício do treino está **feito** quando tem pelo menos uma série de **trabalho** feita (`kind === 'work'` e `completedAt !== null`); só aquecimento feito é exercício não feito. A regra existe numa só função, `isExerciseDone` (`src/domain/workouts/progress.ts`, tarefa 5); nenhuma tela decide isso por conta própria.
- Tempo de descanso: no campo da edição da ficha, `formatClockTime` (`"01:30"`, tarefa 1); em todo o resto (histórico de alterações, ficha arquivada, Configurações, textos de versão), `formatSeconds` (`"1 min 30 s"`), como hoje.
- TypeScript estrito, sem `any`. `pnpm format:check`, `pnpm lint`, `pnpm typecheck` e `pnpm test` passam antes de cada commit: o gancho `.husky/pre-commit` roda os quatro; nunca `--no-verify`.
- Escreva o teste primeiro e veja falhar antes de implementar.
- Outros agentes trabalham nesta mesma cópia: **commit só pelos caminhos da tarefa** (`git add <arquivo> <arquivo> ...`), nunca `git add -A`, `git add .` ou uma pasta inteira; nada de `git stash`, `git reset` ou troca de ramo.
- Telas em `src/features/<área>/`; arquivos em `app/` são reexportações de uma linha, sem testes; testes ao lado do arquivo testado; repositórios recebem `db` como primeiro parâmetro; telas usam `useDb()`.
- Datas em testes por componentes locais (`new Date(2026, 10, 26, 18, 20)`), nunca por texto ISO em UTC. Um treino por dia: testes que fazem vários treinos usam dias diferentes.
- Os trechos de teste são esboços: cada teste listado precisa de asserções reais que correspondam ao nome (`await render(...)` / `await renderWithProviders(...)` / `await renderHook(...)` no `@testing-library/react-native` 14). Com `noUncheckedIndexedAccess`, `exercises[2]` é `WorkoutExercise | undefined` e precisa de `?.` ou de uma checagem.
- Fixtures: `seededDb()`, `saveTestRoutine(db, overrides)` (por padrão "Ficha A", descanso 60 s, duas variações, A1 e A2), `exerciseDraft`, `exerciseId` de `src/testing/routineFixtures.ts`; `startTestWorkout` de `src/testing/workoutFixtures.ts`; `completeSet`, `setExerciseSkipped`, `getWorkout` de `src/db/repositories/workouts.ts`; `finishWorkout` de `src/db/repositories/workoutLifecycle.ts`; `createPastWorkout` de `src/db/repositories/pastWorkouts.ts`; `expectWarning` de `src/testing/toastAssertions.ts`; `listErrors` de `src/errors/errorLog.ts`.
- Dependência nova: só `expo-keep-awake`, instalada com `pnpm exec expo install expo-keep-awake` (versão do SDK 58, `~58.0.4`), na tarefa 6. É módulo nativo: exige APK novo, que a tarefa 20 do plano das análises compila de qualquer jeito.
- Não mexer em `src/features/analysis/` nem em `src/domain/analysis/`.

## Review Focus

1. **Exercício em que só o aquecimento foi feito.** O "Próximo" pergunta mesmo assim, com a linha "Nenhuma série de trabalho foi feita neste exercício."; no dia e no treino encerrado o exercício não entra na lista e vai para o cartão com o motivo "só aquecimento", enquanto num exercício feito o aquecimento feito aparece junto das séries de trabalho. Testes nas tarefas 5, 7 e 8.
2. **Ficha gravada pela 0.4.0 com descanso de 30 ou 45 s.** O campo mostra `00:30` / `00:45`, a lista abre sem nenhuma linha marcada (não oferece mais esses tempos), salvar sem tocar diz "Nada mudou" e mantém 30 s; escolher `01:00` troca. Teste na tarefa 1.
3. **Fichas da 0.4.0 com uma variação de nome próprio, ou com várias, e a chave mexida antes de salvar.** As duas abrem com a chave ligada e as abas; ligar não suja a ficha; desligar com várias mostra o aviso e nada muda; desligar a única variação de nome próprio apaga o nome; ligar, desligar e ligar de novo uma ficha sem nome volta a "Nada mudou". O mesmo vai-e-volta na repetição ("Dias da semana" → "Descanso em dias" → "Dias da semana") devolve os dias marcados e não suja a ficha. Testes nas tarefas 2 e 3.
4. **Treino encerrado sem nenhum exercício feito** (lançado em data passada e ainda não preenchido, ou só com aquecimento). O dia e o "Treino não concluído" mostram o cabeçalho, "Nenhum exercício feito." e o cartão com todos os exercícios ("não feito" ou "só aquecimento"); tocar num deles abre o exercício pela posição dele no treino inteiro, não pela posição na lista filtrada. Testes nas tarefas 7 e 8.
5. **Treino em andamento e treino encerrado aberto para correção.** O dia de um treino em andamento continua só com o título e "Continuar treino", e o resumo do treino em andamento continua com todos os exercícios e todas as séries previstas; o "Próximo" de um treino encerrado nunca pergunta (não há pulo num treino encerrado). Testes nas tarefas 5 e 8.
6. **A tela acesa que fica ligada.** Ao parar o cronômetro, ao pausar o treino, ao ir para outro exercício ou série e ao sair da tela, a tela volta a apagar sozinha; uma falha da biblioteca vai para `reportError` e o cronômetro continua. Testes na tarefa 6.

---

## File Structure

```text
src/domain/duration.ts                 + formatClockTime ("01:30")
src/features/routines/SelectField.tsx  + leadingIcon, empty, active
src/features/routines/RestField.tsx    relógio, "__:__", cinco tempos de 01:00 a 03:00
src/features/routines/routineDraftOps.ts  + DEFAULT_REST_DAYS
src/features/routines/useRoutineEditor.ts  + changeRecurrenceType (tarefa 2); + variationsOn, turnVariationsOn, turnVariationsOff (tarefa 3)
src/features/routines/RecurrenceSection.tsx  a troca de tipo passa a ser do editor
src/domain/routines/recurrence.ts      + showsVariations
src/ui/SwitchRow.tsx                   a chave com título e legenda (nova)
src/features/routines/RoutineForm.tsx  a chave "Variação de ficha" e os dois títulos
src/features/settings/options.ts       + 10 kg no passo da carga
src/domain/workouts/progress.ts        + isExerciseDone (uma série de trabalho feita)
src/features/workout/ExerciseNav.tsx   + onNext
src/features/workout/LogSetScreen.tsx  "Próximo" pergunta; a tela acesa
src/features/workout/useKeepAwakeWhile.ts  o único uso de expo-keep-awake (novo)
src/domain/workouts/doneOnly.ts        separa o feito do não feito (novo)
src/ui/Icon.tsx                        + chevron-up
src/features/workout/NotDoneCard.tsx   o cartão dos não feitos (novo)
src/features/calendar/DayView.tsx      só os exercícios feitos, o cartão, "Nenhum exercício feito."
src/features/workout/WorkoutDetailScreen.tsx  o mesmo
```

Ordem: as tarefas 1, 2 e 3 mexem na edição da ficha e em `RoutineEditorScreen.test.tsx`, e as tarefas 2 e 3 em `useRoutineEditor.ts`; as tarefas 5 e 6 mexem em `LogSetScreen.tsx`. Rode-as em sequência, na ordem numérica, cada uma partindo do commit da anterior.

---

### Task 1: Descanso entre séries com relógio e minutos:segundos

Desenho, item 1; tela `33`, segunda fileira, quadros 1 (vazio), 2 (preenchido) e 3 (tocando no campo).

**Files:**

- Modify: `src/domain/duration.ts`, `src/features/routines/SelectField.tsx`, `src/features/routines/RestField.tsx`
- Test: `src/domain/duration.test.ts`, `src/features/routines/RoutineEditorScreen.test.tsx`

**Interfaces:**

- Consumes: `OptionSheet`, `Option` de `src/ui/OptionSheet.tsx`; `Icon`, `IconName` de `src/ui/Icon.tsx` (o ícone `clock` já existe).
- Produces:

```ts
// duration.ts
/** Minutes and seconds with two digits each: 90 → "01:30", 30 → "00:30", 600 → "10:00". */
export function formatClockTime(seconds: number): string;
// SelectField.tsx — the three props are new and optional; StartDateField passes none of them
type Props = {
  label: string;
  value: string;
  onPress: () => void;
  icon?: IconName; // after the value, as today (the calendar of "Começa em")
  leadingIcon?: IconName; // before the value: the clock of the rest
  empty?: boolean; // the value is a placeholder: colors.textMuted, letterSpacing 2
  active?: boolean; // its chooser is open: border and leading icon in colors.accent
};
```

Regras:

- `RestField`: `SelectField` com `leadingIcon="clock"` (tamanho 17, `colors.textMuted`; `colors.accent` com `active`), valor `formatClockTime(value)` ou, com `value === null`, `"__:__"` com `empty`. `active` enquanto a lista está aberta. A caixa continua com 48 de altura, a mesma do campo "Nome".
- A lista (`OptionSheet`, título `"Descanso entre séries"`) tem só `[60, 90, 120, 150, 180]`, rotulados por `formatClockTime`: `01:00`, `01:30`, `02:00`, `02:30`, `03:00`. Sem linha de "não definido": escolher sempre grava um tempo. Com o campo vazio, ou com um valor que a lista não tem (30, 45), a lista é aberta com um `value` que não bate com nenhuma linha (`0`): continua sendo de `radio`, nenhuma marcada.
- Nada muda em `RoutineSnapshot.tsx`, `ArchivedRoutineScreen.tsx`, `versioning.ts`, `measure.ts` nem nas Configurações: continuam com `formatSeconds`. Os testes de hoje de lá (`'1 min 30 s'`, `'descanso de 1 min 30 s'`, `'não definido'` no histórico) passam sem mudança.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// duration.test.ts
expect(formatClockTime(90)).toBe('01:30');
expect(formatClockTime(30)).toBe('00:30');
expect(formatClockTime(45)).toBe('00:45');
expect(formatClockTime(60)).toBe('01:00');
expect(formatClockTime(180)).toBe('03:00');
expect(formatClockTime(5)).toBe('00:05');
expect(formatClockTime(600)).toBe('10:00');

// RoutineEditorScreen.test.tsx, describe 'RoutineEditorScreen: fields'
// replaces 'chooses the rest between sets from the options, including "não definido"'
it('shows the clock and "__:__" in the muted colour for a routine without rest');
// saveTestRoutine(db, { restSeconds: null }); within(getByLabelText('Descanso entre séries')):
// getByText('__:__') with color colors.textMuted; the clock icon is there; no "não definido" anywhere
it('shows the rest of the routine as 01:00, after the clock'); // default fixture: 60 s
it('lists 01:00 to 03:00, with no empty option, and saves the chosen time');
// radios exactly ['01:00', '01:30', '02:00', '02:30', '03:00'], '01:00' checked; press '02:30'
// → the field shows '02:30' → Salvar → getRoutineDraft(db, id)?.draft.restSeconds === 150
it('outlines the field and colours the clock in the accent while the list is open');
// open: toHaveStyle({ borderColor: colors.accent }); after "Cancelar": borderColor colors.surface3
it('keeps a rest of 30 s saved by 0.4.0 as 00:30, with no option checked'); // Review Focus 2
// restSeconds 30 → '00:30'; open the list: every radio unchecked; Cancelar; Salvar → "Nada mudou"
// (expectWarning) and restSeconds still 30; then choose '01:00' → saved as 60
it('shows a rest of 45 s as 00:45'); // Review Focus 2
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/duration.test.ts src/features/routines/RoutineEditorScreen.test.tsx`. Expected: FAIL (`formatClockTime` não existe; o campo ainda mostra `1 min`).

- [ ] **Step 3: Implementar `formatClockTime`, as três props de `SelectField` e o `RestField` novo**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS, incluindo `RoutineHistoryScreen.test.tsx`, `ArchivedRoutineScreen.test.tsx`, `SettingsScreen.test.tsx` e `versioning.test.ts` sem mudança.

- [ ] **Step 5: Commit**

```bash
git add src/domain/duration.ts src/domain/duration.test.ts src/features/routines/SelectField.tsx src/features/routines/RestField.tsx src/features/routines/RoutineEditorScreen.test.tsx
git commit -m "feat: write the rest between sets as 01:30 after a clock"
```

### Task 2: A repetição da ficha lembra o que estava marcado

Desenho, item 6. Sem tela: nada muda na aparência.

**Files:**

- Modify: `src/features/routines/routineDraftOps.ts`, `src/features/routines/useRoutineEditor.ts`, `src/features/routines/RecurrenceSection.tsx`, `src/features/routines/RoutineForm.tsx` (passa `onChangeType`)
- Test: `src/features/routines/useRoutineEditor.test.tsx`, `src/features/routines/RoutineEditorScreen.test.tsx`

**Interfaces:**

- Consumes: `Recurrence` de `src/domain/routines/types.ts`.
- Produces:

```ts
// routineDraftOps.ts — the 3 of newRoutineDraft and of RecurrenceSection, in one place
export const DEFAULT_REST_DAYS = 3;
// useRoutineEditor.ts — new member of RoutineEditor
/** Goes to the other kind of recurrence, bringing back what it had while the editor is open. */
changeRecurrenceType(type: Recurrence['type']): void;
// RecurrenceSection.tsx
type Props = {
  value: Recurrence;
  onChange: (recurrence: Recurrence) => void; // the days toggled, the stepper
  onChangeType: (type: Recurrence['type']) => void; // the segmented control
};
```

Regras:

- `EditorState` ganha `recurrenceMemory: { weekdays: number[]; restDays: number }`, começando em `{ weekdays: [], restDays: DEFAULT_REST_DAYS }` em `loadState` (inclusive quando o editor é pedido para outra ficha).
- `changeRecurrenceType(type)`: o mesmo tipo de agora não faz nada; outro tipo guarda na memória o valor do tipo que sai (`weekdays` ou `restDays` do rascunho) e põe no rascunho o valor guardado do tipo que entra. Assim um tipo que a ficha nunca teve começa como hoje: nenhum dia marcado, ou 3 dias de descanso.
- Só o rascunho é gravado: a memória nunca vai para o banco e some com o editor.
- `RecurrenceSection` não monta mais o valor do outro tipo: a troca do `Segmented` chama `onChangeType`. `RoutineForm` passa `editor.changeRecurrenceType`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// useRoutineEditor.test.tsx
it('brings back the weekdays that were marked after going to rest days and back');
// routine { type: 'weekdays', weekdays: [1, 3, 5] } → changeRecurrenceType('rest_days')
// → { type: 'rest_days', restDays: 3 } → changeRecurrenceType('weekdays') → weekdays [1, 3, 5], dirty false
it('brings back the number of rest days after going to weekdays and back');
// rest_days 5 → 'weekdays' → { weekdays: [] } → 'rest_days' → restDays 5, dirty false
it('keeps what was changed on each side'); // rest_days 2 → weekdays, mark [2] → rest_days: 2 → weekdays: [2]
it('ignores a change to the kind that is already on');
it('saves only the kind chosen at the end'); // weekdays [1] → rest_days 4 → save → recurrence { rest_days, 4 }
it('forgets the other kind when it is asked for another routine');
// routine X weekdays [1] → 'rest_days'; rerender with routine Y (rest_days 4) → 'weekdays' → []

// RoutineEditorScreen.test.tsx, describe 'RoutineEditorScreen: fields'
it('keeps the marked weekdays when switching to rest days and back');
// weekdays [4] → radio 'Descanso em dias' → '3 dias de descanso' → radio 'Dias da semana'
// → togglebutton 'qui' selected; Salvar → "Nada mudou" (expectWarning)
it('keeps the number of rest days when switching to weekdays and back'); // 1 dia → weekdays → '1 dia de descanso'
// 'switches back to rest days with three days of rest' stays as it is
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/routines`. Expected: FAIL (`changeRecurrenceType` não existe; voltar apaga os dias).

- [ ] **Step 3: Implementar `DEFAULT_REST_DAYS`, a memória e `changeRecurrenceType`, e ligar `RecurrenceSection`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/routines/routineDraftOps.ts src/features/routines/useRoutineEditor.ts src/features/routines/useRoutineEditor.test.tsx src/features/routines/RecurrenceSection.tsx src/features/routines/RoutineForm.tsx src/features/routines/RoutineEditorScreen.test.tsx
git commit -m "fix: keep the weekdays and the rest days while switching the recurrence kind"
```

### Task 3: A chave "Variação de ficha"

Desenho, item 2; tela `34`, opção B (quadros B1, desligada, e B2, ligada).

**Files:**

- Create: `src/ui/SwitchRow.tsx`
- Modify: `src/domain/routines/recurrence.ts`, `src/domain/routines/validate.ts` (as mensagens de uma ficha de uma variação só), `src/features/routines/routineDraftOps.ts` (`setVariationNameAt` aceita `null`), `src/features/routines/useRoutineEditor.ts`, `src/features/routines/RoutineForm.tsx`
- Test: `src/ui/SwitchRow.test.tsx`, `src/domain/routines/recurrence.test.ts`, `src/domain/routines/validate.test.ts`, `src/features/routines/useRoutineEditor.test.tsx`, `src/features/routines/RoutineEditorScreen.test.tsx`

**Interfaces:**

- Consumes: `normalizeVariationName`, `draftVariationLabels`, `automaticVariationLabel` de `recurrence.ts`; `setVariationNameAt` de `routineDraftOps.ts`; `useToast` de `src/ui/toast/useToast.ts`; `VariationTabs`.
- Produces:

```ts
// recurrence.ts
/** Whether the editor opens with the variations shown: more than one, or one with a custom name. */
export function showsVariations(draft: Pick<RoutineDraft, 'name' | 'variations'>): boolean;
// SwitchRow.tsx
export function SwitchRow(props: {
  label: string;
  caption?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}): JSX.Element;
// useRoutineEditor.ts — new members of RoutineEditor
/** The "Variação de ficha" switch. Never stored: it opens as `showsVariations(draft)`. */
variationsOn: boolean;
/** Shows the variations; the draft does not change. */
turnVariationsOn(): void;
/** Hides them, dropping the custom name of the only variation. With more than one it changes nothing and gives false. */
turnVariationsOff(): boolean;
```

Regras:

- `showsVariations`: `variations.length > 1`, ou alguma variação com `normalizeVariationName(name, draft.name, index, total) !== null` (um nome digitado igual ao rótulo automático não conta).
- `EditorState` ganha `variationsOn`, calculado em `loadState` com `showsVariations(draft)`: uma ficha nova começa desligada. `setVariationNameAt` passa a aceitar `string | null`; `turnVariationsOff` com uma variação faz `setVariationNameAt(draft, 0, null)` e `variationsOn: false` (com o nome já nulo o rascunho não muda e a ficha não fica suja).
- `SwitchRow` (quadros B1 e B2, `.swrow` e `.sw` da tela 34): a linha inteira é o toque, `accessibilityRole="switch"`, `accessibilityLabel={label}`, `accessibilityState={{ checked: value }}`, `onPress` → `onChange(!value)`. Caixa: altura mínima 48, `paddingHorizontal` 12, raio `radius.md`, fundo `colors.surface1`, borda 1 `colors.surface3`. Título em `body` `colors.text`; legenda em `caption` `colors.textMuted`. Trilho 44 × 26, raio 13 (`testID="switch-track"`): desligado `colors.surface3`, ligado `colors.accent`. Bolinha 20 × 20, redonda, a 3 do topo (`testID="switch-knob"`): desligada a 3 da esquerda em `colors.textMuted`, ligada a 21 da esquerda em `colors.background`.
- `RoutineForm`: depois de "Quando ela se repete" e de "Começa em" (quando aparece), a `SwitchRow` com `label="Variação de ficha"` e `caption="versões diferentes da mesma ficha"`. Desligada: só o título `"Exercícios"` (`caption`, `colors.textMuted`) acima da lista. Ligada: o título `"Variações de ficha"` no lugar de `"Variações e exercícios"`, as abas (`VariationTabs`) e o campo "Nome desta variação", como hoje; nenhum título "Exercícios".
- Tocar na chave ligada: `turnVariationsOff()`; se der `false`, `toast.warn({ message: 'Apague as outras variações para desligar.' })` e nada muda.
- O resto da ficha não muda: continua tendo pelo menos uma variação gravada, e a lista mexe na variação selecionada (a única, com a chave desligada).
- `validateRoutine` (`validate.ts`): com uma variação só (`draft.variations.length === 1`, com ou sem nome próprio), as três mensagens que citam a variação deixam de citá-la: `` `A variação ${label} está sem exercícios.` `` → `"A ficha está sem exercícios."`; `` `${exercise.exerciseName}, na variação ${label}, está sem séries.` `` → `` `${exercise.exerciseName} está sem séries.` ``; `` `${exercise.exerciseName}, na variação ${label}, tem um tempo previsto fora do limite.` `` → `` `${exercise.exerciseName} tem um tempo previsto fora do limite.` ``. Com duas ou mais, as três ficam como hoje, letra por letra. Nada mais muda em `validate.ts` (os campos, as outras mensagens e a ordem ficam). O repositório (`saveRoutine`) só repassa a primeira mensagem: nenhum teste dele cita estes textos.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// recurrence.test.ts
const v = (name: string | null) => ({ name, exercises: [] });
expect(showsVariations({ name: 'Ficha C', variations: [{ exercises: [] }] })).toBe(false);
expect(showsVariations({ name: 'Ficha C', variations: [v(null)] })).toBe(false);
expect(showsVariations({ name: 'Ficha C', variations: [v('C')] })).toBe(false); // the automatic label typed
expect(showsVariations({ name: 'Peito e ombro', variations: [v('1')] })).toBe(false);
expect(showsVariations({ name: 'Ficha C', variations: [v('Foco peito')] })).toBe(true);
expect(showsVariations({ name: 'Ficha A', variations: [v(null), v(null)] })).toBe(true);

// validate.test.ts — validDraft() has two variations, so its existing message tests stay verbatim:
// 'A variação A2 está sem exercícios.', 'Leg press, na variação A1, está sem séries.',
// 'Prancha, na variação A1, tem um tempo previsto fora do limite.', 'A variação 2 está sem exercícios.',
// 'A variação Foco peito está sem exercícios.'
it('does not name the only variation in its messages');
// a single variation: { exercises: [] } → 'A ficha está sem exercícios.'; Leg press without sets →
// 'Leg press está sem séries.'; Prancha with seconds 6000 → 'Prancha tem um tempo previsto fora do limite.'
it('does not name the only variation even when it has its own name'); // name 'Foco peito', no exercises →
// 'A ficha está sem exercícios.'
it('keeps naming the variation when there are two'); // the three texts above with 'na variação A1' / 'A variação A2'

// SwitchRow.test.tsx
it('is a switch named by its label, with the caption, reporting the opposite value on press');
// getByRole('switch', { name: 'Variação de ficha' }) not checked; press → onChange(true)
it('draws the track and the knob of each state'); // off: surface3, knob left 3 textMuted; on: accent, left 21 background

// useRoutineEditor.test.tsx
it('opens with the variations hidden for a new routine and for a single unnamed variation');
it('opens with the variations shown for several variations or a single custom-named one'); // Review Focus 3
it('turns the variations on without touching the draft'); // dirty stays false
it('turns them off dropping the custom name of the only variation'); // name null, dirty true; on again: still null
it('refuses to turn them off with more than one variation'); // false, variationsOn true, draft unchanged

// RoutineEditorScreen.test.tsx, new describe 'RoutineEditorScreen: variation switch'
it('starts a new routine with the switch off, "Exercícios" and no tabs or name field');
// switch 'Variação de ficha' not checked; 'versões diferentes da mesma ficha'; 'Exercícios';
// no testID 'variation-tabs', no 'Nome desta variação', no 'Variações e exercícios'
it('shows "Variações de ficha", the tab and the name field once the switch is on, and saving changes nothing');
// ficha(db, 'Ficha C') → press the switch → checked, tab 'C' selected, name field 'C', no 'Exercícios'
// → Salvar → expectWarning('Nada mudou')
it('opens with the switch on and the tabs for a routine with two variations'); // A1 and A2, Review Focus 3
it('opens with the switch on for a single variation with its own name'); // 'Foco peito' tab, Review Focus 3
it('warns "Apague as outras variações para desligar." and keeps the tabs with two variations');
it('turns off a single named variation and saves it without the name'); // stored name null
it('leaves "Nada mudou" after on, off and on again on a routine without names'); // Review Focus 3
// existing tests that change:
// - 'shows the name field for a routine with a single variation too' → removed (the second test above covers it)
// - 'does not offer removing the only variation' → turns the switch on before the long press on 'C'
// - describe 'RoutineEditorScreen: saving', 'shows other validation messages in a line outside the scrolling
//   list' → the alert reads 'A ficha está sem exercícios.' (was 'A variação 1 está sem exercícios.')
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/ui/SwitchRow.test.tsx src/domain/routines src/features/routines`. Expected: FAIL.

- [ ] **Step 3: Implementar `showsVariations`, `SwitchRow`, o estado da chave, o `RoutineForm` novo e as mensagens de uma variação só**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS, incluindo `PlannedSetsScreen.test.tsx`, `RoutineEditorContext.test.tsx` e `ArchivedRoutineScreen.test.tsx`.

- [ ] **Step 5: Commit**

```bash
git add src/ui/SwitchRow.tsx src/ui/SwitchRow.test.tsx src/domain/routines/recurrence.ts src/domain/routines/recurrence.test.ts src/domain/routines/validate.ts src/domain/routines/validate.test.ts src/features/routines/routineDraftOps.ts src/features/routines/useRoutineEditor.ts src/features/routines/useRoutineEditor.test.tsx src/features/routines/RoutineForm.tsx src/features/routines/RoutineEditorScreen.test.tsx
git commit -m "feat: hide the routine variations behind the Variação de ficha switch"
```

### Task 4: Passo da carga de 10 kg

Desenho, item 3. Sem tela: uma linha a mais numa lista.

**Files:**

- Modify: `src/features/settings/options.ts`
- Test: `src/features/settings/SettingsScreen.test.tsx`, `src/features/workout/ValueStepper.test.tsx`

**Interfaces:**

- Consumes: `formatLoad`; `getSettings`, `updateSettings` de `src/db/repositories/settings.ts` (a tabela é chave e valor em texto: 10000 é gravado e lido sem mudança no repositório); `ValueStepper` (limites de carga de 0 a 999,9 kg, sem mudança).
- Produces: `LOAD_STEP_OPTIONS = grams([500, 1000, 2000, 2500, 5000, 10000])` — a última linha é `"10 kg"`. O comentário do `export` passa a listar o 10 kg.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// SettingsScreen.test.tsx — 'offers the exact options of each setting' gains the last option
expect(await optionsOf('Passo da carga')).toEqual(['0,5 kg', '1 kg', '2 kg', '2,5 kg', '5 kg', '10 kg']);
// 'Descanso padrão' stays ['1 min', '1 min 30 s', '2 min', '2 min 30 s', '3 min']
it('chooses a load step of 10 kg and shows it after the screen is opened again');
// press '10 kg' → getSettings(db).loadStepGrams === 10000; unmount, render again: '10 kg' on the row

// ValueStepper.test.tsx
it('steps the load by 10 kg within 0 and 999,9 kg');
// value 65000, stepGrams 10000: '+10' and '−10' on the buttons; + → 75000; − → 55000
// value 5000: − → 0; value 995000: + → 999900; value null: + → 10000
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/settings src/features/workout/ValueStepper.test.tsx`. Expected: FAIL na lista de opções (o teste do `ValueStepper` pode já passar: ele prova que a tela de série aceita o passo sem mudança).

- [ ] **Step 3: Acrescentar `10000` a `LOAD_STEP_OPTIONS`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/settings/options.ts src/features/settings/SettingsScreen.test.tsx src/features/workout/ValueStepper.test.tsx
git commit -m "feat: offer a load step of 10 kg"
```

### Task 5: "Próximo" pergunta antes de pular um exercício não feito

Desenho, item 4, e a seção "Regra que vale para os pontos 4 e 5: só série de trabalho conta". Sem tela: a janela é o `ConfirmDialog` do "Pular exercício" do lápis. Esta tarefa também cria `isExerciseDone`, a regra que a tarefa 7 usa.

**Files:**

- Modify: `src/domain/workouts/progress.ts`, `src/features/workout/ExerciseNav.tsx`, `src/features/workout/LogSetScreen.tsx`
- Test: `src/domain/workouts/progress.test.ts`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `isDone` de `src/domain/workouts/progress.ts`; `SetKind` de `src/domain/workouts/types.ts`; em `LogSetScreen`, `skipAsked` / `setSkipAsked`, `confirmSkip` e `skip` (que já usa `positionAfterSkip`, o `writeCooldown` e `useAttempt`); `ConfirmDialog` (`message?: string` já existe).
- Produces:

```ts
// progress.ts — the one definition of a done exercise (only work sets count)
/** Done = at least one done work set. Warm-ups alone, or nothing done, is not done; `skipped` does not matter. */
export function isExerciseDone(exercise: {
  sets: readonly { kind: SetKind; completedAt: number | null }[];
}): boolean;
// ExerciseNav.tsx — new optional prop
/** Given, "Próximo ›" calls it with its target instead of `onGo`. "‹ Anterior" always calls `onGo`. */
onNext?: (position: number) => void;
```

Regras:

- Em `LogSetScreen`: `const asksBeforeNext = !ended && !isExerciseDone(exercise)`. Com ela, `ExerciseNav` recebe `onNext={() => setSkipAsked(true)}`; sem ela, nada de `onNext` e o "Próximo" anda como hoje. Um aquecimento feito sozinho não impede a pergunta.
- A janela é a mesma do lápis (um só `ConfirmDialog`, `visible={skipAsked}`): título `` `Pular ${exercise.exerciseName}?` ``, botões `"Pular"` e `"Cancelar"`, e a linha `message="Nenhuma série de trabalho foi feita neste exercício."` sempre que `!isExerciseDone(exercise)` (pelo "Próximo" ou pelo lápis); com série de trabalho feita (só pelo lápis), sem linha, como hoje.
- "Pular" chama `confirmSkip` (o mesmo pulo do lápis: marca pulado e vai a `positionAfterSkip`, que aqui é o seguinte). "Cancelar" só fecha.
- Treino encerrado aberto para correção (`ended`): o "Próximo" nunca pergunta (não há pulo nem lápis num treino encerrado). "‹ Anterior" nunca pergunta. "Encerrar treino" no lugar do "Próximo" não muda.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// progress.test.ts
const set = (kind: SetKind, completedAt: number | null) => ({ kind, completedAt });
expect(isExerciseDone({ sets: [set('warmup', 1), set('work', null)] })).toBe(false); // warm-up only, Review Focus 1
expect(isExerciseDone({ sets: [set('warmup', null), set('work', 1)] })).toBe(true);
expect(isExerciseDone({ sets: [set('work', null), set('work', null)] })).toBe(false);
expect(isExerciseDone({ sets: [] })).toBe(false);
it('counts a skipped exercise that has a done work set as done'); // { skipped: true, sets: [work done] } → true
// (held in a variable first: the parameter has no `skipped`, so an inline literal fails `pnpm typecheck`)

// LogSetScreen.test.tsx, describe 'during the workout' (fixture(): Remada com 1 aquec. + 3 trab., Voador)
it('asks "Pular Remada curvada com barra?" with "Nenhuma série de trabalho foi feita neste exercício." on "Próximo"');
// nothing skipped and no mockReplace before the answer
it('asks too when only the warm-up was done'); // Review Focus 1: completeSet of the warm-up before render
it('stays on the exercise on "Cancelar"'); // skipped false, no replace, 'Exercício 1 de 2'
it('skips and opens the next exercise on "Pular", as the pencil does');
// exercises[0].skipped true; mockReplace `/workout/<id>/exercise/1`; mockBack not called
it('goes straight on when a work set is done'); // completeSet of the first work set (index 1) → replace, no dialog
it('never asks on "Anterior"'); // render position 1 (Voador, nothing done) → "Anterior" → replace exercise/0
it('keeps the dialog of the pencil without the line when a work set is done');
// describe 'in an ended workout'
it('never asks on "Próximo" in an ended workout opened to be corrected'); // Review Focus 5
// a set of Voador done, finishWorkout, render position 0 (Remada, no work set done) → "Próximo" → replace
// exercise/1 at once: no 'Pular Remada curvada com barra?', no 'Nenhuma série de trabalho…', skipped still false
// existing tests that change, keeping what they prove:
// - 'shows where "Anterior" and "Próximo" lead…': completeSet of the first WORK set of exercise 0 (index 1;
//   index 0 is the warm-up, which no longer counts) before render
// - 'drops the running stopwatch when leaving for the summary or another exercise' (sets measured by time):
//   timedFixture({ sets: [plank, plank, plank] }) with the first set (a work set) done before render; the
//   last assertion becomes "every set but the first still pending"
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/workouts/progress.test.ts src/features/workout/LogSetScreen.test.tsx`. Expected: FAIL (`isExerciseDone` não existe; o "Próximo" anda direto).

- [ ] **Step 3: Implementar `isExerciseDone`, `onNext` em `ExerciseNav` e a pergunta em `LogSetScreen`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/workouts/progress.ts src/domain/workouts/progress.test.ts src/features/workout/ExerciseNav.tsx src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: ask before skipping an exercise with no work set done from the next button"
```

### Task 6: Tela acesa enquanto o cronômetro roda

Aprovada pelo usuário em 01/12/2026; substitui a tarefa 19 do plano das análises. Conferido no código de hoje: `useLogSet` devolve `stopwatch.running`, que já é `false` com o treino pausado, depois de "Parar", ao escolher outra série e ao sair da tela (a limpeza do `useFocusEffect` de `useLogSet` zera a contagem); `expo-keep-awake` 58.0.4 já está em `node_modules` como dependência indireta do `expo`, mas não no `package.json`, e não precisa de plugin nem de permissão no `app.json`. O que mudou desde a tarefa 19: o gancho tem de ser chamado antes do `return` antecipado de `LogSetScreen` (`if (exercise === null || workout === null)`), por ser um gancho. O parágrafo "Known gap in `v0.4.0`" do README é reescrito pela tarefa 20 do plano das análises; esta tarefa só tira a causa e não mexe no README.

**Files:**

- Modify: `package.json`, `pnpm-lock.yaml` (pelo `pnpm exec expo install expo-keep-awake`), `jest.setup.ts`, `src/features/workout/LogSetScreen.tsx`
- Create: `src/features/workout/useKeepAwakeWhile.ts`
- Test: `src/features/workout/useKeepAwakeWhile.test.tsx`, `src/features/workout/LogSetScreen.test.tsx`

**Interfaces:**

- Consumes: `LogSet.stopwatch.running` de `useLogSet.ts`; `activateKeepAwakeAsync(tag?: string): Promise<void>` e `deactivateKeepAwake(tag?: string): Promise<void>` de `expo-keep-awake`; `reportError`.
- Produces:

```ts
// useKeepAwakeWhile.ts
/** Keeps the screen on while `active`; lets it go when it turns false and on unmount. */
export function useKeepAwakeWhile(active: boolean): void;
```

Regras:

- Um `useEffect` em `[active]`: ligado, `activateKeepAwakeAsync('stopwatch')`; a limpeza, `deactivateKeepAwake('stopwatch')`. As duas promessas com `.catch` para `reportError(error, { screen: 'Registrar série', action: 'manter a tela acesa' })`; nada é lançado e o cronômetro segue.
- `jest.setup.ts` simula o módulo para todos os testes: `jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(() => Promise.resolve()), deactivateKeepAwake: jest.fn(() => Promise.resolve()) }))`, com um comentário de uma linha no estilo dos que já estão lá.
- `LogSetScreen`: `useKeepAwakeWhile(logSet.stopwatch.running)` logo depois de `useLogSet`.

- [ ] **Step 1: Instalar** — Run: `pnpm exec expo install expo-keep-awake`. Expected: `"expo-keep-awake": "~58.0.4"` em `dependencies` e o `pnpm-lock.yaml` atualizado; nada mais muda no `package.json`.

- [ ] **Step 2: Escrever os testes que falham**

```ts
// useKeepAwakeWhile.test.tsx — a probe component rendered with renderWithProviders and rerendered
// (the Jest config does not clear mocks between tests: mockClear the two functions in a beforeEach,
// here and in LogSetScreen.test.tsx, before counting calls)
it('keeps the screen on while active and lets it go when inactive or unmounted');
// false: nothing called; true: activateKeepAwakeAsync('stopwatch') once; false: deactivateKeepAwake('stopwatch')
// once; true again then unmount: deactivateKeepAwake called twice in all
it('reports a failure to keep the screen on, and to let it go, without throwing');
// mockRejectedValueOnce(new Error('no activity')) → listErrors(db)[0] toMatchObject
// { screen: 'Registrar série', action: 'manter a tela acesa', message: 'no activity' } (console.error silenced);
// the failure to let it go by turning `active` false while the providers are mounted: after an unmount the
// error sink is gone and nothing reaches listErrors

// LogSetScreen.test.tsx, describe 'LogSetScreen: sets measured by time'
it('keeps the screen on only while the stopwatch runs'); // Review Focus 6
// 'Iniciar cronômetro' → activate('stopwatch'); 'Parar' → deactivate (1); the set now has its time marked and
// offers no stopwatch: press the second set of the bar (the marked time is dropped), start → 'Pausar treino' →
// deactivate (2); 'Continuar', start → press the first set of the bar (pending) → deactivate (3);
// start → unmount → deactivate (4); activate was called 4 times, never left without its deactivate
it('does not keep the screen on for a time typed by hand'); // 'digitar o tempo' … OK → activate never called
```

- [ ] **Step 3: Rodar e ver falhar** — Run: `pnpm test src/features/workout/useKeepAwakeWhile.test.tsx src/features/workout/LogSetScreen.test.tsx`. Expected: FAIL (o gancho não existe).

- [ ] **Step 4: Implementar o gancho, a simulação em `jest.setup.ts` e a chamada em `LogSetScreen`**

- [ ] **Step 5: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json pnpm-lock.yaml jest.setup.ts src/features/workout/useKeepAwakeWhile.ts src/features/workout/useKeepAwakeWhile.test.tsx src/features/workout/LogSetScreen.tsx src/features/workout/LogSetScreen.test.tsx
git commit -m "feat: keep the screen on while the stopwatch runs"
```

### Task 7: O feito separado do não feito, e o cartão dos não feitos

Desenho, item 5, e a seção "Regra que vale para os pontos 4 e 5: só série de trabalho conta"; tela `35`, "Como fica", quadro 2 (o cartão aberto: `.card35`, `.more35`, `.nd`).

**Files:**

- Create: `src/domain/workouts/doneOnly.ts`, `src/features/workout/NotDoneCard.tsx`
- Modify: `src/ui/Icon.tsx` (+ `'chevron-up': ChevronUp`, ao lado de `'chevron-down'`)
- Test: `src/domain/workouts/doneOnly.test.ts`, `src/features/workout/NotDoneCard.test.tsx`, `src/ui/Icon.test.tsx`

**Interfaces:**

- Consumes: `isExerciseDone`, `isDone` de `src/domain/workouts/progress.ts` (tarefa 5); `WorkoutExercise` de `src/domain/workouts/types.ts`; `Tag`, `AppText`, `Icon`.
- Produces:

```ts
// doneOnly.ts
export type NotDoneReason = 'skipped' | 'warmup_only' | 'not_done';
/** An exercise and its position in the whole workout: the routes open exercises by it. */
export type ShownExercise = { exercise: WorkoutExercise; position: number };
export type NotDoneExercise = ShownExercise & { reason: NotDoneReason };
/** The done exercises, with only their done sets, and the others, both in list order. */
export function splitDone(exercises: readonly WorkoutExercise[]): {
  done: ShownExercise[];
  notDone: NotDoneExercise[];
};
export function notDoneTitle(count: number): string; // "1 exercício não feito", "2 exercícios não feitos"
export function notDoneReasonText(reason: NotDoneReason): string; // "pulado", "só aquecimento", "não feito"
export const NOTHING_DONE_TEXT = 'Nenhum exercício feito.';
// NotDoneCard.tsx
export function NotDoneCard(props: {
  items: NotDoneExercise[];
  onOpen: (position: number) => void;
}): JSX.Element | null;
```

Regras:

- `splitDone`: um exercício com `isExerciseDone` vai para `done` como uma cópia com `sets` só das feitas (o aquecimento feito junto, na ordem) e `skipped: false` (um pulado que teve série de trabalho feita aparece com as séries dele, sem a marca de pulado); os outros vão para `notDone`, com `reason` `'skipped'` se `skipped` (vence os outros dois), senão `'warmup_only'` se tem algum aquecimento feito, senão `'not_done'`. `position` é sempre o índice no treino inteiro.
- `NotDoneCard`: `null` sem itens. Começa recolhido. Uma caixa com borda 1 `colors.surface3`, raio `radius.md`, `paddingHorizontal` 12, margem de cima 12; aberta, fundo `colors.surface0`. O topo é um `Pressable` de altura mínima 44, `accessibilityRole="button"`, `accessibilityState={{ expanded }}`, com `notDoneTitle(n)` em `label` `colors.textSecondary` e, à direita, `chevron-down` (recolhido) ou `chevron-up` (aberto), tamanho 16, `colors.textMuted`. Tocar no topo abre ou recolhe no lugar.
- Aberto: uma linha por item (`testID` `` `not-done-${exercise.exerciseName}` ``, `accessibilityRole="button"`, altura mínima 44, `paddingVertical` 11, `gap` 8), separadas por linha de 1 em `colors.line1` (o topo também, quando aberto; a última sem linha): o nome em `body` com `fontFamilies.semiBold` e `colors.textMuted`, nunca riscado; o `Tag` do grupo; à direita, `notDoneReasonText(reason)` em `caption` `colors.textMuted`. Tocar numa linha chama `onOpen(position)`, qualquer que seja o motivo.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// doneOnly.test.ts — exercises built with a local helper over WorkoutExercise
it('keeps the done sets of each done exercise, warm-ups included, with its position in the whole workout');
// [Leg press: warm-up done + work done + work pending, Remada: nothing, Puxada: 1 work done]
// → done [Leg press (warm-up + 1 work) at 0, Puxada (1 set) at 2]
it('sends an exercise with only the warm-up done to the not-done list as warmup_only'); // Review Focus 1
it('gives the reasons in list order: skipped, warm-up only, nothing done');
// Remada skipped (nothing done) at 1, Rosca warm-up only at 3, Supino nothing at 4
// → [1 'skipped', 3 'warmup_only', 4 'not_done']; a skipped one with only a warm-up done is 'skipped'
it('shows a skipped exercise that has a done work set with its done sets, not as skipped');
it('leaves the done list empty for a workout with nothing done'); // Review Focus 4
expect(notDoneTitle(1)).toBe('1 exercício não feito');
expect(notDoneTitle(2)).toBe('2 exercícios não feitos');
expect(notDoneReasonText('skipped')).toBe('pulado');
expect(notDoneReasonText('warmup_only')).toBe('só aquecimento');
expect(notDoneReasonText('not_done')).toBe('não feito');

// NotDoneCard.test.tsx
it('opens collapsed with "3 exercícios não feitos" and no rows'); // expanded false
it('expands in place with name, group tag and reason, the name not struck through');
// 'Puxada alta pela frente' + 'Costas' + 'pulado'; 'Rosca direta com barra' + 'só aquecimento';
// a third + 'não feito'; no textDecorationLine on the names; expanded true
it('collapses again on a second press of the top');
it('opens the exercise at its position in the whole workout, whatever the reason'); // onOpen(2), onOpen(3)
it('draws nothing without exercises');
// Icon.test.tsx
it('has the chevron-up icon');
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/domain/workouts src/features/workout/NotDoneCard.test.tsx src/ui/Icon.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implementar `doneOnly.ts`, o ícone e `NotDoneCard`**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/workouts/doneOnly.ts src/domain/workouts/doneOnly.test.ts src/features/workout/NotDoneCard.tsx src/features/workout/NotDoneCard.test.tsx src/ui/Icon.tsx src/ui/Icon.test.tsx
git commit -m "feat: add the split of done exercises and the card of the ones not done"
```

### Task 8: Dia do calendário e treino encerrado só com o que foi feito

Desenho, item 5, e a regra de que só série de trabalho conta; tela `35`, "Como fica", quadros 1 (o dia como abre) e 2 (o cartão aberto). Leia `DayView.tsx` e `WorkoutDetailScreen.tsx` no HEAD: a leva de correções das análises pode ter mexido neles.

**Files:**

- Modify: `src/features/calendar/DayView.tsx` (`WorkoutBlock`), `src/features/workout/WorkoutDetailScreen.tsx`
- Test: `src/features/calendar/DayView.test.tsx`, `src/features/workout/WorkoutDetailScreen.test.tsx`

**Interfaces:**

- Consumes: `splitDone(exercises): { done: { exercise, position }[]; notDone: { exercise, position, reason }[] }` e `NOTHING_DONE_TEXT` de `src/domain/workouts/doneOnly.ts`, `NotDoneCard({ items, onOpen: (position) => void })` de `src/features/workout/NotDoneCard.tsx` (tarefa 7; leia os dois no HEAD); `WorkoutExerciseBlock` (sem mudança, com `highlighted={false}`, `undoableSkip={false}`, `showSetCount={false}`, como hoje).
- Produces: nada que outra tarefa use.

Regras:

- Vale para treinos encerrados, concluídos ou não, nas duas telas: a visão de dia (`WorkoutBlock` de `DayView`, ramo do treino que não está em andamento) e o "Treino concluído" / "Treino não concluído" (`WorkoutDetailScreen`, que só abre treinos encerrados). A lista de exercícios passa a ser `splitDone(exercises).done`, cada bloco abrindo `` `/workout/${id}/exercise/${position}` `` com a `position` do treino inteiro; depois dela, `NotDoneCard` com `notDone` e o mesmo `onOpen`.
- Sem nenhum exercício feito (nada feito, ou só aquecimento): no lugar da lista, `NOTHING_DONE_TEXT` (`"Nenhum exercício feito."`) em `label` `colors.textMuted` (margem de cima `spacing.md`), e o cartão embaixo dela, para os exercícios continuarem ao alcance (é por eles que se preenche um treino lançado em data passada). Um treino que não pôde ser lido no dia (`workout` `undefined`, erro já em `reportError`) continua sem lista, como hoje, e sem essa linha.
- Não muda: o treino em andamento no dia (título e "Continuar treino"), o resumo do treino em andamento (`WorkoutSummaryScreen`, que não usa `splitDone`), os dias planejados, as faltas, o descanso, o cabeçalho, os horários, as marcas e os botões de cada tela. A tela do exercício continua mostrando todas as séries previstas.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// DayView.test.tsx
it('shows only the done exercises with their done sets, warm-ups included, and the others in a closed card');
// first exercise: its warm-up done and one work set done (50 × 10), the other work set pending → its block
// shows two '50' (warm-up and work), not three; the exercises with nothing done have no block;
// '3 exercícios não feitos' (button, collapsed): Ficha A1 has four exercises (the file's A1_EXERCISES lists three)
it('puts an exercise with only the warm-up done in the card as "só aquecimento"'); // Review Focus 1
// second exercise: only its warm-up done → no 'workout-exercise-…' block for it; open the card → 'só aquecimento'
it('opens a done exercise and a not-done one by their positions in the whole workout'); // Review Focus 4
// only the second exercise done: its block → `/workout/<id>/exercise/1`; open the card, press the first → /exercise/0
it('shows "Nenhum exercício feito." and the card for a workout launched for a past day and not filled');
// Review Focus 4: no 'workout-exercise-…' block; the card lists every exercise as 'não feito'
it('has no card when every exercise is done'); // completed workout
// stay as they are: 'shows a workout in progress with its title and "Continuar treino" only' (Review Focus 5),
// the planned day, the absence and the rest tests
// adjust, keeping what they prove: 'says the times were not informed for a workout created on a past day'
// also expects 'Nenhum exercício feito.'; 'shows a workout that was not concluded with the warning mark' and
// 'shows both workouts of a day with two' have workouts whose only done set is a warm-up: they now show
// 'Nenhum exercício feito.' and the card (assert it where the test looked at exercises)

// WorkoutDetailScreen.test.tsx — incompleteWorkout() has only the warm-up of Leg press 45° done (40 × 10)
it('shows "Nenhum exercício feito." and every exercise in the card when only a warm-up was done'); // Review Focus 1
// no 'workout-exercise-…' block; '4 exercícios não feitos'; open → Leg press 45° 'só aquecimento', the others 'não feito'
it('lists a done exercise with its done warm-up and work sets, and the others in the card');
// incompleteWorkout plus the first work set of Leg press 45° done (60 × 8): its block shows '40' and '60';
// '3 exercícios não feitos'
it('opens a skipped exercise from the card'); // replaces 'opens an exercise to correct its sets, but not a skipped one'
// exercises[2] skipped → open the card → 'pulado' on its row → press → `/workout/<id>/exercise/2`
it('shows "Nenhum exercício feito." for a workout launched for a past day, with every exercise in the card');
// adjust 'shows an incomplete workout with its day, times, exercises and the three ways out': the four names are
// now rows of the card once it is opened (no block, since only a warm-up was done); the ways out stay the same
// adjust 'shows no "N séries" line under the exercises, and no scroll indicator': render completedWorkout, so
// there is a block to look under (incompleteWorkout now has none and the assertion would prove nothing)
// WorkoutSummaryScreen.test.tsx must pass untouched (every exercise and "3 séries: 1 aquec. + 2 trab.").
```

- [ ] **Step 2: Rodar e ver falhar** — Run: `pnpm test src/features/calendar/DayView.test.tsx src/features/workout/WorkoutDetailScreen.test.tsx`. Expected: FAIL (os não feitos ainda aparecem como blocos).

- [ ] **Step 3: Usar `splitDone` e `NotDoneCard` nas duas telas**

- [ ] **Step 4: Rodar e ver passar** — Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm format:check` e `git diff --stat v0.4.0 -- drizzle src/db/schema.ts`. Expected: PASS, e o `diff` vazio.

- [ ] **Step 5: Commit**

```bash
git add src/features/calendar/DayView.tsx src/features/calendar/DayView.test.tsx src/features/workout/WorkoutDetailScreen.tsx src/features/workout/WorkoutDetailScreen.test.tsx
git commit -m "feat: show only what was done in the calendar day and the ended workout"
```

### Task 9: O desenho registra o que o plano decidiu

O desenho é a autoridade, e há "propostas" e silêncios que o plano teve de afiar. Só texto. A linha "Situação" já diz que tudo sai na 1.0.0: não mexa nela. O desenho pode ter mudado desde este plano: leia-o no HEAD e só acrescente linhas, sem reescrever as que estão lá.

**Files:**

- Modify: `docs/superpowers/specs/2026-12-01-ajustes-de-uso-design.md`

- [ ] **Step 1: Atualizar o texto** — no item de cada um, uma linha marcada "(proposta, do plano)": item 2, a chave fica depois de "Começa em", e uma ficha "Ficha A" de uma variação mostra a aba "A" (o rótulo automático), não "1" como a tela 34; item 4, num treino encerrado aberto para correção o "Próximo" nunca pergunta, e a linha "Nenhuma série de trabalho foi feita neste exercício." aparece também no pular do lápis quando o exercício não está feito; item 5, um pulado que teve série de trabalho feita aparece na lista com as séries feitas, sem a marca de pulado; um pulado sem série de trabalho feita é "pulado" no cartão, mesmo com aquecimento feito; as linhas do cartão abrem o exercício, qualquer que seja o motivo; o cartão diz "1 exercício não feito" no singular; e no item 2, uma linha a mais: numa ficha de uma variação só, os avisos ao salvar não citam a variação ("A ficha está sem exercícios.", "Leg press está sem séries.", "Prancha tem um tempo previsto fora do limite."; antes "A variação 1 está sem exercícios." e "…, na variação 1, …"); com duas ou mais, ficam como estão.

- [ ] **Step 2: Conferir** — Run: `pnpm format:check`. Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/specs/2026-12-01-ajustes-de-uso-design.md
git commit -m "docs: record what the plan settled in the usage adjustments"
```

---

## Para a tarefa 20 do plano das análises

Ela roda depois deste plano e não muda; no passo de percorrer à mão (emulador e aparelho, com os dados da 0.4.0), confere também: uma ficha antiga com 30 s mostra `00:30`; uma ficha nova começa com `__:__` e a chave desligada; uma ficha antiga de duas variações abre com a chave ligada; "Dias da semana" → "Descanso em dias" → "Dias da semana" mantém os dias; "10 kg" nas Configurações faz os botões da carga andarem de 10; "Próximo" sem série de trabalho feita pergunta, também com só o aquecimento feito; o dia de um treino não concluído mostra só os exercícios feitos e o cartão dos não feitos, com "só aquecimento" onde for o caso; a tela não apaga com o cronômetro rodando por mais tempo que o desligamento automático do aparelho, e apaga depois de "Parar". O parágrafo "Known gap" do README sai, porque a tarefa 6 daqui foi feita.

---

## Perguntas em aberto para o usuário

Cada linha: o que este plano decidiu, e o que mudaria se a resposta fosse outra.

- **"Descanso padrão" nas Configurações:** continua escrito por extenso ("1 min 30 s"); a lista já vai de 1 a 3 minutos. Se devesse ser `01:30` também, muda uma linha de `src/features/settings/options.ts`.
- **Campo de descanso com a lista aberta:** a borda e o relógio ficam amarelos enquanto a lista está aberta, como o quadro 3 da tela 33. Se não quiser, sai a prop `active`.
- **Lugar da chave "Variação de ficha":** depois de "Quando ela se repete" e de "Começa em" (quando aparece), logo acima da lista. Se devesse ficar antes de "Começa em", troca a ordem em `RoutineForm`.
- **Rótulo da única variação de "Ficha C" com a chave ligada:** "C", o rótulo automático de hoje (a tela 34 desenha "1"). Se devesse ser "1", muda `automaticVariationLabel`, que vale para todos os títulos.
- **"Próximo" num treino encerrado aberto pelo calendário:** nunca pergunta; anda como hoje (um treino encerrado não tem pulo). A pergunta é sobre fazer o treino; num treino que acabou, o "Próximo" é o jeito de percorrer os exercícios para corrigir, e marcar pulado depois do fato reescreveria o que aconteceu. Se devesse perguntar e pular, o treino encerrado ganha o pulo, que hoje não tem.
- **Avisos ao salvar uma ficha de uma variação só:** não citam a variação: "A ficha está sem exercícios." (era "A variação 1 está sem exercícios."), "Leg press está sem séries." (era "Leg press, na variação 1, está sem séries."), "Prancha tem um tempo previsto fora do limite." (era "Prancha, na variação 1, tem um tempo previsto fora do limite."). Com duas ou mais variações ficam como hoje. Se devessem continuar citando a variação, volta só `validate.ts`.
- **Linha "Nenhuma série de trabalho foi feita neste exercício." no lápis:** aparece sempre que o exercício não está feito, também no pular do lápis; com série de trabalho feita, a janela do lápis fica como hoje, sem linha. Se a linha devesse ser só do "Próximo", a janela ganha uma origem.
- **Pulado que teve série de trabalho feita, no dia e no treino encerrado:** aparece na lista com as séries feitas, sem riscar e sem "pulado". Se devesse ir para o cartão como "pulado", muda só `splitDone`.
- **Pulado com só aquecimento feito:** no cartão, o motivo é "pulado" (o pulo vence o "só aquecimento"). Se devesse ser "só aquecimento", troca a ordem dos motivos em `splitDone`.
- **Linha de um exercício pulado no cartão:** abre o exercício, como as outras (hoje um pulado não abre no dia nem no treino encerrado). Se devesse continuar sem abrir, a linha fica sem toque.
- **"Treino concluído" com a mesma regra do dia:** feito como a proposta do desenho, que você aprovou sem responder a este ponto. Se a tela devesse mostrar o treino inteiro, sai o `splitDone` de `WorkoutDetailScreen`.
- **Tela acesa:** só com o cronômetro rodando, também ao corrigir uma série por tempo de um treino encerrado; o tempo digitado à mão não acende. Se devesse ficar acesa durante todo o treino, o gancho passa a olhar o treino em andamento.

## Contradições e lacunas encontradas nos desenhos

- Tela 35, opção A (fileira de cima): "Tocar no nome da ficha abre o treino inteiro, com tudo o que estava previsto"; o desenho, item 5, propõe que o "Treino concluído" siga a mesma regra do dia. Vale o desenho (a fileira de cima não foi a escolhida).
- Tela 35, "Como fica", quadro 1: o Agachamento aparece só com as três de trabalho porque o aquecimento não foi feito; com a regra nova, um aquecimento feito num exercício feito aparece junto. O desenho escrito vence a tela, que não mostra esse caso.
- Desenho, item 4: "A janela é a mesma do 'Pular exercício' do lápis ... com a linha 'Nenhuma série de trabalho foi feita neste exercício.'"; a janela do lápis hoje não tem linha nenhuma. Decidido acima.
- Desenho, item 5: "Tocar num deles abre o exercício, como hoje"; hoje um exercício pulado não abre no dia nem no treino encerrado (`undoableSkip={false}` o deixa sem toque). Decidido acima.
- Desenho, item 5: "O botão ... não aparece quando todos os exercícios têm série feita"; pela regra nova, vale "quando todos os exercícios estão feitos" (com série de trabalho feita): um exercício só com aquecimento leva o cartão.
- Desenho, item 5: não diz o que fazer com um exercício pulado que teve série de trabalho feita (o lápis deixa pular com série feita), nem qual motivo vence num pulado com aquecimento feito. Decidido acima.
- Desenho, item 4: não diz o que o "Próximo" faz num treino encerrado aberto para correção. Decidido acima.
- Tela 34, quadros B: "Ficha A" de uma variação com a aba e o nome "1"; o app escreve "A" (rótulo automático de "Ficha X" com uma variação). Vale o app.
- Tela 34, quadros B: desenhados para "Nova ficha" sem o campo "Começa em", que o app mostra numa ficha nunca usada. A chave vai depois dele.
- Tela 35, quadro 2: o fundo do cartão aberto é `#0B0C0D`, que não está em `tokens.ts`; o plano usa `colors.surface0` (`#0E0F10`). O botão recolhido não tem fundo.
- Tela 33, segunda fileira: o campo tem 44 de altura; o app usa 48, a altura do campo "Nome" ao lado, e fica com 48.
- Tela 33, quadro 3: a lista da tela tem só os cinco tempos e o título; a do app tem também o botão "Cancelar" embaixo, como toda `OptionSheet`. Fica o "Cancelar".
