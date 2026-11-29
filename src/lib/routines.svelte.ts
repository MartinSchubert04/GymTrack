// La rutina que se arma en Home: dias con sus ejercicios y los sets de cada uno (peso y reps),
// cual toca hoy, y el registro. No hay "empezar" ni "terminar": tocar los numeros de un dia
// lo anota en el historial con fecha de hoy, dando por bueno lo que hay. Mientras sea el mismo
// dia, cada cambio actualiza ese registro; al dia siguiente queda fijo y el proximo cambio
// arma uno nuevo. Tambien el peso corporal del dia, que se carga desde Home.
import { app, uid } from "./store.svelte";
import { dayKey } from "./format";
import { lastSets, newSet } from "./actions.svelte";
import { toast } from "./ui.svelte";
import type { Entry, Routine, RoutineItem, Workout } from "./types";

/** Ultima vez que se hizo cada dia (por id de rutina). */
export function lastDone(): Map<string, number> {
  const m = new Map<string, number>();
  for (const w of app.data.workouts) if (w.routineId && !m.has(w.routineId)) m.set(w.routineId, w.start);
  return m;
}

/** El dia que sigue al ultimo que se hizo (vuelve al primero despues del ultimo). */
export function nextDayId(): string | null {
  const days = app.data.routines;
  if (!days.length) return null;
  const last = app.data.workouts.find((w) => w.routineId && days.some((r) => r.id === w.routineId));
  if (!last) return days[0].id;
  const i = days.findIndex((r) => r.id === last.routineId);
  return days[(i + 1) % days.length].id;
}

export function addDay(): Routine {
  const r: Routine = {
    id: uid(),
    name: `Day ${app.data.routines.length + 1}`,
    program: app.data.routines.at(-1)?.program ?? "My routine",
    items: [],
  };
  app.data.routines.push(r);
  return r;
}

export const newItem = (exerciseId: string): RoutineItem => ({ id: uid(), exerciseId, sets: lastSets(exerciseId) });

/** Mueve un elemento de una lista una posicion (d = -1 arriba, 1 abajo). */
export function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return;
  const [x] = list.splice(i, 1);
  list.splice(j, 0, x);
}

const today = () => dayKey(Date.now());

/** El dia ya esta anotado hoy (y su entrenamiento sigue en el historial). */
export function loggedToday(day: Routine): Workout | undefined {
  if (day.log?.date !== today()) return undefined;
  return app.data.workouts.find((w) => w.id === day.log!.workoutId);
}

export const skipped = (it: RoutineItem) => it.skip === today();

/**
 * Anota el dia en el historial con lo que tiene ahora: cada ejercicio no tachado, con los sets
 * que tienen reps. Si ya estaba anotado hoy, lo reemplaza (conserva las notas de cada
 * ejercicio). Sin nada para anotar, saca el de hoy.
 */
export function logDay(day: Routine) {
  const wk = loggedToday(day);
  const notes = new Map((wk?.entries ?? []).map((e) => [e.exerciseId, e.note]));
  const entries: Entry[] = day.items
    .filter((it) => !skipped(it))
    .map((it) => ({
      id: uid(),
      exerciseId: it.exerciseId,
      note: notes.get(it.exerciseId) ?? "",
      sets: it.sets.filter((s) => (s.reps ?? 0) > 0).map((s) => newSet({ weight: s.weight ?? 0, reps: s.reps })),
    }))
    .filter((e) => e.sets.length);
  if (!entries.length) return unlog(day);
  const now = Date.now();
  if (wk) {
    Object.assign(wk, { name: day.name, end: now, entries });
    return;
  }
  const fresh: Workout = { id: uid(), name: day.name, start: now, end: now, routineId: day.id, note: "", entries };
  app.data.workouts = [fresh, ...app.data.workouts];
  day.log = { date: today(), workoutId: fresh.id };
}

/** Despues de un cambio que no es de numeros (tachar, mover, reemplazar): si ya se anoto hoy, se actualiza. */
export function relog(day: Routine) {
  if (loggedToday(day)) logDay(day);
}

/** Saca del historial lo anotado hoy desde este dia. */
export function unlog(day: Routine) {
  const wk = loggedToday(day);
  if (wk) app.data.workouts = app.data.workouts.filter((w) => w.id !== wk.id);
  day.log = undefined;
}

/** Peso corporal de un dia (hoy por defecto): si ya habia uno ese dia, lo reemplaza. */
export function logBody(kg: number, day = dayKey(Date.now())) {
  const existing = app.data.body.find((b) => b.date === day);
  if (existing) existing.weight = kg;
  else app.data.body.push({ id: uid(), date: day, weight: kg });
  toast("Body weight saved", "ok");
}
