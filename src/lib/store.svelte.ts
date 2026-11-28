// Estado de la app. Un solo objeto reactivo; cualquier cambio se guarda en IndexedDB a los
// 400 ms. Las vistas leen y escriben `app.data` directamente.
import * as db from "./db";
import { LIBRARY } from "./library";
import type { Data, Exercise, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  unit: "kg",
  theme: "default",
  restDefault: 120,
  barKg: 20,
  plates: [25, 20, 15, 10, 5, 2.5, 1.25],
  formula: "epley",
  volumeMin: 10,
  volumeMax: 20,
  vibrate: true,
};

export function emptyData(): Data {
  return {
    version: 2,
    exercises: structuredClone(LIBRARY),
    workouts: [],
    routines: [],
    body: [],
    settings: { ...DEFAULT_SETTINGS },
    active: null,
  };
}

/** Completa datos viejos o importados con lo que falte (ejercicios nuevos, ajustes nuevos). */
export function normalize(d: Partial<Data>): Data {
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
  const routines = (d.routines ?? []).filter((r) => (d.version ?? 1) >= 2 || !STARTER.includes(r.id));
  return {
    version: 2,
    exercises,
    workouts: (d.workouts ?? []).sort((a, b) => b.start - a.start),
    routines,
    body: d.body ?? [],
    settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
    active: d.active ?? null,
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

  replace(d: Partial<Data>) {
    this.data = normalize(d);
  }
}

export const app = new App();

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
