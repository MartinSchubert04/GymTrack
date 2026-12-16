// Exportar e importar: copia completa en JSON, CSV plano, y CSV de Strong y Hevy para
// traerse el historial de esas apps (el cardio de esas apps, con tiempo y distancia, entra como
// minutos y velocidad). Guardar el archivo lo hace native.ts (navegador o APK).
import { fromSpeed, fromUnit, dayKey } from "./format";
import { uid } from "./store.svelte";
import type { Data, Equipment, Exercise, Muscle, Pattern, SetKind, Unit, Workout } from "./types";

export const backupName = (ext: string) => `gymtrack-${dayKey(Date.now())}.${ext}`;

export function toCsv(d: Data): string {
  const ex = new Map(d.exercises.map((e) => [e.id, e.name]));
  const rows = [["date", "workout", "exercise", "set", "kind", "weight_kg", "reps", "rir", "note", "minutes", "speed_kmh"]];
  for (const w of [...d.workouts].sort((a, b) => a.start - b.start))
    for (const e of w.entries)
      e.sets.forEach((s, i) => {
        if (!s.done) return;
        rows.push([
          new Date(w.start).toISOString(),
          w.name,
          ex.get(e.exerciseId) ?? e.exerciseId,
          String(i + 1),
          s.kind,
          s.weight == null ? "" : String(s.weight),
          s.reps == null ? "" : String(s.reps),
          s.rir == null ? "" : String(s.rir),
          e.note,
          s.min == null ? "" : String(s.min),
          s.speed == null ? "" : String(s.speed),
        ]);
      });
  return rows.map((r) => r.map(cell).join(",")).join("\n");
}

const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV con comillas, separador , o ; (Strong usa ; en algunos idiomas). */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^﻿/, "");
  const first = text.split("\n", 1)[0];
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [],
    cur = "",
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) {
      row.push(cur);
      cur = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur);
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
      cur = "";
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

// ---------- buscar el ejercicio por nombre ----------

const EQUIP_WORDS: Record<string, Equipment> = {
  barbell: "barbell",
  dumbbell: "dumbbell",
  machine: "machine",
  cable: "cable",
  "smith machine": "smith",
  bodyweight: "bodyweight",
  "weighted bodyweight": "bodyweight",
  "assisted bodyweight": "machine",
};

const GUESS: [RegExp, Muscle, Pattern][] = [
  [/treadmill|running|\brun\b|walk(ing)?$|cycling|bike|elliptical|rowing machine|rower|stair|jump rope|cardio|hiit/i, "cardio", "cardio"],
  [/bench|chest press|push.?up/i, "chest", "horizontal-press"],
  [/fly|pec/i, "chest", "fly"],
  [/pull.?up|chin.?up|pulldown/i, "back", "vertical-pull"],
  [/row/i, "back", "horizontal-pull"],
  [/deadlift|good morning/i, "hamstrings", "hinge"],
  [/overhead|shoulder press|military/i, "shoulders", "vertical-press"],
  [/lateral/i, "shoulders", "lateral-raise"],
  [/rear|face pull|reverse fly/i, "shoulders", "rear-delt"],
  [/curl/i, "biceps", "curl"],
  [/tricep|pushdown|skull|extension.*(arm|elbow)/i, "triceps", "triceps-extension"],
  [/leg curl|hamstring/i, "hamstrings", "knee-flexion"],
  [/leg extension/i, "quads", "knee-extension"],
  [/squat|leg press/i, "quads", "squat"],
  [/lunge|split/i, "quads", "lunge"],
  [/hip thrust|glute|bridge/i, "glutes", "hip-extension"],
  [/calf/i, "calves", "calf-raise"],
  [/crunch|plank|ab |abs|leg raise|sit.?up/i, "abs", "core"],
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Busca un ejercicio por su nombre en Strong/Hevy ("Bench Press (Barbell)"); si no, lo crea. */
export function matchExercise(raw: string, exercises: Exercise[]): Exercise {
  const name = raw.trim();
  const byName = new Map(exercises.map((e) => [norm(e.name), e]));
  const direct = byName.get(norm(name));
  if (direct) return direct;
  const m = name.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  const base = m ? m[1] : name;
  const eq = m ? EQUIP_WORDS[m[2].toLowerCase()] : undefined;
  if (eq) {
    const prefixed = byName.get(norm(`${eq === "smith" ? "Smith Machine" : m![2]} ${base}`));
    if (prefixed) return prefixed;
    const sameBase = exercises.find((e) => norm(e.name) === norm(base) && e.equipment === eq);
    if (sameBase) return sameBase;
    if (eq === "barbell" && byName.get(norm(base))) return byName.get(norm(base))!;
  }
  const g = GUESS.find(([re]) => re.test(name));
  const ex: Exercise = {
    id: `c-${uid()}`,
    name,
    muscle: g?.[1] ?? "chest",
    secondary: [],
    equipment: eq ?? "other",
    pattern: g?.[2] ?? "other",
    custom: true,
  };
  exercises.push(ex);
  return ex;
}

const kindOf = (s: string): SetKind => {
  const k = s.trim().toLowerCase();
  if (k === "w" || k === "warmup") return "warmup";
  if (k === "d" || k === "dropset") return "drop";
  if (k === "f" || k === "failure") return "failure";
  return "normal";
};

const num = (s: string | undefined) => {
  if (s == null || s.trim() === "") return null;
  const v = parseFloat(s.replace(",", "."));
  return Number.isFinite(v) ? v : null;
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Fechas de Hevy ("26 Nov 2024, 18:30") y Strong ("2024-11-26 18:30:00"). */
function parseDate(s: string): number {
  const h = s.match(/(\d{1,2}) (\w{3})\w* (\d{4}),? (\d{1,2}):(\d{2})/);
  if (h) {
    const mo = MONTHS.indexOf(h[2].toLowerCase());
    return new Date(+h[3], mo, +h[1], +h[4], +h[5]).getTime();
  }
  const t = Date.parse(s.replace(" ", "T"));
  return Number.isFinite(t) ? t : Date.parse(s);
}

/** Strong: segundos o "1h 5m". */
function parseDuration(s: string): number {
  if (/^\d+$/.test(s.trim())) return +s * 1000;
  const h = +(s.match(/(\d+)\s*h/)?.[1] ?? 0);
  const m = +(s.match(/(\d+)\s*m/)?.[1] ?? 0);
  return (h * 60 + m) * 60_000;
}

export interface ImportResult {
  workouts: Workout[];
  newExercises: number;
  source: "strong" | "hevy";
}

/** Importa un CSV de Strong o de Hevy. `unit` es la unidad de los pesos en el CSV de Strong. */
export function importCsv(text: string, exercises: Exercise[], unit: Unit): ImportResult {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error("The file is empty");
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (n: string) => head.indexOf(n);
  const before = exercises.length;
  const byKey = new Map<string, Workout>();

  const hevy = col("exercise_title") >= 0;
  const strong = col("exercise name") >= 0;
  if (!hevy && !strong) throw new Error("Not a Strong or Hevy CSV export");

  for (const r of rows.slice(1)) {
    const g = (n: string) => r[col(n)] ?? "";
    const startRaw = hevy ? g("start_time") : g("date");
    const title = hevy ? g("title") : g("workout name");
    const key = `${startRaw}|${title}`;
    let wk = byKey.get(key);
    if (!wk) {
      const start = parseDate(startRaw);
      if (!Number.isFinite(start)) continue;
      const end = hevy ? parseDate(g("end_time")) : start + parseDuration(g("duration"));
      wk = {
        id: uid(),
        name: title || "Workout",
        start,
        end: Number.isFinite(end) ? end : start + 3600_000,
        routineId: null,
        note: hevy ? g("description") : g("workout notes"),
        entries: [],
      };
      byKey.set(key, wk);
    }
    const exName = hevy ? g("exercise_title") : g("exercise name");
    if (!exName) continue;
    const ex = matchExercise(exName, exercises);
    let entry = wk.entries.at(-1);
    if (!entry || entry.exerciseId !== ex.id) {
      entry = { id: uid(), exerciseId: ex.id, note: hevy ? g("exercise_notes") : g("notes"), sets: [] };
      wk.entries.push(entry);
    }
    const weight = hevy ? num(g("weight_kg")) : num(g("weight"));
    const rpe = num(g(hevy ? "rpe" : "rpe"));
    const reps = num(g("reps"));
    // Cardio: sin reps y con tiempo. La distancia de Strong viene en la unidad de sus pesos.
    const sec = num(g(hevy ? "duration_seconds" : "seconds"));
    const dist = hevy ? num(g("distance_km")) : num(g("distance"));
    const min = !reps && sec ? sec / 60 : null;
    const distKm = dist == null ? null : hevy ? dist : fromSpeed(dist, unit);
    entry.sets.push({
      id: uid(),
      kind: kindOf(hevy ? g("set_type") : g("set order")),
      weight: weight == null ? null : hevy ? weight : fromUnit(weight, unit),
      reps,
      rir: rpe == null ? null : Math.max(0, Math.round(10 - rpe)),
      done: true,
      ...(min ? { min: Math.round(min * 10) / 10, speed: distKm ? Math.round((distKm / (min / 60)) * 10) / 10 : null } : {}),
    });
  }
  return {
    workouts: [...byKey.values()].filter((w) => w.entries.length),
    newExercises: exercises.length - before,
    source: hevy ? "hevy" : "strong",
  };
}
