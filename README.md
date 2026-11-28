<p align="center"><img src="docs/logo.svg" alt="GymTrack" width="360" /></p>

[![CI](https://github.com/MartinSchubert04/GymTrack/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MartinSchubert04/GymTrack/actions/workflows/ci.yml)
[![Android](https://github.com/MartinSchubert04/GymTrack/actions/workflows/android.yml/badge.svg)](https://github.com/MartinSchubert04/GymTrack/actions/workflows/android.yml)
[![Release](https://img.shields.io/github/v/release/MartinSchubert04/GymTrack)](https://github.com/MartinSchubert04/GymTrack/releases/latest)
![Android](https://img.shields.io/badge/Android-APK-3DDC84?logo=android)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri)
![PWA](https://img.shields.io/badge/PWA-offline-5A0FC8?logo=pwa)
![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte)

A workout log for the phone. Every set you log builds the history of each exercise: progress
charts, rep records and a suggested load for next time. Installable, works offline, and the data
stays on the device.

- **Fast logging:** sets with weight, reps and RIR; warm-up, drop and failure sets; the
  *Previous* column shows what you did last time, and empty fields fill with the suggestion when
  you check the set. Swipe a set left to delete it.
- **Suggested load:** double progression on the routine's rep range. Hit the top of the range on
  every set and it suggests adding weight; otherwise, beat your reps.
- **Records:** estimated 1RM (Epley or Brzycki), heaviest set and rep records, detected as you
  log, with a toast and a trophy on the set.
- **Charts per exercise:** estimated 1RM, top set, volume or reps, over 1M / 3M / 6M / 1Y / All,
  plus a 1RM–12RM table (lifted and estimated) and every session.
- **Exercise recommendations:** variants (same movement with other equipment or angle) and
  alternatives (same muscles, another movement) for any exercise, when replacing one mid-workout
  and when adding exercises. Home suggests exercises for muscles below the weekly target.
- **Routines:** your own, grouped by program; sets, rep range, RIR and rest per exercise. "Up next"
  picks the following day of the program. The app starts empty: no sample data or routines.
- **Rest timer:** starts when you check a set; vibrates, beeps and notifies (in the APK the
  notification arrives with the phone locked).
- **Home, simple:** this week in one line, the day's body weight, and your routine day by day,
  edited right there (names, exercises, sets, reps, RIR, rest) with a Start button per day.
- **History:** a heatmap, weekly sets per muscle against the 10–20 range, recent records, and
  every workout.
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
are stored in kg; switching to lb only changes the display. Charts and records are computed from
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
