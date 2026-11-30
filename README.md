# fit-track

An Android app for logging weight-training workouts: routines with variations, warm-up and work sets, and the load and reps of every set. Everything is stored on the device itself: no account, no cloud, no internet connection. The app's interface is in Brazilian Portuguese.

![Logging a set, with the plate bar](docs/superpowers/specs/telas/10-treino-estilo-final.png)

## Project status

Under construction, on delivery 1 of 4:

1. App foundation, exercises and routines
2. Workout logging
3. Scheduling and calendar
4. Analysis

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

## Design

The design documents are written in Portuguese.

- [Design document](docs/superpowers/specs/2026-11-30-fit-track-design.md): the app's behaviour rules.
- [Screens](docs/superpowers/specs/telas/README.md): the design of every screen and of the icon.
- [Implementation plans](docs/superpowers/plans/): one per delivery.

## License

[MIT](LICENSE)
