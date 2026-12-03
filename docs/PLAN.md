# Plan

GymTrack's build plan. Each stage has what it delivers, how it's verified and what state it's in.

## Goal

A workout log to use at the gym from the phone, with the history of every weight lifted and a
chart per exercise. Takes ideas from the known apps: Strong and Hevy (the Previous column, rest
timer, routines, CSV export), Jeff Nippard's app (rep ranges with RIR targets, double
progression, weekly sets per muscle), and adds exercise recommendations by movement pattern.
Since v2.0.0 it's logged like a note instead of set by set (stage 9).

**Done means:** `npm run check` with no errors or warnings, `npm run build` passes, and a full
workout (start from a routine, log sets, records, rest timer, finish, see the charts) works on the
Android emulator.

## Stages

| # | Stage | Delivers | Verification | Status |
|---|---|---|---|---|
| 1 | Core | Data model in kg, IndexedDB autosave, 84-exercise library with movement patterns, 7 starter routines (Upper / Lower, PPL) | `svelte-check` clean | Done |
| 2 | Logger | Live workout: set types, Previous column, placeholders from the suggestion, RIR, swipe to delete, PR detection with toast, rest timer (vibrate, beep, notification), plate calculator, replace exercise, notes | Emulator | Replaced in v2.0.0 (stage 9) |
| 3 | History and charts | History by month, workout detail (edit, repeat, save as routine), exercise page with e1RM / top set / volume / reps over 1M–All, rep records table, sessions | Emulator | Done |
| 4 | Recommendations | Similar exercises (variants by movement pattern, alternatives by main muscle) in the exercise page, in "Replace exercise" and in the picker; "Worth adding" on Home for muscles under the weekly target | Emulator | Done |
| 5 | Home and body | Week stats, streak, heatmap, weekly sets per muscle with target band, recent records; body weight with 7-day average | Emulator | Done |
| 6 | Data | JSON backup and restore, CSV export, Strong and Hevy CSV import, sample data | Import a real Strong and Hevy export | Code done; still needs testing with real exports |
| 8 | Android APK | Tauri 2 mobile wrapping the same UI; native save dialog, scheduled rest notification, black adaptive icon; `android.yml` with npm, Gradle and Cargo caches: debug APK per push, signed APK in the Release per tag | APK installed on the emulator; CI run | Done. Signed from v1.0.2 (keystore secrets loaded; the keystore is kept outside the repo on the dev PC) |
| 7 | PWA | Manifest, icons, service worker with the build's files and `public/`, offline | `npm run preview` on the emulator, then the server stopped and the page reloaded: app, manifest and icons come from the cache | Done |
| 9 | Log like a note (v2.0.0) | Home is the log: per-set reps and weight grid per exercise, changing a number logs the day for today (updated the rest of the day), Log button, "not done today" strikethrough. Removed: live workout, checks, RIR, rest timer and its notification plugin, duration, load suggestion. Stopwatch tab. ~55 more exercises with grip variants. Workout date editable. Data v3 with migration (routine sets from the last session, a workout left in progress goes to History) | Old-format data loaded in headless Chrome at phone size: migration, logging, strikethrough, stopwatch, History | Done |
| 10 | Saved routines (v2.1.0) | Several routines (the days' `program`), the one in use on Home with its name and a ⋮ to switch, ⚙ → Routines (use, rename, save a copy, delete), ↑ ↓ on a long-pressed day, barbell icon with one plate per side, stopwatch buttons at the bottom. `Data.program` added with a default from the existing days: nothing stored changes | Data without `program` loaded in headless Chrome at phone size: days kept, routine named after them, copy, move, stopwatch | Done |
| 11 | Stopwatch notification (v2.2.0) | In the APK the stopwatch is also a notification like Samsung's clock (`Stopwatch.kt`), from v2.2.1 a Live Update in the real-time section with the buttons in view: the time large as the title, rewritten every second by a foreground service while it runs (v2.2.2; hundredths can't run in a notification), Pause / Resume, Restart, Cancel, working with the app closed; the state lives in SharedPreferences and the app adopts it on open, on return and when a button is tapped with it open | Emulator: start from the app, Pause, Restart, Resume with the process killed, reopened in sync. Sync logic with a fake bridge in headless Chrome | Done |

### Pending

Ordered by how much they contribute versus how much they cost.

| What | Notes |
|---|---|
| Hosting the web version | GitHub Pages from a workflow (the app is static; `base: "./"` already allows a subpath). Only needed for iPhone or for using it without the APK |
| Sync between devices | Today the data lives only in that browser. Option: a small endpoint on the home server (like `Tracker/server`) that stores the backup JSON, with a token; last-write-wins per workout id |
| Test the Strong and Hevy importers with real files | Written from the documented column names; the date formats vary by locale |

## Decisions

| Decision | Chosen | Discarded and why |
|---|---|---|
| Platform | Svelte 5 + Vite (same versions as Ethereon), as a PWA and as a Tauri 2 APK (like Haze) | Native Android (Kotlin, like `Tracker/mobile-android`): a second UI to maintain for something that is forms and charts. PWA only: no notification with the phone locked, and Chrome can clear its data. Capacitor: one more stack when Haze already uses Tauri mobile |
| Storage | One JSON document in IndexedDB, autosaved | One table per type (Dexie): years of workouts are a few MB, no queries needed. localStorage: 5 MB limit, only used as a fallback |
| Charts | Hand-written SVG | A chart library: one series per chart, the SVG is ~200 lines and follows the theme variables |
| Weight unit | Stored in kg, shown in the chosen unit | Storing what was typed: mixing units breaks records and charts |
| Logging | Home's routine is the log: the numbers there are what was done, and changing one logs the day for today (v2.0.0) | A live workout with a check per set and a rest timer (until 1.x): more taps than writing it in a note, which is how it was really being logged |
| Load suggestion | None since v2.0.0: the sets start with last time's values and get changed by hand | Double progression on a rep range (until 1.x): needed rep ranges per exercise that weren't being used |
| Recommendations | Movement pattern + main muscle + shared secondaries, with a small boost for exercises already done | A fixed "alternatives" list per exercise: doesn't cover custom exercises |
