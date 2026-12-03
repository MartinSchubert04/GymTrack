# DESIGN.md

GymTrack's design system. Format: [awesome-design-md](https://github.com/VoltAgent/awesome-design-md)
(nine sections). It reuses Ethereon's variables, components and motion, adapted to touch. Read
before touching the interface.

## 1. Visual theme and atmosphere

A training log used between sets, with sweaty hands and little attention: big numbers, big touch
targets, the current set always obvious. Calm and dense like Ethereon; the data (weights, charts,
records) is the only loud thing.

- **Density:** medium. Cards with 14–16 px padding, lists in cards with hairline separators.
- **Voice:** literal. "Log", "Logged", "Replace exercise", "Rep records". No metaphors,
  no gym slang in labels.
- **Five themes, one structure.** Colors, borders and backgrounds change; never the layout or the type.

## 2. Colors and roles

All colors are variables in `src/styles/themes.css`.

| Variable | Role |
|---|---|
| `--bg`, `--bg-image` | Page background (Haze and Warp use gradients) |
| `--sidebar`, `--panel`, `--panel-2` | Surfaces, from furthest back to furthest front. Sheets and dialogs use `--sidebar` |
| `--line`, `--line-strong` | Borders |
| `--text`, `--text-2`, `--text-3` | Primary, secondary and tertiary text |
| `--accent`, `--accent-ink`, `--primary-bg` | Accent, text on the accent, primary button |
| `--ok` | A set marked done, the target band of weekly volume |
| `--pr` | Records (trophy, PR chips and toasts) |
| `--warn`, `--danger` | Warm-up sets, muscles behind on volume; failure sets, delete |
| `--chart-grid` | Chart gridlines |

| Theme | Background | Accent | Trait |
|---|---|---|---|
| Default | `#0d0f14` | mint `#6ee7b7` | Flat, sober (Ethereon's) |
| Haze | warm and cool haze over blue-gray | cream `#f9e2af` | Glass |
| Warp | black with violet and cyan lights | violet, gradient button | Translucent panels |
| Paper | `#f6f5f1` | teal `#0f766e` | Light, for bright gyms |
| Neovim | `#0c0c0c` | light gray `#d0d0d0` | Ethereon's: neutral grays, everything in JetBrains Mono |

The logo is the only fixed black and white: a figure in the double-biceps pose, torso up, as a
white outline on a black rounded square (traced from a line drawing Martin picked). Same drawing
in `public/icon.svg` (app icon), `docs/logo.svg` (wordmark), `components/Logo.svelte` and the
Android icons (`src-tauri/app-icon.png`, adaptive foreground in `gen/android/.../mipmap-*`).

## 3. Typography

Inter Variable for everything, Geist Mono Variable only for code. Both bundled (no network).
Numbers in columns use `tabular-nums` (`.num`); big standalone numbers keep proportional figures.

| Use | Size | Weight |
|---|---|---|
| Page title | 24 px | 680 |
| Hero number (chart headline) | 34 px | 700 |
| Stat value | 22 px | 650 |
| Text | 14.5 px | 400 to 560 |
| Section labels | 12 px uppercase | 650 |
| Set inputs | 15 px | 600 |

## 4. Components

- **Set grid** (`SetGrid`): the sets of an exercise as they're written in a note, one column per
  set, reps on top and weight below, each a 36 px field. + adds a set like the last one, − removes
  the last. With many sets the grid slides sideways instead of shrinking the fields. Used on Home
  and when editing a saved workout. No checks: what's there counts.
- **Not done today:** a strikethrough button per exercise; on, the name is crossed out, the grid
  fades and the button turns `--warn`.
- **Sheet:** slides up from the bottom on phones, a centered dialog from 760 px. Handle, title,
  close; optional footer with the main action. Back closes it.
- **Chip:** 22 px pill (32 px when tappable, as filters). Variants `ok`, `warn`, `pr`, `accent`;
  `.on` for a selected filter.
- **Seg:** segmented control with a sliding pill (copied from Ethereon).
- **Switch:** copied from Ethereon.
- **Confirm:** app modal instead of `confirm()`. Red when it deletes something.
- **Charts:** one series, 2 px line in the accent, 10 % area wash, end dot with a surface ring,
  1 px gridlines in `--chart-grid`, one Y axis, crosshair + tooltip on touch and hover. Body weight
  adds the 7-day average as a gray line with a legend. The heatmap uses one hue in five steps.
- **Volume bars:** one row per muscle, the recommended range as an `--ok` band behind the bar.

## 5. Layout

Phone: content up to 880 px wide with 16 px gutters, a bottom tab bar (Home, Stopwatch, History,
Exercises, Body). With the stopwatch running, its tab gets a dot. The stopwatch is only the time
(76 px), Start / Pause and Reset. In the APK, while it has time it's also a notification like the
phone's clock, in the real-time section (Live Update) with the buttons in view: the time large
as the title (1.6×, where the system respects it), running by the second, "Paused" under it when
paused, and Pause / Resume, Restart (back to
zero and counting) and Cancel (back to zero, the notification goes). Only whole seconds: Android
doesn't let an app show hundredths running in a notification. Sub-pages (exercise, saved workout, settings) stack on top with
a Back arrow and the phone's Back button.

**Back always undoes one step.** Each open thing takes a place in the history (`nav.layer`), and
the phone's Back closes the top one: a focused field (leaves it), a dialog (Cancel), the day's
delete mode, the ⚙ menu, a sheet, then the sub-page, then the tab (back to Home). Only Home with
nothing open leaves the app.

**The ⚙ on Home is a menu** (`components/GearMenu.svelte`, like Haze's): it turns and drops down
Routines (the saved routines: use, rename, save a copy, delete), Settings and, in the APK, Update (with the version or the download progress underneath).
Long-running actions report through one toast that changes as they go (a spinner while busy:
"Checking for updates…" → "Downloading… 42%" → "ready").

**Home is the main screen and stays simple.** Top: this week in one line (workouts, sets, volume,
week streak) and the day's body weight (field + Save). Below, the routine: its name as a section
title (tap to rename) with a ⋮ on the right to switch to another saved routine, then one day under the
other, **no cards**, each day separated by a thick full-width line (3 px). Home is also where the
training is logged (`components/DayEditor.svelte`): every exercise shows its equipment icon
(`components/EquipIcon.svelte`: barbell, dumbbell, Smith, machine, cable, bodyweight), the
strikethrough button, a ⋮ (replace with recommendations, plate calculator, history, move, remove)
and its set grid. Changing a number logs the day for today; the day's button is **Log** (primary
when it's up next) and, once logged, **Logged** in `--ok` (tap to take it out of History). Tap the
name to rename the day. Long-press a day: it vibrates, ↑ ↓ (move the day) and a red trash button replace Log and a
round + appears to add exercises (an empty day always shows the +). Fields don't light up when focused (no colored border or ring). Nothing else goes on Home: the heatmap, weekly volume and records
live at the top of History.

From 900 px: a 220 px sidebar like Ethereon's (logo, the five sections, Settings at the bottom)
and no tab bar.

## 5b. Motion

| What | How |
|---|---|
| Switching views | moves up 6 px and fades in (220 ms) |
| Sheet | slides up with a bit of spring |
| Lists and cards | appear staggered (35 ms apart) |
| Buttons | sink when pressed; the primary has a shine on hover |
| Plates in the calculator | pop in one by one |
| Toasts | rise from the bottom, above the tab bar, rearrange (flip); swipe left or right to dismiss |

Everything lasts 0 with "reduce animations".

## 6. Depth

No shadows on cards: depth through surfaces and borders. Only what floats (sheets, dialogs,
toasts, chart tooltips) has `--pop-shadow`.

## 7. Do's and don'ts

- Do: state with color and text at once (a PR chip says the weight, "Low" volume shows the number).
- Do: show the unit next to every weight.
- Do: keep the current set within one thumb's reach: no modal between sets.
- Don't: hardcoded colors in components. If one is needed, it's a new variable in all four themes.
- Don't: text in a series color; labels use text colors and a colored mark beside them.
- Don't: dual-axis charts.

## 8. Responsive behavior

Designed at 360–430 px wide. Under 380 px the set row tightens its columns. Sheets become dialogs
from 760 px, the sidebar appears from 900 px.

## 9. Agent guide

Before changing the interface: read this file and `src/styles/themes.css`. Look at the change in
all four themes (Settings → Appearance) and on the emulator. `npm run check` with no warnings.
