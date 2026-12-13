# AGENTS.md

Context for coding agents working on fit-track. This file is the technical half. The other half is `docs/superpowers/AGENTS.md`, in a private repository; read it right after this one.

## Two repositories

- **`fit-track`** (this one, public): the app. Code, tests, migrations, scripts, `README.md` and this file.
- **`fit-track-docs`** (private): the design documents, the mockups of every screen, the implementation plans, the audits and research, every product decision, the next task, the version on each phone and how the user works. Every idea is built and recorded there.
- `fit-track-docs` is cloned **inside** this repository, at `docs/superpowers/`, and this repository git-ignores that folder. A path written as `docs/superpowers/…` therefore works from this root and lands in the private repository.
- If `docs/superpowers/` is missing, clone it: `git clone https://github.com/pleaobraga/fit-track-docs.git docs/superpowers`. Without access to it, stop and ask the user before changing any visible behaviour: the reasons for what the app does are there, not here.
- Two repositories, two histories. `git` run inside `docs/superpowers/` acts on the private one; anywhere else it acts on this one. A piece of work that changes code and records a decision is two commits and two pushes.
- **Nothing from the private repository is copied here.** No design text, no words of the user, no mockup, no plan, no state of the work: not in files, not in code comments, not in commit messages, not in pull requests. Commit messages here say what changed in the code.
- Record a decision, a plan, an idea or the state of the work in `fit-track-docs`, never in this file. Change this file only when something technical changes: the layout of the code, a command, a hard rule.

## What this is

An Android app, written in Expo / React Native and TypeScript, for logging weight-training workouts.
It has routines with variations, warm-up and work sets, and a load and reps (or a time) for every set.
It also does scheduling and a calendar, places (gyms) with machine settings, and analyses.
All data is stored on the phone in SQLite, through Drizzle.
There is a single user, who uses the app every day on a Samsung S23 and also installs each version on a second phone.

The current release is `v1.10.0` (versionCode 21). See "Releases" in `README.md` for what each release added.

## Before you touch code

- **Read `docs/superpowers/AGENTS.md`.** It has the next task, what is already decided and how the user wants the work done (mockups before any visible change, branches, when to push, tag and install).
- **Other agents may be working at the same time.** Run `git status`, `git log --all --oneline -20` and `git worktree list` first, here and in `docs/superpowers/`. Do not overwrite, rebase or merge someone else's branch or worktree without asking the user.
- **There is local working state that is not in git.** `.superpowers/` (git-ignored) holds the execution logs, the handoff note and helper tools:
  - `.superpowers/sdd/RETOMAR.md`: the handoff note. Its top section is the latest state.
  - `.superpowers/sdd/<date>-<part>/progress.md`: what was asked and decided, task by task.
  - `.superpowers/tools/`: emulator helpers (`adbx.sh`, `tapt.sh`, `dbsnap.sh`, `render-mockup.sh`, `seed-emulator/`).
- **Never "fix" product decisions on your own.** Every visible behaviour was decided by the user. If code and design seem to disagree, check the design documents in `docs/superpowers/specs/`, then ask.
- The history of this repository was rewritten on 09/12/2026 to take the documentation out of it. A clone or worktree from before that day has other commit identifiers: do not merge or push from it; clone again.

## Hard rules

- **The phone holds real workout data.** Every new version must install over the old one without losing anything:
  - Sign with the same release key. It lives outside the repo, in `~/.fit-track/` and `~/.gradle/gradle.properties`. Never print it and never commit it.
  - Never uninstall the app on a phone.
  - To change the schema, add a **new** migration under `drizzle/`. Never edit or rename one that was released. See "Database migrations" in `README.md`.
- **This is a public repository.** Do not commit:
  - personal data, real workout data, IP addresses or e-mail addresses;
  - keys or keystores;
  - APKs, `dist/`, `android/` or `.superpowers/`.
  - anything from the private documentation repository (see "Two repositories"): design text, the user's words, mockups, plans, the state of the work.

  Commits use the GitHub noreply address that is set in the repository's local git config.

- **Keep `README.md` current.** Every change that adds or changes a feature, a command, a requirement or a release updates the README in the same branch: "What it does", the "Releases" table and the screenshot in `docs/readme/` (captured on the emulator with invented data only).
- **Never use `--no-verify`.** The pre-commit hook runs `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`, and all four must be clean.
- **Shut the emulator down before running the tests and before every commit** (the hook runs the full suite): with it on, tests hit the 5 s timeout. `adb -s emulator-5554 emu kill`; start it again afterwards with `bash scripts/emulator.sh` and `bash scripts/emulator-s23-screen.sh`. Do the emulator checks first, then shut it down, test and commit.
- **Nothing sits over the Android navigation buttons.** Every sheet or dialog anchored to the bottom adds the bottom inset (`SafeAreaInsetsContext`) to its own bottom padding, as `OptionSheet` and `ConfirmDialog` do. Check on the emulator with 3-button navigation turned on, which is what the user uses.
- **No visible scroll bar on any screen.** Use `showsVerticalScrollIndicator={false}` (or the horizontal one) on everything that scrolls.
- **Time formatting rules:**
  - Never use `"cerca de"` before time estimates anywhere in the app — show only the clean time (`49 min`, `23 min`, `50 min`).
  - Never write `~` before a time either (`41 min`, not `~41 min`), even where an older mockup draws it.
  - Always separate start/end time ranges with an en-dash via `formatTimeRange` (`HH:MM – HH:MM`), never `"a"`.
- **Target screen:** 360 × 699 dp of room for the app (the S23). The emulator AVD `fit-track-s23` is set to the same room by `scripts/emulator-s23-screen.sh`. Layouts must fit there; check them there.
- Touch targets are at least 48 dp. Buttons whose screen or meaning changes under the finger ignore touches for 500 ms after the change. This guards against double taps; see `ACTION_CHANGE_GUARD_MS` and `footClock` in `src/features/workout/useFootGuard.ts`.

## Layout of the code

- `app/`: expo-router routes, kept thin. The screens live in `src/features/`.
- `src/features/<area>/`: screens and hooks by area: `workout`, `routines`, `exercises`, `calendar`, `analysis`, `places`, `settings`, `today`. Since the advanced set techniques (`1.8.0`): `techniques` (the parts strip and its scroll layout, the short-pause clock, the technique sheet and line, the planned parts) and `groups` (the group frame, tag, sheets and the shared group rows of the exercise lists). Since the Garmin integration (`1.9.0`): `body`, the Saúde tab (recovery, sleep, last workout and calories sections, the history of each number, the whole night and their charts). The tab is a seventh tab, shown only while a Garmin key is stored. Since the computer link (`1.10.0`): `computer`, "Configurações › Ligar ao computador" (route `app/ligar.tsx`, also opened by the QR link `fittrack://ligar?s=<room>`): `Sender` speaks the channel protocol of `src/domain/computer/protocol.ts`, with the meeting point, the react-native-webrtc peer and the database copy injected, so it is tested without a network. The data identity and the time of the last send live in `settings` (`src/db/repositories/computer.ts`).
- `src/domain/`: pure logic, such as loads and load types, measures and time formatting, last time, progress and titles. It is heavily unit-tested. `src/domain/techniques/` holds the technique catalogue, its JSON codec, the operations on parts and extras, the prefill of a part and the shared sub-columns of the loads tables; `src/domain/routines/groups.ts` and `src/domain/workouts/groupRounds.ts` hold the exercise groups and their rounds. `src/domain/garmin/` holds the watch rules: the FIT reader, the heart-rate samples codec, the link between activities and workouts, the set bands, the history and night texts.
- `src/db/`: the Drizzle schema and the repositories.
- `src/garmin/`: the Garmin side that touches the outside: the read-only HTTP client (at most one request a second), the key in `expo-secure-store`, the sync and the hooks that read the Garmin state. With no key stored, nothing here runs and no request is made.
- `src/ui/`: shared components (`AppText`, `Icon`, `OptionSheet`, `Tag`, …). `FitFirst` draws the longest of several forms of a text that fits its room (measured off screen); with a `style` of its own it does not take `flex: 1`, and `onNoneFits(rowWidth)` tells when no form fits.
- `src/theme/`: `themes.ts` (Ocean and Classic palettes), `ThemeProvider.tsx` (`useTheme`, `useColors`, `useThemedStyles`), `tokens.ts` (default palette, spacing, radius and typography), and `fonts.ts`. Use live theme hooks (`useColors` / `useThemedStyles`), never raw values or module-level static `colors` in UI components.
- `drizzle/`: the migrations.
- `web/`: the site that shows a phone's data on a computer (pnpm workspace package `fit-track-web`, published at `fit-track.pleaobraga.com`). It imports the app's code through the `@/` alias (`expo-crypto` is aliased to a browser shim); its own files use `@web/`. `web/src/data/` opens a copy with sql.js and keeps one user per phone identity in IndexedDB (Dexie); `web/src/link/` receives a copy over WebRTC; `web/src/app/` and `web/src/pages/` are the screens (the analyses in `web/src/pages/analysis/`, their period in the address by `usePeriod`); the site is laid out for windows from 1024 px (`lg`) up, and below that `SmallScreen` is all it shows; `web/worker/` is the Cloudflare Worker that only holds the short-lived handshake rooms (`wrangler.jsonc` at the root). Never run `wrangler deploy` by hand: the `deploy` job of `.github/workflows/ci.yml` publishes it on a push to `main` that passes the checks. The phone reaches the meeting point only at the constant `SITE_ORIGIN`, never at an address read from a QR. Tests: Vitest in Node and jsdom (`pnpm test` runs them), the Storybook stories in Chromium (`test:stories`) and Playwright (`test:e2e`), all with invented data.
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

Every UI component reads colours through `useColors()` and `useThemedStyles(createStyles)` from `src/theme/ThemeProvider.tsx` so switching themes repaints the whole app immediately without restarting. Filled buttons/badges must use `accentFill`/`onAccent`, `warmupFill`/`onWarmup`, `warmupSetFill`/`onWarmupSet`, or `workSetFill`/`onWorkSet` for contrast in both themes; set-specific components (`MiniPlates`, `Plate`, `PlateBar`, `SetCard`, `LogSetFoot`, `ExerciseDoneCard`, `SetCountText`, `PlannedSetRow`, `PlannedSetsScreen`) use `warmupSet*`/`workSet*`, while non-set highlights (chart lines, analysis bars, tabs, chips, carets, borders) use `accent`/`warmup`. A workout in progress (status tag and card rail on the Treinos screen, mockup `138`) uses its own `live` / `liveSurface` / `liveLine` tokens, yellow in both themes.

## The set screen (the most used screen, changed in 1.3.1 and refined in mockup 74)

`src/features/workout/LogSetScreen.tsx` is laid out like this (mockups 69, 71 and 74):

- The header has "‹ Resumo" (spoken "Resumo do treino") and the pause button. This top bar belongs to the workout; buttons about the exercise (the ••• menu) stay beside its name. The pause icon is a filled two-bar icon in `src/ui/PauseIcon.tsx`.
- Next come the exercise name and the ••• menu, then the muscle-group tag and the set count.
- Then the dumbbell bar (`PlateBar`) with its table.
- Then the set card (`SetCard`, `SetValue`, `LoadTypeLine`):
  - The header pairs the set ordinal with a recessed `Segmented` control (`surface0` track, `surface2` selected pill with coloured text) so it does not compete with the filled foot button.
  - Below it sit two symmetrical recessed tactile blocks (`surface0` + `line1`, `radius.lg`) for load and reps/time, with no dotted underline, no step buttons, and tactile `pressed` feedback across the whole upper body.
  - Each block has a micro-header (`CARGA` / `REPS` / `TEMPO` on the left; unit or diff on the right, keeping `kg` / `min` beside the digits when a diff is shown), the 46 pt number, a balanced subline (`42,6 kg no total` in the set-kind colour for per-side loads above zero, else `quilos` / `repetições` / `minutos`), and a hairline-separated full-width footer button (`cada lado ⌄` / `peso total ⌄` and `reps ⌄` / `tempo ⌄`, reaching 44 dp touch height via `hitSlop`).
- The foot has a single button (`LogSetFoot`).

Tapping a number replaces the whole screen with `ValueEditScreen`:

- The "‹" back arrow and the hardware back both discard what was typed.
- Step buttons say their step ("− 2,5 kg", "+ 1", "− 5 s").
- The `NumberPad` sits at the bottom, and OK stores the value.

Moving between exercises is done from the ••• menu (`exerciseMenu.ts`). "Exercício anterior" and "Próximo exercício" sit at the end of it, in the accent colour.

Since `1.8.0` (released as `v1.8.0` on 09/12/2026) the screen also carries the advanced set techniques:

- The ••• menu has "Técnica da série" (a yellow flame) for a work set by repetitions; "Ajustes do aparelho" has an aqua icon (`239`).
- A set in parts shows the technique line (name, ways, the pause chip) and the parts strip (`PartsStrip`): chips keep their whole number and the strip scrolls with the "‹ N" / "N ›" marks of the dumbbell bar (`241`). The foot concludes one part at a time; between parts the short pause takes the place of the numbers (`PauseClock`), with "Pular a pausa" in the foot.
- A part with no number to show turns the foot into "Digitar a carga" / "Digitar as repetições" and outlines the empty block (`240`). A part's difference sits under its number and compares only with the same part last time (`241`).
- Inside a group the group tag sits beside the muscle group, the foot has a second line with what comes next, and the screen moves to the next exercise of the round by itself (`231`).
- A done set open to be corrected shows a red X on its plate in the bar; the "Remover série" button under the card is gone (`242`).
