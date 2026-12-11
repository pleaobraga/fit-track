# fit-track

An Android app for logging weight-training workouts: routines with variations, warm-up and work sets, and the load and reps of every set. Everything is stored on the device itself: no account, no cloud, no internet connection. The app's interface is in Brazilian Portuguese.

![Logging a set, with the plate bar](docs/readme/logging-a-set.png)

## Project status

Released as `v1.9.2`. The five deliveries:

1. App foundation, exercises and routines (done, released as `v0.1.0`)
2. Workout logging (done, released as `v0.2.0`)
3. Scheduling and calendar (done, released as `v0.3.0`)
4. Changes to the workout screens: custom variation names, editing the exercises of a workout in progress, sets measured by time with a stopwatch, toasts (done, released as `v0.4.0`)
5. Analysis: the history of workouts with their work, the analysis of one workout, the evolution of an exercise in charts and in numbers (with its position in the workout), CSV export through the share panel and a work simulator. With it, a round of usage adjustments: the rest between sets as a clock time, routine variations behind a switch, a 10 kg load step, a question before skipping an exercise that was not done, the calendar day with only what was done, and the screen kept on while the stopwatch of a timed set runs (done, released as `v1.0.0`)

After 1.0.0, parts 1 and 3 of a new round of adjustments: the set screen with one big button at the bottom that does the next thing, two small arrows at the top to move between exercises, a set removed by holding its dumbbell, one menu with the actions of the exercise, and eight small changes to routines, settings and analyses; and a "Semana" section in the analyses with the work of the week by muscle group, compared with the week before (done, released as `v1.1.0`); then part 2: the load type of an exercise, "peso total" or "cada lado", where the weight of one side is written down and the work counts both sides (done, released as `v1.2.0`); then part 4: the place of a workout, with the last time and the machine settings of each exercise at each place and the evolution of an exercise by place, plus the load type chosen in the title of the planned load column and an exercise taken out of a routine by swiping (done, released as `v1.3.0`); then a round of adjustments: set times shown as a clock, the numeric keyboard for bench height and backrest, the place in the calendar week, the dumbbell table and the analyses always in total load, and a new set screen where load and reps sit side by side, each number opens its own edit screen with step buttons and the number pad, and the previous and next exercise are in the exercise menu (done, released as `v1.3.1`); then a visual polish: the set card redesigned as two symmetrical tactile blocks with a recessed warm-up/work toggle and separated footer selectors, plus live theme switching in Settings with the new Ocean theme as default and Classic preserved (done, released as `v1.3.2`); then a redesign of the whole app: every screen rebuilt on shared components (tactile cards, recessed controls, tinted filter chips, the dumbbells of each set on every exercise card), a six-tab bottom bar, a new app icon, a single loads table under the dumbbells, set-kind colours, and a full round of adjustments after testing it on the emulator (done, released as `v1.4.0`); then a new part of the analyses: the analysis of a workout opens with what changed since the last time of the same variation at the same place, by muscle group and by exercise, each with the reason (sets, load, reps, time), and the duration says how far it was from the estimate; each group opens the analysis of the group (its work per workout split by exercise, and its exercises with their last time), each exercise opens its evolution, and a new screen shows the evolution of the routine, its work per workout split by muscle group over 1, 3 or 6 months or all time (done, released as `v1.5.0`); then part 5: the places outside a workout, a "Locais" screen from the routines tab, each place with its routines, a routine changed for one place only (its own list, swipe to take off, its planned sets and loads) with "Voltar ao padrão", the default machine settings on the routine's exercise screen with "✓ Salvar" saving at once, the machine settings of an exercise by place in its registration, and at the end of a workout at a place the offer to save its list for that place; in the same version, today's sets or loads of an exercise saved into the routine (or only into the routine at the place), offered at the end of the exercise and at the foot of its loads in the workout summary, only when the routine would change (done, released as `v1.6.0`); then an audit of extreme cases across the whole app (long names, many items, big numbers) and its fixes: a group tag beside a name when it fits and below it otherwise, lists in sheets that scroll with their buttons fixed, names and titles in two or three lines, a cut text opening a sheet with the whole of it, a number never apart from its unit, typing limits on names, and six behaviour fixes (only real swaps offered at a place, a typed time shown as stored, a workout with no set asking before it is discarded, estimates from an hour as "1 h 15 min") (done, released as `v1.7.0`); then the advanced set techniques: a set in parts (drop set, rest-pause, myo-reps, cluster, strip set, mechanical drop set, série 21) concluded part by part with a short pause counted down between parts, extras at the end of a set (partials, forced, cheated and negative repetitions, an isometric hold) and ways of doing each repetition (cadence, peak contraction, slow negative, pause, super slow), planned in the routine or turned on during a workout; exercises joined in groups (bi-set, superset, tri-set, giant set, circuit, pre- and post-exhaustion) done round by round; parts and groups on every exercise card, loads table, analysis, export and the save-to-routine offers, and a default short pause per technique in the settings (done, released as `v1.8.0`); then the Garmin integration: a read-only link with a Garmin Connect account through a personal key kept in the phone's keystore, fetched only on a tap and once a day; a "Saúde" tab, shown only while a key is stored, with recovery (Body Battery, HRV, resting heart rate), sleep of the last nights, the last workout and the calories of the day and the week, each number with its history and the whole night on its own screen; and on each workout the calories, heart rate, time in each zone and the heart rate of each exercise, crossed with the sets by their order (done, released as `v1.9.0`); then a fix: the file of a workout is asked from Garmin as any type, since Garmin refuses it when asked as JSON (done, released as `v1.9.1`); then the notices of a tapped sync: a short toast when the watch data were updated, and the red error toast with "Copiar log" when the sync broke, instead of a blue notice (done, released as `v1.9.2`)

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
FITTRACK_ALLOW_DEBUG_SIGNING=1 FITTRACK_ARCHS=x86_64 bash scripts/build-apk.sh
adb -s emulator-5554 install -r dist/fit-track-*.apk
```

The script expects an Android virtual device created beforehand with `avdmanager` and a user in the `kvm` group.

## Design

The design documents, the mockups of every screen and the implementation plans are kept in a separate, private repository. `AGENTS.md` says how the two fit together.

## License

[MIT](LICENSE)
