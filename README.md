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

## Building the APK

```bash
bash scripts/build-apk.sh
```

The script checks the environment, installs dependencies, generates the Android project and builds `dist/fit-track-<version>.apk` for `arm64-v8a` phones. Set `FITTRACK_ARCHS` to build for other architectures (for example `FITTRACK_ARCHS=x86_64` for the emulator).

The APK is signed with your own key when `~/.gradle/gradle.properties` defines these four properties; without them it carries the debug signature:

```properties
FITTRACK_UPLOAD_STORE_FILE=/absolute/path/to/your.keystore
FITTRACK_UPLOAD_KEY_ALIAS=your-alias
FITTRACK_UPLOAD_STORE_PASSWORD=...
FITTRACK_UPLOAD_KEY_PASSWORD=...
```

Keep the keystore outside the repository and back it up: Android only installs an update over an app signed with the same key, and uninstalling the app erases its data.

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
FITTRACK_ARCHS=x86_64 bash scripts/build-apk.sh
adb -s emulator-5554 install -r dist/fit-track-*.apk
```

The script expects an Android virtual device created beforehand with `avdmanager` and a user in the `kvm` group.

## Design

The design documents are written in Portuguese.

- [Design document](docs/superpowers/specs/2026-11-30-fit-track-design.md): the app's behaviour rules.
- [Screens](docs/superpowers/specs/telas/README.md): the design of every screen and of the icon.
- [Implementation plans](docs/superpowers/plans/): one per delivery.

## License

[MIT](LICENSE)
