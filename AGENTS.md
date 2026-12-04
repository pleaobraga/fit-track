# AGENTS.md

Context for coding agents working on fit-track. Read this first, then the files it points to.

## What this is

An Android app, written in Expo / React Native and TypeScript, for logging weight-training workouts.
It has routines with variations, warm-up and work sets, and a load and reps (or a time) for every set.
It also does scheduling and a calendar, places (gyms) with machine settings, and analyses.
All data is stored on the phone in SQLite, through Drizzle.
There is a single user, who uses the app every day on a Samsung S23. A second phone, a Redmi, is behind on versions.

The current release is `v1.3.2` (versionCode 12). See "Project status" in `README.md` for what each release added.

## Before you touch code

- **Other agents may be working at the same time.** Run `git status`, `git log --all --oneline -20` and `git worktree list` first. Do not overwrite, rebase or merge someone else's branch or worktree without asking the user.
- **There is local working state that is not in git.** `.superpowers/` (git-ignored) holds the execution logs, the handoff note and helper tools:
  - `.superpowers/sdd/RETOMAR.md`: the handoff note. Its top section is the latest state.
  - `.superpowers/sdd/<date>-<part>/progress.md`: what was asked and decided, task by task.
  - `.superpowers/tools/`: emulator helpers (`adbx.sh`, `tapt.sh`, `dbsnap.sh`, `render-mockup.sh`, `seed-emulator/`).
- **Never "fix" product decisions on your own.** Every visible behaviour was decided by the user. If code and design seem to disagree, check the design documents (next section), then ask.

## Next task

- **Visual QA & review of the full-app UI/UX redesign (`docs/superpowers/specs/telas/76`–`127`) on branch `feat/ui-ux-redesign`:**
  - All shared UI primitives (`src/ui/`, `src/theme/`), all 6 flows (`76`–`104`), and post-QA refinements (`105`–`127`: compact filter chips, in-place set-kind toggle, summary edit bar, 2-plate dumbbell in `PlateBar`, live `HH:MM` pause timer pill, `106` paused footer `▶ Continuar treino` + `⏱ HH:MM`, scrollable summary top card, Calendar Day/Week variation tags & `108`/`109` stat blocks, `112` dedicated set-kind colors with white ink leaving Análises untouched, `113`/`116`/`117` 6-tab bottom bar `Treinos`/`Agenda`/`Fichas`/`Exerc.`/`Análises`/`Config.` with custom weightlifter bust icon, Dumbbell on `Exerc.` and gear `Settings` on `Config.`, `114` Exercise form simplified to Name + Muscle Group with both `Peso total ⌄` and `Repetições ⌄ / Tempo ⌄` selectors in `PlannedSetsScreen`, `119`/`122` Treinos title with today's date alone above the card across all states, `▶ Em andamento` pill above the title line, `✓ Feito` / `✕ Não fui hoje` pills inside cards, `WorkoutCard` done-today time ordered duration then interval with `16 dp` gap and no comma, `123 · Option 2` neutral `textMuted` calendar icon in `StartRow`, `124 · Option 1` redesigned `AbsenceCard` with `✕ Não fui hoje` pill, `Passou para o próximo dia` strip and `↺ Desfazer falta` footer, `126 · Option 4` app icon updated to Oceano `#07131A` background + `#38BDF8` ring + `#F2B824` dumbbell with matching adaptive/splash background in `app.json`, global removal of `"cerca de"` on all time estimates, global stat-block icon-beside-value layout, global `RoutineTitle` variation tags with no comma across all screens, global `formatTimeRange` `HH:MM – HH:MM` separator, `WorkoutDetailScreen` duration showing only actual time done without `"de X"`, and `120` tighter SetCard spacing applied only when `✕ Remover série` is visible with compact `48 dp` `Salvar correção` button and original `~32 dp` gap otherwise) are implemented on `feat/ui-ux-redesign` with `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test` passing.
  - Visually verify the latest refinements on the `fit-track-s23` emulator (`360 × 699 dp`) and phone in both **Oceano** and **Clássico** themes (backing up and restoring `dist/fit-track-1.3.2.apk` around any `x86_64` emulator build), adjust any visual details the user spots, and wait for user approval before merging to `main` or cutting a release.

## Where the decisions live

- `docs/superpowers/specs/2026-11-30-fit-track-design.md`: the original behaviour rules.
- `docs/superpowers/specs/2026-12-02-ajustes-depois-da-1.0-design.md`: every change since 1.0.
  - Each rule is marked as _decidido_ (said by the user) or _proposta_ (filled in by an agent, still open to the user).
  - When two lines disagree, the newer one wins. Superseded lines say so.
- `docs/superpowers/specs/telas/`: the mockups, as HTML at the real dp sizes plus a PNG of each. `telas/README.md` lists every mockup and what was decided about it.
- `docs/superpowers/plans/`: the implementation plans of the deliveries and parts.
  - Part 5 (places screen and routine per place, `1.4.0`) is planned but **on hold until the user says to start**.
  - **Workout flow UI/UX redesign (`telas/76`–`84`)** is **fully decided** (all 6 screens approved before implementation):
    - Tela 1 · Hoje (`76`): **decided** (main card **B2**, "Outras fichas" **v3 option 3** with routine icon).
    - Tela 2 · Conferir o treino (`77`): **decided** (**A1** — full-width `Local` selector, split `N exercícios | ~X min` bar, real `MiniPlates` dumbbells, direct `⇄` / `✕` buttons).
    - Tela 3 · Registrar série (`78`): **decided** (**2B+** pill `|| Pausar` + boxed `•••` + mini-card `PlateBar`, approved `SetCard` from `74`, and **D2+** centered `ExerciseDoneCard` with colored warm-up/work tags).
    - Tela 4 · Editar valor (`79`): **decided** (**3+** — context header, full-width display without date after diff, wide `− / +` bar above tactile `NumberPad`).
    - Tela 5 · Resumo do treino (`80`, refined in `82`): **decided** (**1C + D2 with `77` dumbbells & set counts** — top panel with `Local` + 3 separate blocks with icons next to `Início`, `Tempo`, `Descanso`; exercise cards collapsed by default with `77`-style 19×12 lying-down dumbbells filled/outlined/halo + set count text + `Cargas ⌄` pill expanding load/reps tables in place).
    - Tela 6 · Treino encerrado (`81`, refined in `82` & `83`; `84` discarded): **decided** (**83 Option 1 + D2 with `77` dumbbells & set counts** — mirrors Tela 5 with `•••` button in top-right opening `OptionSheet` for `Ajustar horário`, `Trocar local`, and `Excluir treino` (removed from screen bottom); `✓ Feito` badge next to `B1` in card header; 1C panel with editable `Horário` and `Ver análise deste treino ›` in card footer; expandable exercise cards with `77` dumbbells + set count; polished `NotDoneCard`).
  - **Routines flow UI/UX redesign (`telas/85`–`92`)** is **fully decided** (all 4 screens + global filter chip style approved before implementation):
    - **Global `Chip` / `ChipStrip` filter style (`89`)**: **decided** — inactive pills use `surface0` + `line1` border; selected pill uses tinted `accentTile` background + `accent` border + `accent` semi-bold text (replaces solid `accentFill` so filters do not compete with primary CTAs).
    - Tela 1 · Lista de fichas (`85`, refined in `86`): **decided** (**Option 1+** — routine icon tile in `surface0`, wide title with no chevron, variation chips only when > 1 variation (nothing shown for single-variation routines), muscle group tags, `surface0` recurrence footer with colored icon and no "Editar" label, polished `Fichas arquivadas` row).
    - Tela 2 · Nova / Editar ficha (`87`, confirmed in `88`): **decided** (**Option 2** — two tabs `Detalhes` | `Exercícios (N)`, preserving `•••` menu when editing existing routines; 3 tactile cards in `Detalhes`; in `Exercícios`, variation bar hidden when `Variação de ficha` is OFF, exercise cards with `77`-style 19×12 dumbbells + set count, **keeping swipe-to-remove (`Tirar`)**).
    - Tela 3 · Escolher exercícios (`89`): **decided** (**Option 1** — tactile `surface1` cards with `accentTile` + `accent` highlight when checked, muted `Na ficha` pill for excluded items, new tinted filter chips, selected count badge in header).
    - Tela 4 · Séries previstas (`90`–`92`): **decided** (**`92 · 2C`** — `✓ Pronto` moved to top-right like `✓ Salvar`; single unified `surface1` panel with fixed header `SÉRIE | Peso total ⌄ | REPS`, scrollable rows with calm tinted `Aquec.`/`Trab.` badges + `surface0` inputs + `✕`, and `+ Aquecimento` / `+ Trabalho` permanently pinned in the panel's `surface0` footer).
  - **Exercises flow UI/UX redesign (`telas/93`–`94`)** is **fully decided**:
    - Tela 1 · Lista de exercícios (`93`): **decided** (**Option 1** — `surface0` search, global `89` tinted filter chips, `surface1` + `line1` exercise cards without chevron, group tag on right, calendar icon + last-done date, polished `Exercícios arquivados` row).
    - Tela 2 · Novo / Editar exercício (`94`): **decided** (**Option 2** — Card 1 groups `Nome` + `Grupo muscular` with `89` tinted chips and dashed `+ Outro`; Card 2 groups `Como se mede` + `Tipo de carga` in recessed `Segmented` controls; `UsedInNote` in `surface0` + `line1` with info icon when editing).
  - **Settings UI/UX redesign (`telas/95`)** is **fully decided**:
    - Configurações (`95`): **decided** (**Option 1** — grouped `surface1` + `line1` cards with colored icon tiles for `Treino`, `Aparência` (Theme opening sheet as today), and `Sobre` (`Copiar` on error log), plus `surface0` + `line1` local-data notice).
  - **Analysis flow UI/UX redesign (`telas/96`–`100`)** is **fully decided**:
    - Tela 1 · Aba Treinos (`96`): **decided** (**Option 2** — recessed 4-tab `Segmented`, global `89` tinted filter chips, workouts grouped by month inside unified `surface1` + `line1` cards with hairline dividers and `surface0` date badges).
    - Tela 2 · Análise do treino (`97`): **decided** (**Option 1** — summary card mirroring `83` with `✓ Feito`, `Duração` & `Trabalho total` recessed blocks with colored icons, `Ver as séries deste treino ›` in card footer, and rounded progress bars on `surface0` tracks inside `surface1` cards).
    - Tela 3 · Aba Exercícios e Evolução (`98`): **decided** (Exercises tab aligned with `93`; Evolution with recessed `Segmented` for mode/period, `89` place chips, `MAIOR CARGA` & `TRABALHO TOTAL` inside `surface1` cards, workouts list with position chips, and unified `surface1` `Números` table).
    - Tela 4 · Aba Semana (`99`, refined in `100`): **decided** (**`100` Option 2** — tactile week selector card, 2 summary cards with colored icons, and `POR GRUPO MUSCULAR` inside a `surface1` card with rounded `surface0`-track bars, 12 dp vertical padding per row, and subtle `line1` dividers).
    - Tela 5 · Aba Simulador (`99`): **decided** (load-last-session card with icon, color-coded combination badges/bars on `surface0` tracks, recessed `surface0` input blocks, bolt-icon verdict box, and dashed `+ Adicionar combinação` button).
  - **Calendar flow UI/UX redesign (`telas/101`–`104`)** is **fully decided**:
    - Top chrome (`101`–`102`): **decided** — recessed `Dia | Semana | Mês` `Segmented` + tactile `surface1` period bar with `surface0` arrow buttons (matching `99`/`100`).
    - Visão Mês (`102`, refined in `104`): **decided** — keeps the crisp transparent dark grid, `surface1` today highlight, original `DayMark` badges and legend, adding the uppercase `SEG–DOM` header strip on `surface1` (`104`).
    - Visão Semana (`102`): **decided** (**Option 1** — keeps dark transparent rows with `surface1` today row, original `DayMark` badges, and existing `BatteryCharging` rest icon, replacing the left date column with recessed `surface0` date squares highlighted in `accentTile` + `accent` for today).
    - Visão Dia (`103`): **decided** — inherits approved components across all 4 states (done workout mirrors `83` + `82`; planned today uses `76 B2`; planned future uses `76`/`77` summary card + `77` dumbbell exercise cards; absence card with `Desfazer falta`; rest card preserving `BatteryCharging` icon; dashed `+ Lançar treino neste dia` on past empty/absence days).

## How the user works (keep to it)

- The user decides by looking at mockups side by side, one screen at a time.
  - For any visible change, draw it first as a new numbered mockup in `docs/superpowers/specs/telas/`. Put the options side by side, numbered, then wait for the choice.
  - When the user asks for an adjustment to a mockup, make a **new** mockup with the before and after next to each other. Never overwrite a mockup the user has already seen.
- Write each decision into the design document as soon as it is made, quoting the user, and mark it _decidido_ or _proposta_.
- Always update `AGENTS.md` after completing approved tasks so future agents have up-to-date context.
- Visible app text is Brazilian Portuguese, exactly as decided. Code, comments, commit messages and these docs are in English.
- Releases are tagged only when the user says so.
- Library choices: start from the most established option, and show a table of age, usage and risk before switching.

## Hard rules

- **The phone holds real workout data.** Every new version must install over the old one without losing anything:
  - Sign with the same release key. It lives outside the repo, in `~/.fit-track/` and `~/.gradle/gradle.properties`. Never print it and never commit it.
  - Never uninstall the app on a phone.
  - To change the schema, add a **new** migration under `drizzle/`. Never edit or rename one that was released. See "Database migrations" in `README.md`.
- **This is a public repository.** Do not commit:
  - personal data, real workout data, IP addresses or e-mail addresses;
  - keys or keystores;
  - APKs, `dist/`, `android/` or `.superpowers/`.

  Commits use the GitHub noreply address that is set in the repository's local git config.

- **Never use `--no-verify`.** The pre-commit hook runs `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`, and all four must be clean.
- **No visible scroll bar on any screen.** Use `showsVerticalScrollIndicator={false}` (or the horizontal one) on everything that scrolls.
- **Time formatting rules (decided by the user):**
  - Never use `"cerca de"` before time estimates anywhere in the app — show only the clean time (`49 min`, `23 min`, `50 min`).
  - Always separate start/end time ranges with an en-dash via `formatTimeRange` (`HH:MM – HH:MM`), never `"a"`.
- **Target screen:** 360 × 699 dp of room for the app (the S23). The emulator AVD `fit-track-s23` is set to the same room by `scripts/emulator-s23-screen.sh`. Layouts must fit there; check them there.
- Touch targets are at least 48 dp. Buttons whose screen or meaning changes under the finger ignore touches for 500 ms after the change. This guards against double taps; see `ACTION_CHANGE_GUARD_MS` and `footClock` in `src/features/workout/useFootGuard.ts`.

## Layout of the code

- `app/`: expo-router routes, kept thin. The screens live in `src/features/`.
- `src/features/<area>/`: screens and hooks by area: `workout`, `routines`, `exercises`, `calendar`, `analysis`, `places`, `settings`, `today`.
- `src/domain/`: pure logic, such as loads and load types, measures and time formatting, last time, progress and titles. It is heavily unit-tested.
- `src/db/`: the Drizzle schema and the repositories.
- `src/ui/`: shared components (`AppText`, `Icon`, `OptionSheet`, `Tag`, …).
- `src/theme/`: `themes.ts` (Ocean and Classic palettes), `ThemeProvider.tsx` (`useTheme`, `useColors`, `useThemedStyles`), `tokens.ts` (default palette, spacing, radius and typography), and `fonts.ts`. Use live theme hooks (`useColors` / `useThemedStyles`), never raw values or module-level static `colors` in UI components.
- `drizzle/`: the migrations.
- `scripts/`: `check-env.sh`, `build-apk.sh`, `install-apk.sh <ip:port>`, `emulator.sh`, `emulator-s23-screen.sh`.

## Commands

```bash
pnpm install
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test   # what the hook runs
bash scripts/build-apk.sh                       # release APK into dist/fit-track-<version>.apk (arm64)
FITTRACK_ARCHS=x86_64 bash scripts/build-apk.sh # APK for the emulator
bash scripts/emulator.sh                        # start the emulator (AVD fit-track-s23)
bash scripts/install-apk.sh <ip:port>           # install on a phone over wireless debugging (adb install -r)
```

The emulator build writes the same file name as the release build, `dist/fit-track-<version>.apk`. Before building it, copy the phone APK of that version somewhere safe, and put it back afterwards.

To install on a phone, the user provides the wireless-debugging address. Do not scan the network for it.

## Themes (mockups 75 & 112)

The app supports live theme switching from **Configurações → Aparência → Tema**, saved under the `theme` key of the existing `settings` table (no database migration):

- **Oceano** (`ocean`, default): deep navy surfaces (`#07131A` / `#10232E` / `#0A1922`), ocean-blue general accent (`#38BDF8`, filled buttons `#0284C7` with `#FFFFFF` ink) and aqua-turquoise secondary accent (`#5EEAD4`, filled `#0F766E` with `#FFFFFF` ink). Dedicated set-kind tokens (`112 · Option 1`, applied **only** where sets are defined or displayed, leaving **Análises**, tabs, chips and general buttons untouched): warm-up sets use ocean blue (`warmupSet: '#38BDF8'`, `warmupSetFill: '#0284C7'`, `onWarmupSet: '#FFFFFF'`, `warmupSetTile: '#0E3145'`) and work sets use classic yellow (`workSet: '#F2B824'`, `workSetFill: '#F2B824'`, `onWorkSet: '#FFFFFF'`, `workSetTile: '#2E250B'`).
- **Clássico** (`classic`): the original black (`#000000`), yellow (`#F2B824`) and blue (`#5B9BF0`) palette, preserved as a selectable option (with `warmupSet: '#5B9BF0'` / `onWarmupSet: '#000000'` and `workSet: '#F2B824'` / `onWorkSet: '#000000'`).

Every UI component reads colours through `useColors()` and `useThemedStyles(createStyles)` from `src/theme/ThemeProvider.tsx` so switching themes repaints the whole app immediately without restarting. Filled buttons/badges must use `accentFill`/`onAccent`, `warmupFill`/`onWarmup`, `warmupSetFill`/`onWarmupSet`, or `workSetFill`/`onWorkSet` for contrast in both themes; set-specific components (`MiniPlates`, `Plate`, `PlateBar`, `SetCard`, `LogSetFoot`, `ExerciseDoneCard`, `SetCountText`, `PlannedSetRow`, `PlannedSetsScreen`) use `warmupSet*`/`workSet*`, while non-set highlights (chart lines, analysis bars, tabs, chips, carets, borders) use `accent`/`warmup`.

## The set screen (the most used screen, changed in 1.3.1 and refined in mockup 74)

`src/features/workout/LogSetScreen.tsx` is laid out like this (mockups 69, 71 and 74):

- The header has "‹ Resumo do treino" and the pause button. The pause icon is a filled two-bar icon in `src/ui/PauseIcon.tsx`.
- Next come the exercise name and the ••• menu, then the muscle-group tag and the set count.
- Then the dumbbell bar (`PlateBar`) with its table.
- Then the set card (`SetCard`, `SetValue`, `LoadTypeLine`):
  - The header pairs the set ordinal with a recessed `Segmented` control (`surface0` track, `surface2` selected pill with coloured text) so it does not compete with the filled foot button.
  - Below it sit two symmetrical recessed tactile blocks (`surface0` + `line1`, `radius.lg`) for load and reps/time, with no dotted underline, no step buttons, and tactile `pressed` feedback across the whole upper body.
  - Each block has a micro-header (`CARGA` / `REPS` / `TEMPO` on the left; unit or diff on the right, keeping `kg` / `min` beside the digits when a diff is shown), the 46 pt number, a balanced subline (`42,6 kg no total` in the set-kind colour for per-side loads above zero, else `quilos` / `repetições` / `minutos`), and a hairline-separated full-width footer button (`cada lado ⌄` / `peso total ⌄` and `reps ⌄` / `tempo ⌄`, reaching 44 dp touch height via `hitSlop`).
- The foot has a single button (`LogSetFoot`).

Tapping a number replaces the whole screen with `ValueEditScreen`:

- The "‹" back arrow and the hardware back both discard what was typed.
- Step buttons say their step ("−2,5", "+1", "−5 s").
- The `NumberPad` sits at the bottom, and OK stores the value.

Moving between exercises is done from the ••• menu (`exerciseMenu.ts`). "Exercício anterior" and "Próximo exercício" sit at the end of it, in the accent colour.
