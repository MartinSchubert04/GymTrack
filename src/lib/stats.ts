// Calculos sobre el historial: 1RM estimado, series por ejercicio, records, volumen semanal,
// sugerencia de carga (doble progresion) y ejercicios parecidos.
import { weekStart, dayKey } from "./format";
import type { Entry, Exercise, Formula, Muscle, Settings, WorkSet, Workout } from "./types";

export function e1rm(weight: number, reps: number, f: Formula = "epley"): number {
  if (!(weight > 0) || !(reps > 0)) return 0;
  if (reps === 1) return weight;
  if (f === "brzycki") return reps >= 37 ? weight : (weight * 36) / (37 - reps);
  return weight * (1 + reps / 30);
}

/** Peso que da un 1RM dado a tantas reps (inversa de e1rm). */
export function weightFor(oneRm: number, reps: number, f: Formula = "epley"): number {
  if (reps <= 1) return oneRm;
  if (f === "brzycki") return (oneRm * (37 - reps)) / 36;
  return oneRm / (1 + reps / 30);
}

/** Sets que cuentan: hechos, no de calentamiento, con reps. */
export const working = (e: Entry): WorkSet[] =>
  e.sets.filter((s) => s.done && s.kind !== "warmup" && (s.reps ?? 0) > 0);

export interface Session {
  workoutId: string;
  start: number;
  sets: WorkSet[];
  e1rm: number;
  topWeight: number;
  topReps: number;
  volume: number;
  maxReps: number;
  totalReps: number;
}

/** Una fila por entrenamiento que tuvo ese ejercicio, de la mas vieja a la mas nueva. */
export function sessions(workouts: Workout[], exerciseId: string, f: Formula): Session[] {
  const out: Session[] = [];
  for (const wk of workouts) {
    const sets = wk.entries.filter((e) => e.exerciseId === exerciseId).flatMap(working);
    if (!sets.length) continue;
    let best = 0,
      topWeight = 0,
      topReps = 0,
      volume = 0,
      maxReps = 0,
      totalReps = 0;
    for (const s of sets) {
      const wt = s.weight ?? 0,
        r = s.reps ?? 0;
      best = Math.max(best, e1rm(wt, r, f));
      if (wt > topWeight || (wt === topWeight && r > topReps)) {
        topWeight = wt;
        topReps = r;
      }
      volume += wt * r;
      maxReps = Math.max(maxReps, r);
      totalReps += r;
    }
    out.push({ workoutId: wk.id, start: wk.start, sets, e1rm: best, topWeight, topReps, volume, maxReps, totalReps });
  }
  return out.sort((a, b) => a.start - b.start);
}

export interface Best {
  e1rm: number;
  weight: number;
  reps: number;
}

/** Mejores marcas de cada ejercicio con entrenamientos anteriores a `before`. */
export function bests(workouts: Workout[], f: Formula, before = Infinity): Map<string, Best> {
  const m = new Map<string, Best>();
  for (const wk of workouts) {
    if (wk.start >= before) continue;
    for (const e of wk.entries) {
      for (const s of working(e)) {
        const b = m.get(e.exerciseId) ?? { e1rm: 0, weight: 0, reps: 0 };
        const wt = s.weight ?? 0,
          r = s.reps ?? 0;
        b.e1rm = Math.max(b.e1rm, e1rm(wt, r, f));
        b.weight = Math.max(b.weight, wt);
        b.reps = Math.max(b.reps, r);
        m.set(e.exerciseId, b);
      }
    }
  }
  return m;
}

export type PrKind = "e1rm" | "weight" | "reps";

/** Que record rompe un set contra las marcas anteriores. Sin historial no hay record. */
export function prOf(s: WorkSet, best: Best | undefined, f: Formula): PrKind | null {
  if (!best || !s.done || s.kind === "warmup" || !(s.reps! > 0)) return null;
  const wt = s.weight ?? 0;
  if (wt > 0 && e1rm(wt, s.reps!, f) > best.e1rm + 1e-6) return "e1rm";
  if (wt > best.weight + 1e-6) return "weight";
  if (wt === 0 && best.weight === 0 && s.reps! > best.reps) return "reps";
  return null;
}

export interface PrEvent {
  workoutId: string;
  start: number;
  exerciseId: string;
  kind: PrKind;
  weight: number;
  reps: number;
  e1rm: number;
}

/** Todos los records en orden, para el inicio y para marcar entrenamientos. */
export function prEvents(workouts: Workout[], f: Formula): PrEvent[] {
  const asc = [...workouts].sort((a, b) => a.start - b.start);
  const best = new Map<string, Best>();
  const out: PrEvent[] = [];
  for (const wk of asc) {
    const found = new Map<string, PrEvent>();
    const updates: [string, WorkSet][] = [];
    for (const e of wk.entries) {
      for (const s of working(e)) {
        const k = prOf(s, best.get(e.exerciseId), f);
        updates.push([e.exerciseId, s]);
        if (!k) continue;
        const ev: PrEvent = {
          workoutId: wk.id,
          start: wk.start,
          exerciseId: e.exerciseId,
          kind: k,
          weight: s.weight ?? 0,
          reps: s.reps ?? 0,
          e1rm: e1rm(s.weight ?? 0, s.reps ?? 0, f),
        };
        const prev = found.get(e.exerciseId);
        if (!prev || ev.e1rm > prev.e1rm || (ev.e1rm === prev.e1rm && ev.reps > prev.reps)) found.set(e.exerciseId, ev);
      }
    }
    for (const [id, s] of updates) {
      const b = best.get(id) ?? { e1rm: 0, weight: 0, reps: 0 };
      b.e1rm = Math.max(b.e1rm, e1rm(s.weight ?? 0, s.reps ?? 0, f));
      b.weight = Math.max(b.weight, s.weight ?? 0);
      b.reps = Math.max(b.reps, s.reps ?? 0);
      best.set(id, b);
    }
    out.push(...found.values());
  }
  return out;
}

/** Mejor peso real levantado para 1..12 reps (al menos esas reps). */
export function repMaxes(list: Session[]): { reps: number; weight: number; start: number }[] {
  const out = [];
  for (let r = 1; r <= 12; r++) {
    let weight = 0,
      start = 0;
    for (const s of list)
      for (const set of s.sets)
        if ((set.reps ?? 0) >= r && (set.weight ?? 0) > weight) {
          weight = set.weight ?? 0;
          start = s.start;
        }
    out.push({ reps: r, weight, start });
  }
  return out;
}

/** Ultima vez que se hizo el ejercicio antes de `before`: sus sets, para la columna Previous. */
export function previous(workouts: Workout[], exerciseId: string, before: number): Entry | null {
  for (const wk of workouts) {
    if (wk.start >= before) continue;
    const e = wk.entries.find((x) => x.exerciseId === exerciseId && x.sets.some((s) => s.done));
    if (e) return e;
  }
  return null;
}

export interface WorkoutSummary {
  sets: number;
  volume: number;
  reps: number;
  duration: number;
}

export function summary(wk: Workout): WorkoutSummary {
  let sets = 0,
    volume = 0,
    reps = 0;
  for (const e of wk.entries)
    for (const s of working(e)) {
      sets++;
      reps += s.reps ?? 0;
      volume += (s.weight ?? 0) * (s.reps ?? 0);
    }
  return { sets, volume, reps, duration: (wk.end ?? Date.now()) - wk.start };
}

/** Sets por musculo en la semana que empieza en `from` (secundarios cuentan 0.5). */
export function muscleSets(
  workouts: Workout[],
  ex: (id: string) => Exercise,
  from: number,
  to = from + 7 * 86_400_000,
): Map<Muscle, number> {
  const m = new Map<Muscle, number>();
  for (const wk of workouts) {
    if (wk.start < from || wk.start >= to) continue;
    for (const e of wk.entries) {
      const n = working(e).length;
      if (!n) continue;
      const x = ex(e.exerciseId);
      m.set(x.muscle, (m.get(x.muscle) ?? 0) + n);
      for (const s of x.secondary) m.set(s, (m.get(s) ?? 0) + n / 2);
    }
  }
  return m;
}

/** Sets por dia, para el mapa de calor. */
export function setsByDay(workouts: Workout[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const wk of workouts) {
    const k = dayKey(wk.start);
    m.set(k, (m.get(k) ?? 0) + summary(wk).sets);
  }
  return m;
}

/** Semanas seguidas (hasta esta o la anterior) con al menos un entrenamiento. */
export function weekStreak(workouts: Workout[], now = Date.now()): number {
  const weeks = new Set(workouts.map((w) => weekStart(w.start)));
  let wk = weekStart(now);
  if (!weeks.has(wk)) wk -= 7 * 86_400_000;
  let n = 0;
  while (weeks.has(wk)) {
    n++;
    wk = weekStart(wk - 3 * 86_400_000);
  }
  return n;
}

// ---------- sugerencia de carga ----------

/** Cuanto subir segun equipo y musculo (en kg, o lb si la unidad es lb). */
export function increment(ex: Exercise, s: Settings): number {
  const lower = ["quads", "hamstrings", "glutes"].includes(ex.muscle) || ex.pattern === "hinge";
  if (s.unit === "lb") return ex.equipment === "barbell" && lower ? 10 : 5;
  if (ex.equipment === "barbell") return lower ? 5 : 2.5;
  if (ex.equipment === "dumbbell") return 2;
  return 2.5;
}

export interface Suggestion {
  weight: number; // kg
  reps: number;
  why: string;
}

/**
 * Doble progresion (como en los programas de Jeff Nippard): con todos los sets de trabajo
 * en el tope del rango de reps, sube la carga y vuelve al piso del rango; si no, misma
 * carga y una rep mas.
 */
export function suggest(
  ex: Exercise,
  prev: Entry | null,
  target: Entry["target"],
  s: Settings,
  toKg: (v: number) => number,
  fmt: (kg: number) => string,
): Suggestion | null {
  if (!prev) return null;
  const sets = working(prev).filter((x) => x.kind === "normal" || x.kind === "failure");
  if (!sets.length) return null;
  const top = Math.max(...sets.map((x) => x.weight ?? 0));
  const atTop = sets.filter((x) => (x.weight ?? 0) === top);
  const minReps = Math.min(...atTop.map((x) => x.reps ?? 0));
  const unit = s.unit;
  if (top === 0) {
    const reps = minReps + 1;
    return { weight: 0, reps, why: `Last time ${minReps} reps: aim for ${reps}` };
  }
  if (target) {
    if (minReps >= target.repMax) {
      const inc = increment(ex, s);
      const next = top + toKg(inc);
      return {
        weight: next,
        reps: target.repMin,
        why: `Hit ${target.repMax} reps on every set: add ${inc} ${unit}`,
      };
    }
    if (minReps < target.repMin) {
      return { weight: top, reps: target.repMin, why: `Below ${target.repMin} reps last time: keep ${fmt(top)} ${unit}` };
    }
    const reps = Math.min(target.repMax, minReps + 1);
    return { weight: top, reps, why: `Same load, beat ${minReps} reps` };
  }
  return { weight: top, reps: minReps + 1, why: `Same load, beat ${minReps} reps` };
}

// ---------- ejercicios parecidos ----------

export interface Similar {
  ex: Exercise;
  score: number;
  kind: "variant" | "same-muscles";
  why: string;
}

const EQUIP_LABEL: Record<string, string> = {
  barbell: "barbell",
  dumbbell: "dumbbells",
  machine: "a machine",
  cable: "cables",
  smith: "the Smith machine",
  bodyweight: "bodyweight",
  other: "other equipment",
};

/**
 * Recomendaciones para reemplazar o complementar un ejercicio:
 * - variant: mismo patron de movimiento (Bench Press → Dumbbell Bench Press, Machine Chest Press).
 * - same-muscles: otro movimiento con el mismo musculo principal (Bench Press → Cable Fly, Dips).
 * Los que ya se hicieron alguna vez suben un poco: es mas facil cambiar a algo conocido.
 */
export function similar(target: Exercise, all: Exercise[], used: Set<string> = new Set()): Similar[] {
  const out: Similar[] = [];
  const sec = new Set(target.secondary);
  for (const ex of all) {
    if (ex.id === target.id || ex.hidden) continue;
    const samePattern = ex.pattern === target.pattern && ex.pattern !== "other";
    const sameMuscle = ex.muscle === target.muscle;
    if (!samePattern && !sameMuscle) continue;
    let score = 0;
    if (samePattern) score += 6;
    if (sameMuscle) score += 4;
    const overlap = ex.secondary.filter((m) => sec.has(m)).length;
    score += overlap;
    if (ex.equipment !== target.equipment) score += samePattern ? 0.5 : 0;
    if (used.has(ex.id)) score += 0.75;
    const kind = samePattern ? "variant" : "same-muscles";
    const why =
      kind === "variant"
        ? ex.equipment === target.equipment
          ? "Same movement, different angle or grip"
          : `Same movement with ${EQUIP_LABEL[ex.equipment]}`
        : overlap
          ? "Same target muscles, different movement"
          : "Same main muscle, different movement";
    out.push({ ex, score, kind, why });
  }
  return out.sort((a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name));
}

/** Para el volumen semanal: ejercicios para el musculo que va atrasado. */
export function forMuscle(m: Muscle, all: Exercise[], used: Set<string>): Exercise[] {
  return all
    .filter((e) => !e.hidden && e.muscle === m)
    .sort((a, b) => Number(used.has(b.id)) - Number(used.has(a.id)) || a.name.localeCompare(b.name));
}
