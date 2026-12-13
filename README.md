# fit-track

An Android app for logging weight-training workouts: routines with variations, warm-up and work sets, and the load and reps (or the time) of every set. Everything is stored on the phone itself, with no account and no cloud. The app goes online only for two optional things: the read-only link with a Garmin watch, and sending a copy of its data to a computer. The interface is in Brazilian Portuguese.

![The workouts tab, the set screen, the week analysis and the health tab](docs/readme/screens.png)

## What it does

- **Routines** ("Fichas"): exercises with planned warm-up and work sets, loads and reps or times, variations of a routine (A1, A2…) and a weekly schedule.
- **Workouts** ("Treinos"): today's routine, ready to start. Each exercise has a set screen with the dumbbells of every set and the last time's loads beside today's. There is one big button for the next step, a number pad for loads and reps, a stopwatch for timed sets and a rest clock. Exercises can be swapped, skipped or added during the workout.
- **Load types**: "peso total" or "cada lado" (the weight of one side, counted twice in the work).
- **Advanced techniques**: a set in parts (drop set, rest-pause, myo-reps, cluster, strip set, mechanical drop set, série 21), done part by part with a short pause counted down between parts. Extras at the end of a set (partials, forced, cheated and negative reps, an isometric hold). Ways of doing each rep (cadence, peak contraction, slow negative, pause, super slow).
- **Groups**: exercises joined as a bi-set, superset, tri-set, giant set, circuit or pre/post-exhaustion, done round by round.
- **Places** ("Locais"): the gyms, with the machine settings of each exercise at each place, a routine changed for one place only, and the last time at the same place.
- **Calendar** ("Calendário"): what was planned and what was done, day by day, with days off and missed days.
- **Analyses** ("Análises"):
  - the history of workouts and the analysis of one workout, compared with the last time of the same variation at the same place;
  - the evolution of an exercise, of a muscle group and of a routine;
  - the work of the week by muscle group;
  - a work simulator;
  - CSV export through the share panel.
- **Saving back into the routine**: today's sets or loads saved into the routine (or into the routine at one place) when they differ.
- **Garmin** (optional): a read-only link with a Garmin Connect account through a personal API key. With a key stored, a "Saúde" tab shows recovery (Body Battery, HRV, resting heart rate), the sleep of the last nights with its stages, the last workout and the calories of the day and the week. Each workout gets the calories, heart rate, time in each zone and the heart rate of each exercise, crossed with the sets by their order. Without a key, none of this shows and no request is made.
- **On a computer** ("Configurações › Ligar ao computador"): the phone reads the QR code of [fit-track.pleaobraga.com](https://fit-track.pleaobraga.com) and sends a copy of its data straight to that browser, which shows it on a big screen, read-only: the week, every workout with its sets and the watch's heart rate (each exercise and set, the zones), the analyses by day, week, month, year or all time (summary, exercises, muscle groups, routines and the simulator), the calendar, the routines, the exercises with their machine settings, the places and, with watch data, Saúde. Several phones can be kept apart on one computer. The QR can also be read by the phone's own camera, which opens the app.
- **Themes**: "Oceano" (default) and "Clássico", switched live in "Configurações".
- **Errors**: an error shows a red toast with "Copiar log", and "Configurações › Registro de erros" keeps the last ones, ready to copy.

## How it is built

- [Expo](https://expo.dev) and React Native, in TypeScript, with expo-router for the screens.
- SQLite through [Drizzle](https://orm.drizzle.team), with versioned migrations in `drizzle/`.
- Jest and React Native Testing Library. The pure rules in `src/domain/` are heavily unit-tested.
- The link with the computer: `expo-camera` reads the QR, `react-native-webrtc` sends the copy (made with `VACUUM INTO`) on a WebRTC data channel, and `expo-device` gives the phone's name (`src/features/computer/`).
- The site (`web/`): Vite, React, Tailwind CSS, Radix UI, Dexie and sql.js; Vitest, Testing Library, Storybook and Playwright; a Cloudflare Worker with a Durable Object for the handshake rooms.
- Garmin: a small HTTP client (`src/garmin/`) that only reads, makes at most one request a second, and runs only on a tap or once a day. The key is kept in the Android keystore through `expo-secure-store`. The workout's FIT file is unzipped with `fflate` and read by the app's own FIT reader (`src/domain/garmin/`).

`AGENTS.md` describes the layout of the code in detail.

## Releases

| Version  | What it added                                                                                                                                                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `v0.1.0` | App foundation, exercises and routines                                                                                                                                                                         |
| `v0.2.0` | Workout logging                                                                                                                                                                                                |
| `v0.3.0` | Scheduling and calendar                                                                                                                                                                                        |
| `v0.4.0` | Custom variation names, editing a workout in progress, timed sets with a stopwatch, toasts                                                                                                                     |
| `v1.0.0` | Analyses (history, one workout, evolution of an exercise), CSV export, a work simulator and a round of usage adjustments                                                                                       |
| `v1.1.0` | The set screen with one big button, one menu for the exercise's actions, and the work of the week by muscle group                                                                                              |
| `v1.2.0` | Load types: "peso total" or "cada lado"                                                                                                                                                                        |
| `v1.3.0` | Places, with the last time and the machine settings of each exercise at each place                                                                                                                             |
| `v1.3.1` | A new set screen (load and reps side by side, each with its own edit screen), set times as a clock                                                                                                             |
| `v1.3.2` | The set card as two tactile blocks, and live themes with "Oceano" as the default                                                                                                                               |
| `v1.4.0` | A redesign of the whole app on shared components, a six-tab bar and a new icon                                                                                                                                 |
| `v1.5.0` | The analysis of a workout compared with the last time, the analysis of a muscle group and the evolution of a routine                                                                                           |
| `v1.6.0` | The places screen, a routine changed for one place, and today's sets or loads saved into the routine                                                                                                          |
| `v1.7.0` | Fixes from an audit of extreme cases (long names, many items, big numbers)                                                                                                                                     |
| `v1.8.0` | Advanced set techniques and exercise groups                                                                                                                                                                    |
| `v1.9.0` | The Garmin integration and the "Saúde" tab                                                                                                                                                                     |
| `v1.9.1` | A workout's file asked from Garmin as any type, since Garmin refuses it when asked as JSON                                                                                                                     |
| `v1.9.2` | The notices of a tapped Garmin sync: a toast when the watch data were updated, and the red error toast with "Copiar log" when it broke                                                                         |
| `v1.10.0` | The computer link: the phone reads the QR of fit-track.pleaobraga.com and sends a copy of its data to that browser, which shows it read-only on a big screen |

## Requirements

- Node 20 or newer, and pnpm
- JDK 17
- Android SDK with `platform-tools`, `platforms;android-36` and `build-tools` 36

## Setting up

```bash
bash scripts/check-env.sh
pnpm install
```

The script prints `ok` or `MISSING` for each requirement and exits with an error if anything is missing.

## Checks

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
```

The pre-commit hook (husky) runs all four, and a commit goes through only when they are clean. `pnpm typecheck` and `pnpm test` also cover the site in `web/` (Vitest, in Node and jsdom).

### The site in `web/`

A read-only site that shows a phone's data on a computer: the phone sends a copy of its database straight to the browser over WebRTC after reading a QR code, and the browser keeps it in IndexedDB. It reads the copy with the app's own code (`src/domain/`, `src/db/`) through sql.js. It is made for windows at least 1024 px wide (a 13-inch laptop); a narrower window shows only a note to use the app. A small Cloudflare Worker (`web/worker/`, `wrangler.jsonc`) only passes the WebRTC handshake between the two; no workout data goes through it. The site installs as an app on the computer and opens with no internet, showing the copies it keeps; its version (build time and commit) is in the "•••" menu and in `/version.json`.

It is published at `https://fit-track.pleaobraga.com` by CI only: a push to `main` that passes every check runs `wrangler deploy` (GitHub Actions, environment `production`, secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`), then checks the health route and that `/version.json` is that commit. Never deploy by hand.

![The site's analyses of an exercise, with invented data](docs/readme/site.png)

```bash
pnpm --filter fit-track-web dev            # the site, on Vite
npx wrangler dev --port 8799               # the Worker, locally (the dev server sends /api to it)
pnpm --filter fit-track-web test:stories   # every Storybook story in Chromium, with an accessibility check
pnpm --filter fit-track-web test:e2e       # Playwright, with an invented phone copy (dev server and the real build)
pnpm --filter fit-track-web storybook      # browse the components
pnpm --filter fit-track-web build          # the site into web/dist (what CI publishes)
```

### Database migrations

Never edit or rename a migration folder under `drizzle/` once the app has been installed with it: the installed app has already applied it, and would either skip the change or fail to start. Add a new migration instead.

## Building the APK

```bash
bash scripts/build-apk.sh
```

The script checks the environment, installs dependencies, generates the Android project and builds `dist/fit-track-<version>.apk` for `arm64-v8a` phones. Set `FITTRACK_ARCHS` to build for other architectures (for example `FITTRACK_ARCHS=x86_64` for the emulator).

The APK is signed with your own key, named in `~/.gradle/gradle.properties` by these four properties:

```properties
FITTRACK_UPLOAD_STORE_FILE=/absolute/path/to/your.keystore
FITTRACK_UPLOAD_KEY_ALIAS=your-alias
FITTRACK_UPLOAD_STORE_PASSWORD=...
FITTRACK_UPLOAD_KEY_PASSWORD=...
```

Without them the script stops before building anything. Set `FITTRACK_ALLOW_DEBUG_SIGNING=1` to build with the debug signature instead: fine for the emulator, never for the phone. The script's last lines show the signer's certificate DN and SHA-256 digest.

Keep the keystore outside the repository and back it up: Android only installs an update over an app signed with the same key, and uninstalling the app erases its data. If the phone's app was signed with a different key, `scripts/install-apk.sh` stops with an explanation instead of uninstalling anything.

## Installing over Wi-Fi

1. On the phone, open Settings, Developer options, Wireless debugging, and choose "Pair device with pairing code".
2. Pair once, with the address and code the phone shows: `adb pair <ip:pairing-port> <code>`.
3. Install the newest APK from `dist/` and open the app, using the address shown on the Wireless debugging screen:

```bash
bash scripts/install-apk.sh <ip:port>
```

## Running on the emulator

```bash
bash scripts/emulator.sh            # starts the "fit-track-s23" virtual device
bash scripts/emulator-s23-screen.sh # gives the app the room it has on a Galaxy S23: 360 x 699 dp
FITTRACK_ALLOW_DEBUG_SIGNING=1 FITTRACK_ARCHS=x86_64 bash scripts/build-apk.sh
adb -s emulator-5554 install -r dist/fit-track-*.apk
```

The first script expects an Android virtual device created beforehand with `avdmanager` and a user in the `kvm` group. Layouts are made to fit 360 × 699 dp, so check them with the second one. With the emulator running, the tests can hit their time limit: shut it down (`adb -s emulator-5554 emu kill`) before `pnpm test`.

## Design

The design documents, the mockups of every screen and the implementation plans are kept in a separate, private repository. `AGENTS.md` says how the two fit together.

## License

[MIT](LICENSE)
