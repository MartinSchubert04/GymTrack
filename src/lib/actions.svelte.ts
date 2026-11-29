// Acciones sobre los datos que usan varias vistas: unidades, sets y ejercicios nuevos, y
// pasar de un entrenamiento del historial a la rutina.
import { fromUnit, toUnit, w, wInput } from "./format";
import { app, uid } from "./store.svelte";
import { previous, working } from "./stats";
import type { Entry, PlanSet, Routine, WorkSet, Workout } from "./types";

export const unit = () => app.data.settings.unit;
/** Peso en la unidad elegida, como texto. */
export const fw = (kg: number | null | undefined) => w(kg, unit());
export const fwIn = (kg: number | null | undefined) => wInput(kg, unit());
/** Valores calculados (1RM estimado, promedios): un decimal como mucho. */
export const f1 = (kg: number) => String(+toUnit(kg, unit()).toFixed(1));
export const toKg = (v: number) => fromUnit(v, unit());

/** Un set del historial. Todo lo que se anota se da por hecho. */
export const newSet = (p: Partial<WorkSet> = {}): WorkSet => ({
  id: uid(),
  kind: "normal",
  weight: null,
  reps: null,
  rir: null,
  done: true,
  ...p,
});

/** Los sets de la ultima vez que se hizo el ejercicio (peso y reps), o tres vacios. */
export function lastSets(exerciseId: string): PlanSet[] {
  const prev = previous(app.data.workouts, exerciseId, Date.now() + 1);
  const ws = prev ? working(prev) : [];
  return ws.length ? ws.map((s) => ({ weight: s.weight, reps: s.reps })) : Array.from({ length: 3 }, () => ({ weight: null, reps: null }));
}

/** Un ejercicio nuevo en un entrenamiento del historial, con los sets de la ultima vez. */
export function newEntry(exerciseId: string): Entry {
  return { id: uid(), exerciseId, note: "", sets: lastSets(exerciseId).map((s) => newSet(s)) };
}

/** Rutina a partir de un entrenamiento hecho (como "Save as routine" en Hevy). */
export function routineFrom(wk: Workout): Routine {
  return {
    id: uid(),
    name: wk.name,
    program: app.data.routines.at(-1)?.program ?? "My routine",
    items: wk.entries.map((e) => ({
      id: uid(),
      exerciseId: e.exerciseId,
      sets: working(e).map((s) => ({ weight: s.weight, reps: s.reps })),
    })),
  };
}
