// Datos de ejemplo: 16 semanas de Upper / Lower con progresion realista, para ver los
// graficos sin cargar nada. Determinista (misma semilla, mismos datos).
import { STARTER_ROUTINES } from "./library";
import { uid } from "./store.svelte";
import type { BodyEntry, Entry, Workout } from "./types";

const START: Record<string, number> = {
  "bench-press": 72.5,
  "barbell-row": 65,
  "overhead-press": 45,
  "lat-pulldown": 55,
  "lateral-raise": 8,
  "triceps-pushdown": 25,
  "db-curl": 12,
  squat: 90,
  "romanian-deadlift": 80,
  "leg-press": 160,
  "seated-leg-curl": 45,
  "standing-calf-raise": 70,
  "cable-crunch": 35,
  "incline-db-press": 26,
  "pull-up": 0,
  "chest-supported-row": 50,
  "cable-fly": 15,
  "cable-lateral-raise": 5,
  "overhead-triceps-extension": 20,
  "hammer-curl": 14,
  deadlift: 130,
  "bulgarian-split-squat": 16,
  "leg-extension": 50,
  "lying-leg-curl": 40,
  "seated-calf-raise": 40,
  "hanging-leg-raise": 0,
};

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function demoData(weeks = 16): { workouts: Workout[]; body: BodyEntry[] } {
  const rand = rng(42);
  const order = ["upper-a", "lower-a", "upper-b", "lower-b"];
  const days = [0, 1, 3, 4]; // lunes, martes, jueves, viernes
  const now = new Date();
  now.setHours(18, 30, 0, 0);
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7) - weeks * 7);

  // Estado de progresion por ejercicio: peso y reps actuales.
  const state = new Map<string, { w: number; r: number }>();
  const workouts: Workout[] = [];

  for (let wk = 0; wk <= weeks; wk++) {
    for (let i = 0; i < 4; i++) {
      if (rand() < 0.07) continue; // algun dia salteado
      const start = new Date(monday);
      start.setDate(monday.getDate() + wk * 7 + days[i]);
      start.setHours(18 + Math.floor(rand() * 2), Math.floor(rand() * 60));
      if (start.getTime() > Date.now() - 3600_000) continue;
      const r = STARTER_ROUTINES.find((x) => x.id === order[i])!;
      const entries: Entry[] = [];
      for (const it of r.items) {
        const st = state.get(it.exerciseId) ?? { w: START[it.exerciseId] ?? 20, r: it.repMin };
        const sets = [];
        const big = it.repMin <= 6;
        if (big && st.w > 0) {
          sets.push({ id: uid(), kind: "warmup" as const, weight: Math.round((st.w * 0.6) / 2.5) * 2.5, reps: 5, rir: null, done: true });
        }
        let allTop = true;
        for (let k = 0; k < it.sets; k++) {
          // Fatiga: los ultimos sets a veces salen con una rep menos.
          const reps = Math.max(it.repMin - 1, st.r - (k > 0 && rand() < 0.35 ? 1 : 0));
          if (reps < it.repMax) allTop = false;
          sets.push({ id: uid(), kind: "normal" as const, weight: st.w, reps, rir: it.rir, done: true });
        }
        entries.push({
          id: uid(),
          exerciseId: it.exerciseId,
          note: "",
          sets,
          target: { repMin: it.repMin, repMax: it.repMax, rir: it.rir, rest: it.rest },
        });
        // Progresion: tope del rango en todos los sets → sube carga; si no, +1 rep con chance.
        if (allTop) {
          const inc = st.w === 0 ? 0 : it.exerciseId.match(/squat|deadlift|leg-press/) ? 5 : st.w < 20 ? 1 : 2.5;
          state.set(it.exerciseId, inc ? { w: st.w + inc, r: it.repMin } : { w: 0, r: Math.min(st.r + 1, it.repMax + 4) });
        } else {
          state.set(it.exerciseId, { w: st.w, r: Math.min(it.repMax, st.r + (rand() < 0.7 ? 1 : 0)) });
        }
      }
      const minutes = 55 + Math.floor(rand() * 30);
      workouts.push({
        id: uid(),
        name: r.name,
        start: start.getTime(),
        end: start.getTime() + minutes * 60_000,
        routineId: r.id,
        note: "",
        entries,
      });
    }
  }

  const body: BodyEntry[] = [];
  let bw = 78.4;
  for (let d = weeks * 7; d >= 0; d--) {
    if (rand() < 0.3) continue;
    const t = new Date();
    t.setDate(t.getDate() - d);
    bw += 0.012 + (rand() - 0.5) * 0.35;
    const k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    body.push({ id: uid(), date: k, weight: Math.round(bw * 10) / 10 });
  }

  return { workouts: workouts.sort((a, b) => b.start - a.start), body };
}
