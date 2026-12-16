// Acciones sobre los datos que usan varias vistas: unidades, sets y ejercicios nuevos, y
// pasar de un entrenamiento del historial a la rutina.
import { dec1, distUnit, fromSpeed, fromUnit, speedUnit, toSpeed, toUnit, w, wInput } from "./format";
import { isCardio } from "./library";
import { app, uid } from "./store.svelte";
import { cardioSets, previous, working } from "./stats";
import type { Entry, PlanSet, Routine, WorkSet, Workout } from "./types";

export const unit = () => app.data.settings.unit;
/** Peso en la unidad elegida, como texto. */
export const fw = (kg: number | null | undefined) => w(kg, unit());
export const fwIn = (kg: number | null | undefined) => wInput(kg, unit());
/** Valores calculados (1RM estimado, promedios): un decimal como mucho. */
export const f1 = (kg: number) => String(+toUnit(kg, unit()).toFixed(1));
export const toKg = (v: number) => fromUnit(v, unit());
/** Velocidad (guardada en km/h) y distancia (km) en la unidad elegida. */
export const speedU = () => speedUnit(unit());
export const distU = () => distUnit(unit());
export const fsp = (kmh: number | null | undefined) => (kmh == null ? "" : dec1(toSpeed(kmh, unit())));
export const fdist = (km: number) => dec1(toSpeed(km, unit()));
export const toKmh = (v: number) => fromSpeed(v, unit());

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

/** Un set del historial pasado a la rutina: peso y reps, o minutos y velocidad si es cardio. */
const plan = (s: WorkSet): PlanSet =>
  s.min != null ? { weight: null, reps: null, min: s.min, speed: s.speed ?? null } : { weight: s.weight, reps: s.reps };

/** Los sets que cuentan de un ejercicio anotado (de fuerza o de cardio). */
const counted = (e: Entry) => [...working(e), ...cardioSets(e)];

/** Los sets de la ultima vez que se hizo el ejercicio, o vacios: tres de fuerza o uno de cardio. */
export function lastSets(exerciseId: string): PlanSet[] {
  const prev = previous(app.data.workouts, exerciseId, Date.now() + 1);
  const ws = prev ? counted(prev) : [];
  if (ws.length) return ws.map(plan);
  if (isCardio(app.exercise(exerciseId))) return [{ weight: null, reps: null, min: null, speed: null }];
  return Array.from({ length: 3 }, () => ({ weight: null, reps: null }));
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
    program: app.data.program,
    items: wk.entries.map((e) => ({
      id: uid(),
      exerciseId: e.exerciseId,
      sets: counted(e).map(plan),
    })),
  };
}
