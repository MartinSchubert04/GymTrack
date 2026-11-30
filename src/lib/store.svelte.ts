// Estado de la app. Un solo objeto reactivo; cualquier cambio se guarda en IndexedDB a los
// 400 ms. Las vistas leen y escriben `app.data` directamente.
import * as db from "./db";
import { LIBRARY } from "./library";
import { working } from "./stats";
import type { Data, Exercise, PlanSet, Routine, Settings, Workout } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  unit: "kg",
  theme: "default",
  barKg: 20,
  plates: [25, 20, 15, 10, 5, 2.5, 1.25],
  formula: "epley",
  volumeMin: 10,
  volumeMax: 20,
};

export function emptyData(): Data {
  return {
    version: 3,
    exercises: structuredClone(LIBRARY),
    workouts: [],
    routines: [],
    program: "My routine",
    body: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Datos de antes de la version 3 (app 2.0.0): el entrenamiento en curso y los ejercicios de la rutina con sets como numero. */
type Legacy = Partial<Data> & { active?: Workout | null };

/**
 * Hasta la 1.x cada ejercicio de la rutina tenia cantidad de sets y rango de reps; ahora tiene
 * los sets con su peso y reps. Se arman con los de la ultima vez que se hizo (o vacios).
 */
function migrateRoutine(r: Routine, workouts: Workout[]): Routine {
  for (const it of r.items) {
    const old = it.sets as unknown;
    if (Array.isArray(old)) continue;
    const n = Math.max(1, Number(old) || 3);
    const last = workouts.flatMap((w) => w.entries.filter((e) => e.exerciseId === it.exerciseId)).find((e) => working(e).length);
    const ws = last ? working(last) : [];
    it.sets = Array.from({ length: n }, (_, i): PlanSet => {
      const s = ws[i] ?? ws.at(-1);
      return { weight: s?.weight ?? null, reps: s?.reps ?? null };
    });
  }
  return r;
}

/** Completa datos viejos o importados con lo que falte (ejercicios nuevos, ajustes nuevos). */
export function normalize(d: Legacy): Data {
  const base = emptyData();
  const exercises = d.exercises?.length ? d.exercises : base.exercises;
  const known = new Set(exercises.map((e) => e.id));
  for (const e of LIBRARY) if (!known.has(e.id)) exercises.push(structuredClone(e));
  const lib = new Map(LIBRARY.map((e) => [e.id, e]));
  for (const e of exercises) {
    e.pattern ??= lib.get(e.id)?.pattern ?? "other";
    e.secondary ??= [];
  }
  // Version 1 venia con 7 rutinas de ejemplo (Upper / Lower y PPL): se sacan, la app arranca
  // vacia y cada uno arma las suyas.
  const STARTER = ["upper-a", "lower-a", "upper-b", "lower-b", "push", "pull", "legs"];
  const workouts = (d.workouts ?? []).sort((a, b) => b.start - a.start);
  // Un entrenamiento que quedo en curso al actualizar: sus sets marcados pasan al historial.
  const active = d.active;
  if (active) {
    active.entries = active.entries.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length);
    if (active.entries.length) workouts.unshift({ ...active, end: active.end ?? active.start });
  }
  const routines = (d.routines ?? [])
    .filter((r) => (d.version ?? 1) >= 2 || !STARTER.includes(r.id))
    .map((r) => migrateRoutine(r, workouts));
  // Un dia sin programa quedaria fuera de toda rutina: va a la primera.
  const fallback = routines.find((r) => r.program)?.program ?? base.program;
  for (const r of routines) r.program ||= fallback;
  return {
    version: 3,
    exercises,
    workouts,
    routines,
    // Antes de 2.1 habia una sola rutina a la vista: se sigue viendo la de los dias que ya estaban.
    program: d.program || fallback,
    body: d.body ?? [],
    settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
  };
}

class App {
  data = $state<Data>(emptyData());
  ready = $state(false);

  exById = $derived(new Map<string, Exercise>(this.data.exercises.map((e) => [e.id, e])));

  async init() {
    const stored = await db.load<Data>();
    if (stored) this.data = normalize(stored);
    this.ready = true;
    db.persist();
    $effect.root(() => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      $effect(() => {
        const snap = $state.snapshot(this.data);
        clearTimeout(timer);
        timer = setTimeout(() => db.save(snap), 400);
      });
    });
  }

  exercise(id: string): Exercise {
    return this.exById.get(id) ?? { id, name: "Unknown exercise", muscle: "chest", secondary: [], equipment: "other", pattern: "other" };
  }

  replace(d: Legacy) {
    this.data = normalize(d);
  }
}

export const app = new App();

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
