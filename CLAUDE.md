# CLAUDE.md

GymTrack: a workout log for the phone, logged like a note (each set's reps and weight, right on
the routine), with a progress chart per exercise, records, a stopwatch and exercise
recommendations. Svelte 5 + Vite, local-first (the data lives in IndexedDB), shipped two ways: an
Android APK built with Tauri 2 (like Haze's mobile app) and an installable PWA.

## Where each decision lives

| Question | File |
|---|---|
| What the app does and how to run it | `README.md` |
| Stages, what's missing, discarded alternatives | `docs/PLAN.md` |
| How the interface should look | `DESIGN.md` |
| The APK: plugins, build, CI, signing | `docs/android.md` |
| What each module does | header comment of each file in `src/lib/` and `src/components/` |

## Commands

```powershell
npm run dev      # the app with live reload, also reachable from the LAN (phone, emulator)
npm run check    # svelte-check
npm test         # vitest (src/lib/*.test.ts)
npm run coverage # vitest with coverage of src/lib (what the README badge shows)
npm run build    # production build in dist/ (with the service worker)
npm run preview  # serve dist/ to test the offline mode
npm run android:apk   # debug APK for arm64 (needs ANDROID_HOME and NDK_HOME, see docs/android.md)
npm run android       # the app on the emulator or a phone, with live reload
```

Before calling a change done: `npm run check` with no errors or warnings, `npm test` and `npm run build` pass.
Looking at the result is only for changes where a mistake is likely to show; see "Checking it
visually".

## Checking it visually

The emulator is slow to boot and expensive (time and tokens): don't use it by default.

- **Confident it's right** (small text, a value, logic covered by check/build): don't look at it.
- **Needs a look** (layout, an icon, a new screen): headless Chrome at phone size, e.g.
  `chrome --headless=new --window-size=412,915 --force-device-scale-factor=2 --screenshot=shot.png <url>`
  against `npm run dev` / `npm run preview`, or a standalone HTML in the scratchpad for an SVG.
- **Only on the emulator**: things that depend on Android or the APK (Back button, keyboard,
  notifications, file saving, `native.ts`), or when the person asks for it.

## Versions: commit, tag and push

Every finished fix or feature (check and build green) gets published without waiting to be asked:
bump the version, commit, tag, and push `main` and the tag.

- **Which number goes up** (semver, `MAJOR.MINOR.PATCH`):
  - `x.y.Z` (patch): fixes and small tweaks to something that already existed (a text, a width,
    a bug).
  - `x.Y.0` (minor): something new that can be used (an option, a chart, a screen), without
    breaking anything.
  - `X.0.0` (major): breaks something that already exists (the stored data format without a
    migration in `store.svelte.ts` `normalize`, the backup format, removing a feature). Ask before
    bumping it.
- **Where the version lives** (all the same): `package.json`, `src-tauri/tauri.conf.json`,
  `src-tauri/Cargo.toml`, and the `gymtrack` entries in `package-lock.json` and
  `src-tauri/Cargo.lock` (careful with blind replacing: dependencies may have the same number).
  The CI builds the APK with the version from the tag.
- **Commit**: `vX.Y.Z: <summary>`, a blank line, and in the body one line per change, in
  Spanish, ending with the version (see `git log`). Tag `vX.Y.Z` on that commit: the tag makes
  `android.yml` publish the APK in the GitHub Release.
- Changes that are neither a fix nor a feature (docs, this file) are committed and pushed without a tag.

## Structure

```
src/lib/            logic without UI
  types.ts          data model (weights always in kg)
  store.svelte.ts   app state, autosave to IndexedDB, normalize() for old or imported data
  db.ts             IndexedDB (one document), persistent storage
  library.ts        exercise library (with movement pattern) and starter routines
  stats.ts          e1RM, sessions, records, rep maxes, weekly volume, similar exercises
  actions.svelte.ts new sets and entries (from last time), routine from a workout, unit helpers
  io.ts             JSON backup, CSV export, Strong and Hevy CSV import
  demo.ts           sample data (16 weeks of Upper / Lower)
  format.ts         units, numbers, dates
  nav.svelte.ts     tabs, page stack and the phone's Back button
  ui.svelte.ts      toasts, confirm, themes, motion
  stopwatch.svelte.ts the Stopwatch tab (keeps counting with the app closed)
src/lib/routines.svelte.ts  the routine on Home and logging it (a change logs the day for today),
                    next day, body weight of the day
src/components/     reusable pieces (Sheet, Seg, Switch, charts, pickers, SetGrid for the sets,
                    DayEditor for a routine day, Overview for the top of History)
src/views/          one per screen
src/styles/         themes.css (variables per theme) and base.css (shared pieces)
src/lib/native.ts   browser vs APK: saving and opening files
src/sw.js           service worker template (vite.config.ts fills the file list); not used in the APK
public/             PWA manifest and icons
src-tauri/          the Android app (Tauri 2): plugins only, gen/android committed (docs/android.md)
.github/workflows/  ci.yml (check + tests + web build, coverage badge), android.yml (APK, Release on tags)
```

## Project rules

- **Weights are stored in kg.** The unit setting only changes what is shown and typed
  (`fw`, `fwIn`, `toKg` in `actions.svelte.ts`). Never store a value in lb.
- **The data never leaves the device** unless the person exports it. No analytics, no network
  calls besides loading the app.
- **Old data must keep loading.** A new field gets a default in `normalize()`; a breaking change to
  the format is a major version with a migration.
- **Themes only through variables.** Colors live in `src/styles/themes.css`; components have no
  hardcoded colors. A new theme = one block there + one line in `THEMES` in `src/lib/ui.svelte.ts`.
- **Clean components.** Logic and calculations go in `src/lib/` (testable, no DOM); components
  render and call it. Shared styles go in `base.css`, not copied between components. No dead code,
  no commented-out code, no unused props or imports (`npm run check` must stay at zero warnings).
- **Every file starts with a comment** saying what it does and why, in Spanish.
- **Exercise names are in English**, also custom ones and the ones recommended; the person can
  rename them. Recommendations come from `similar()` in `stats.ts` (same movement pattern =
  variant, same main muscle = alternative).
- **Browser and APK.** Anything the Android WebView can't do (downloads, file dialogs) goes
  through `src/lib/native.ts`, never directly in a component.
- **Phone first.** Touch targets of at least 36 px, numeric keyboards (`inputmode`) on number
  fields, every sheet closes with the phone's Back button (`nav.layer`).
- Docs in English; code comments and commit bodies in Spanish; interface text in English,
  literal (see `DESIGN.md`).

## Testing on the emulator

Only for the cases listed in "Checking it visually". The AVD is `Medium_Phone` (Android SDK in `%LOCALAPPDATA%\Android\Sdk`).

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" -avd Medium_Phone
npm run dev
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:5173 tcp:5173
```

Then open `http://localhost:5173` in Chrome on the emulator (through `adb reverse` it counts as
localhost, so the service worker works). Screenshots:
`adb exec-out screencap -p > shot.png`.

For the APK: `npx tauri android build --debug --target x86_64 --apk` and `adb install -r` the
result (the emulator is x86_64).
