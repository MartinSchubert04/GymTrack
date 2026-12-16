<p align="center"><img src="docs/logo.svg" alt="GymTrack" width="360" /></p>

[![CI](https://github.com/MartinSchubert04/GymTrack/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MartinSchubert04/GymTrack/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/MartinSchubert04/GymTrack/badges/coverage.json)](https://github.com/MartinSchubert04/GymTrack/actions/workflows/ci.yml)
[![Android](https://github.com/MartinSchubert04/GymTrack/actions/workflows/android.yml/badge.svg)](https://github.com/MartinSchubert04/GymTrack/actions/workflows/android.yml)
[![Release](https://img.shields.io/github/v/release/MartinSchubert04/GymTrack)](https://github.com/MartinSchubert04/GymTrack/releases/latest)
![Android](https://img.shields.io/badge/Android-APK-3DDC84?logo=android)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri)
![PWA](https://img.shields.io/badge/PWA-offline-5A0FC8?logo=pwa)
![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte)

A workout log for the phone, written the way you'd write it in a note: each exercise with the
reps and the weight of every set. What you log builds the history of each exercise: progress
charts and rep records. Installable, works offline, and the data stays on the device.

- **Log on Home, like a note:** every exercise of a day shows its sets as a grid, reps on top and
  weight below (`15 8 10 / 25 30 30 kg`), each set with its own weight. They start with what you
  did last time; change what was different. Changing a number logs the day in History for today,
  taking what's there as right; **Log** does it without changing anything. No start, finish or
  checks. Later changes the same day update that log; the next day it stays as it was.
- **Cardio:** treadmill, running, bike, elliptical, rower and more are exercises like any other,
  added to a day the same way. Their grid is minutes on top and speed below (`30 / 10 km/h`, mph
  with lb); the chart shows minutes, distance or speed, with the longest, farthest and fastest
  session. Cardio doesn't count toward sets, volume or records.
- **Not done today:** the strikethrough button crosses an exercise out, and it stays out of
  today's log.
- **Stopwatch:** its own tab, second in the bar. Start, pause, reset (at the bottom, under the
  thumb); it keeps counting with the app closed. In the APK it's also a notification with the
  time running and Pause / Resume, Restart and Cancel, like the phone's clock.
- **Records:** estimated 1RM (Epley or Brzycki), heaviest set and rep records, in History and on
  each workout.
- **Charts per exercise:** estimated 1RM, top set, volume or reps, over 1M / 3M / 6M / 1Y / All,
  plus a 1RM–12RM table (lifted and estimated) and every session.
- **Exercise recommendations:** variants (same movement with other equipment or angle) and
  alternatives (same muscles, another movement) for any exercise, when replacing one and when
  adding exercises. About 140 exercises, with grip variants (pronated, supinated, neutral),
  single-arm and machine versions. History suggests exercises for muscles below the weekly target.
- **Routines:** your own days, edited right on Home (names, exercises, sets); long-press a day to
  move it up or down. "Up next" picks the following day. Several routines can be saved (⚙ →
  Routines: use, rename, save a copy, delete); Home shows the one in use, with its name and a ⋮ to
  switch. Everything saves on its own. The app starts empty: no sample data or routines.
- **History:** a heatmap, weekly sets per muscle against the 10–20 range, recent records, and
  every workout with each exercise in one line (`15·8·10 · 25·30·30 kg`). Any workout can be
  edited, date included, to fix a value that went wrong.
- **Body weight** with the 7-day average.
- **Plate calculator**, kg or lb, five themes (Default, Haze, Warp, Paper, Neovim).
- **Your data:** JSON backup and restore, CSV export, and import from **Strong** and **Hevy**.

## Install

**Android:** download `GymTrack-X.Y.Z-android.apk` from the
[latest Release](https://github.com/MartinSchubert04/GymTrack/releases/latest) on the phone and
open it (Android asks to allow installing from that source). Every push to `main` also leaves a
debug APK in the Android workflow run's artifacts.

**Any phone, as a web app:** serve `dist/` over HTTPS, open it in Chrome or Safari and "Add to
Home screen".

## How the data is stored

Everything lives in IndexedDB on the phone (the app's own storage in the APK, the browser's in the
web version), saved a moment after each change, and
the app asks the browser for persistent storage so it isn't cleared when space runs low. Weights
are stored in kg; switching to lb (in Settings, or for one exercise in its edit sheet) only
changes the display. Charts and records are computed from
the sets, not stored.

Uninstalling the app (or clearing the browser's data, for the web version) deletes it: export a
backup from Settings now and then.

## Run it

```powershell
npm install
npm run dev       # http://localhost:5173, also on the LAN
npm run build     # dist/, static: any host works
```

On the phone, open the URL in Chrome and use "Add to Home screen" (or "Install app"). The
service worker only runs over HTTPS or on localhost.

Building the APK: `docs/android.md`. Project rules: `CLAUDE.md`. Interface: `DESIGN.md`. What's
next: `docs/PLAN.md`.
