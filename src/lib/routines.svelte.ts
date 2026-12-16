// La rutina que se arma en Home: dias con sus ejercicios y los sets de cada uno (peso y reps),
// cual toca hoy, y el registro. No hay "empezar" ni "terminar": tocar los numeros de un dia
// lo anota en el historial con fecha de hoy, dando por bueno lo que hay. Mientras sea el mismo
// dia, cada cambio actualiza ese registro; al dia siguiente queda fijo y el proximo cambio
// arma uno nuevo. Puede haber varias rutinas guardadas (cada dia dice de cual es en `program`);
// Home muestra la elegida. Tambien el peso corporal del dia, que se carga desde Home.
import { app, uid } from "./store.svelte";
import { dayKey } from "./format";
import { lastSets, newSet } from "./actions.svelte";
import { filled } from "./stats";
import { toast } from "./ui.svelte";
import type { Entry, Routine, RoutineItem, Workout } from "./types";

/** Ultima vez que se hizo cada dia (por id de rutina). */
export function lastDone(): Map<string, number> {
  const m = new Map<string, number>();
  for (const w of app.data.workouts) if (w.routineId && !m.has(w.routineId)) m.set(w.routineId, w.start);
  return m;
}

/** Los dias de la rutina elegida, en orden. */
export const days = () => app.data.routines.filter((r) => r.program === app.data.program);

/** Las rutinas guardadas con sus dias, en el orden en que aparecen (la elegida, aunque este vacia). */
export function programs(): { name: string; days: Routine[] }[] {
  const m = new Map<string, Routine[]>([[app.data.program, []]]);
  for (const r of app.data.routines) {
    if (!m.has(r.program)) m.set(r.program, []);
    m.get(r.program)!.push(r);
  }
  return [...m].map(([name, days]) => ({ name, days })).filter((p) => p.days.length || p.name === app.data.program);
}

const taken = (name: string) => name === app.data.program || app.data.routines.some((r) => r.program === name);

/** Un nombre que no use otra rutina: "Base", "Base 2", "Base 3"... */
function freeName(base: string) {
  if (!taken(base)) return base;
  let n = 2;
  while (taken(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/** Cambia el nombre de una rutina (en todos sus dias). Falso si el nombre ya lo usa otra. */
export function renameProgram(from: string, to: string): boolean {
  to = to.trim();
  if (!to || to === from) return true;
  if (taken(to)) {
    toast(`There's already a routine called ${to}`, "bad");
    return false;
  }
  for (const r of app.data.routines) if (r.program === from) r.program = to;
  if (app.data.program === from) app.data.program = to;
  return true;
}

/** Rutina nueva, vacia, y pasa a ser la de Home. */
export function newProgram() {
  app.data.program = freeName("New routine");
}

/** Guarda una copia de una rutina (dias, ejercicios y sets), sin los registros de hoy. */
export function copyProgram(name: string): string {
  const copy = freeName(`${name} copy`);
  const fresh = app.data.routines
    .filter((r) => r.program === name)
    .map((r): Routine => {
      const { log: _, ...rest } = $state.snapshot(r);
      return { ...rest, id: uid(), program: copy, items: rest.items.map((it) => ({ id: uid(), exerciseId: it.exerciseId, sets: it.sets })) };
    });
  app.data.routines.push(...fresh);
  return copy;
}

/** Borra una rutina y sus dias (lo anotado queda en el historial). Si era la de Home, pasa a otra. */
export function deleteProgram(name: string) {
  app.data.routines = app.data.routines.filter((r) => r.program !== name);
  if (app.data.program === name) app.data.program = app.data.routines[0]?.program ?? freeName("My routine");
}

/** El dia que sigue al ultimo que se hizo (vuelve al primero despues del ultimo). */
export function nextDayId(): string | null {
  const list = days();
  if (!list.length) return null;
  const last = app.data.workouts.find((w) => w.routineId && list.some((r) => r.id === w.routineId));
  if (!last) return list[0].id;
  const i = list.findIndex((r) => r.id === last.routineId);
  return list[(i + 1) % list.length].id;
}

export function addDay(): Routine {
  const r: Routine = {
    id: uid(),
    name: `Day ${days().length + 1}`,
    program: app.data.program,
    items: [],
  };
  app.data.routines.push(r);
  return r;
}

/** Sube (-1) o baja (1) un dia dentro de su rutina. */
export function moveDay(day: Routine, d: -1 | 1) {
  const all = app.data.routines;
  const mine = all.filter((r) => r.program === day.program);
  const other = mine[mine.findIndex((r) => r.id === day.id) + d];
  if (!other) return;
  const i = all.findIndex((r) => r.id === day.id);
  const j = all.findIndex((r) => r.id === other.id);
  [all[i], all[j]] = [all[j], all[i]];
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
 * que tienen reps (o minutos, si es cardio). Si ya estaba anotado hoy, lo reemplaza (conserva las notas de cada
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
      sets: it.sets
        .filter(filled)
        .map((s) => newSet((s.min ?? 0) > 0 ? { min: s.min, speed: s.speed ?? null } : { weight: s.weight ?? 0, reps: s.reps })),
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
