// Acciones sobre los datos que usan varias vistas.
import { fromUnit, toUnit, w, wInput } from "./format";
import { app, uid } from "./store.svelte";
import { previous, working } from "./stats";
import type { Entry, Routine, WorkSet, Workout } from "./types";

export const unit = () => app.data.settings.unit;
/** Peso en la unidad elegida, como texto. */
export const fw = (kg: number | null | undefined) => w(kg, unit());
export const fwIn = (kg: number | null | undefined) => wInput(kg, unit());
/** Valores calculados (1RM estimado, promedios): un decimal como mucho. */
export const f1 = (kg: number) => String(+toUnit(kg, unit()).toFixed(1));
export const toKg = (v: number) => fromUnit(v, unit());

export const newSet = (p: Partial<WorkSet> = {}): WorkSet => ({
  id: uid(),
  kind: "normal",
  weight: null,
  reps: null,
  rir: null,
  done: false,
  ...p,
});

/**
 * Una entrada nueva: los calentamientos de la ultima vez y la cantidad de sets de trabajo de la
 * rutina (o de la ultima vez, o 3).
 */
export function newEntry(exerciseId: string, target?: Entry["target"], sets?: number): Entry {
  const prev = previous(app.data.workouts, exerciseId, Date.now() + 1);
  const warm = prev ? prev.sets.filter((s) => s.done && s.kind === "warmup").length : 0;
  const n = sets ?? (prev ? Math.max(1, working(prev).filter((s) => s.kind !== "warmup").length) : 3);
  return {
    id: uid(),
    exerciseId,
    note: "",
    target,
    sets: [...Array.from({ length: warm }, () => newSet({ kind: "warmup" })), ...Array.from({ length: n }, () => newSet())],
  };
}

export function startWorkout(r?: Routine) {
  const now = Date.now();
  const wk: Workout = {
    id: uid(),
    name: r?.name ?? defaultName(now),
    start: now,
    end: null,
    routineId: r?.id ?? null,
    note: "",
    entries: r
      ? r.items.map((it) =>
          newEntry(it.exerciseId, { repMin: it.repMin, repMax: it.repMax, rir: it.rir, rest: it.rest }, it.sets),
        )
      : [],
  };
  app.data.active = wk;
}

function defaultName(t: number) {
  const h = new Date(t).getHours();
  return h < 12 ? "Morning Workout" : h < 18 ? "Afternoon Workout" : "Evening Workout";
}

/** Guarda el entrenamiento en curso. Los sets sin marcar se descartan. */
export function finishWorkout(): Workout | null {
  const wk = app.data.active;
  if (!wk) return null;
  const saved: Workout = $state.snapshot(wk) as Workout;
  saved.end = Date.now();
  saved.entries = saved.entries
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => e.sets.length);
  app.data.active = null;
  if (!saved.entries.length) return null;
  app.data.workouts = [saved, ...app.data.workouts].sort((a, b) => b.start - a.start);
  return saved;
}

/** Rutina a partir de un entrenamiento hecho (como "Save as routine" en Hevy). */
export function routineFrom(wk: Workout): Routine {
  return {
    id: uid(),
    name: wk.name,
    program: app.data.routines.at(-1)?.program ?? "My routine",
    items: wk.entries.map((e) => {
      const reps = working(e).map((s) => s.reps ?? 0);
      const lo = reps.length ? Math.min(...reps) : 8;
      const hi = reps.length ? Math.max(...reps) : 12;
      return {
        id: uid(),
        exerciseId: e.exerciseId,
        sets: Math.max(1, working(e).length),
        repMin: e.target?.repMin ?? lo,
        repMax: e.target?.repMax ?? Math.max(hi, lo + 2),
        rir: e.target?.rir ?? 1,
        rest: e.target?.rest ?? app.data.settings.restDefault,
      };
    }),
  };
}
