# Plan

GymTrack's build plan. Each stage has what it delivers, how it's verified and what state it's in.

## Goal

A workout log to use at the gym from the phone, with the history of every weight lifted and a
chart per exercise. Takes ideas from the known apps: Strong and Hevy (the Previous column, rest
timer, routines, CSV export), Jeff Nippard's app (rep ranges with RIR targets, double
progression, weekly sets per muscle), and adds exercise recommendations by movement pattern.

**Done means:** `npm run check` with no errors or warnings, `npm run build` passes, and a full
workout (start from a routine, log sets, records, rest timer, finish, see the charts) works on the
Android emulator.

## Stages

| # | Stage | Delivers | Verification | Status |
|---|---|---|---|---|
| 1 | Core | Data model in kg, IndexedDB autosave, 84-exercise library with movement patterns, 7 starter routines (Upper / Lower, PPL) | `svelte-check` clean | Done |
| 2 | Logger | Live workout: set types, Previous column, placeholders from the suggestion, RIR, swipe to delete, PR detection with toast, rest timer (vibrate, beep, notification), plate calculator, replace exercise, notes | Emulator | Done |
| 3 | History and charts | History by month, workout detail (edit, repeat, save as routine), exercise page with e1RM / top set / volume / reps over 1M–All, rep records table, sessions | Emulator | Done |
| 4 | Recommendations | Similar exercises (variants by movement pattern, alternatives by main muscle) in the exercise page, in "Replace exercise" and in the picker; "Worth adding" on Home for muscles under the weekly target | Emulator | Done |
| 5 | Home and body | Week stats, streak, heatmap, weekly sets per muscle with target band, recent records; body weight with 7-day average | Emulator | Done |
| 6 | Data | JSON backup and restore, CSV export, Strong and Hevy CSV import, sample data | Import a real Strong and Hevy export | Code done; still needs testing with real exports |
| 7 | PWA | Manifest, icons, service worker with the build's files and `public/`, offline | `npm run preview` on the emulator, then the server stopped and the page reloaded: app, manifest and icons come from the cache | Done |

### Pending

Ordered by how much they contribute versus how much they cost.

| What | Notes |
|---|---|
| Hosting to install it on the real phone | GitHub Pages from a workflow is the simplest (the app is static; `base: "./"` already allows a subpath). Needs the repo's Pages enabled |
| Sync between devices | Today the data lives only in that browser. Option: a small endpoint on the home server (like `Tracker/server`) that stores the backup JSON, with a token; last-write-wins per workout id |
| Supersets | Group two entries and alternate them; the rest timer starts after the second |
| Test the Strong and Hevy importers with real files | Written from the documented column names; the date formats vary by locale |
| Rest timer when the phone is locked | The web can't schedule a notification while the page is frozen; a timestamp-based check on return already shows "Rest is over". A native wrapper (TWA / Capacitor) would fix it |

## Decisions

| Decision | Chosen | Discarded and why |
|---|---|---|
| Platform | PWA (Svelte 5 + Vite, same versions as Ethereon) | Native Android (Kotlin, like `Tracker/mobile-android`): one more toolchain for something that is forms and charts. Tauri mobile: heavier setup, nothing native needed |
| Storage | One JSON document in IndexedDB, autosaved | One table per type (Dexie): years of workouts are a few MB, no queries needed. localStorage: 5 MB limit, only used as a fallback |
| Charts | Hand-written SVG | A chart library: one series per chart, the SVG is ~200 lines and follows the theme variables |
| Weight unit | Stored in kg, shown in the chosen unit | Storing what was typed: mixing units breaks records and charts |
| Load suggestion | Double progression on the routine's rep range | Percentages of e1RM: need a program with planned intensities; double progression works with any routine |
| Recommendations | Movement pattern + main muscle + shared secondaries, with a small boost for exercises already done | A fixed "alternatives" list per exercise: doesn't cover custom exercises |
