// La rutina que se arma en Home: dias (rutinas) con sus ejercicios, cual toca hoy y empezar
// a entrenar. Tambien el peso corporal del dia, que se carga desde Home.
import { app, uid } from "./store.svelte";
import { dayKey } from "./format";
import { startWorkout } from "./actions.svelte";
import { askNotifications } from "./native";
import { nav } from "./nav.svelte";
import { ask, toast, unlockAudio } from "./ui.svelte";
import type { Routine, RoutineItem } from "./types";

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

export const newItem = (exerciseId: string): RoutineItem => ({
  id: uid(),
  exerciseId,
  sets: 3,
  repMin: 8,
  repMax: 12,
  rir: 1,
  rest: app.data.settings.restDefault,
});

/** Mueve un elemento de una lista una posicion (d = -1 arriba, 1 abajo). */
export function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return;
  const [x] = list.splice(i, 1);
  list.splice(j, 0, x);
}

/** Empieza un entrenamiento (de un dia o vacio) y abre la pantalla del registro. */
export async function begin(r?: Routine) {
  if (
    app.data.active &&
    !(await ask({ title: "Replace current workout?", body: "There's a workout in progress.", confirm: "Replace", danger: true }))
  )
    return;
  unlockAudio();
  askNotifications();
  startWorkout(r);
  nav.push({ name: "active" });
}

/** Peso corporal de un dia (hoy por defecto): si ya habia uno ese dia, lo reemplaza. */
export function logBody(kg: number, day = dayKey(Date.now())) {
  const existing = app.data.body.find((b) => b.date === day);
  if (existing) existing.weight = kg;
  else app.data.body.push({ id: uid(), date: day, weight: kg });
  toast("Body weight saved", "ok");
}
