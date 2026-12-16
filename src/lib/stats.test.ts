// Tests de stats.ts: 1RM, sesiones, records, volumen semanal, cardio y ejercicios parecidos.
import { describe, expect, it } from "vitest";
import { LIBRARY } from "./library";
import { dayKey } from "./format";
import {
  bests,
  cardioSessions,
  filled,
  e1rm,
  forMuscle,
  muscleSets,
  prEvents,
  prOf,
  previous,
  repMaxes,
  sessions,
  setsByDay,
  similar,
  summary,
  weekStreak,
  weightFor,
  working,
} from "./stats";
import type { Exercise, SetKind, WorkSet, Workout } from "./types";

const DAY = 86_400_000;
let n = 0;

const set = (weight: number | null, reps: number | null, kind: SetKind = "normal", done = true): WorkSet => ({
  id: `s${n++}`,
  kind,
  weight,
  reps,
  rir: null,
  done,
});

const workout = (start: number, entries: [string, WorkSet[]][]): Workout => ({
  id: `w${n++}`,
  name: "Day",
  start,
  end: null,
  routineId: null,
  note: "",
  entries: entries.map(([exerciseId, sets]) => ({ id: `e${n++}`, exerciseId, note: "", sets })),
});

const t0 = new Date(2026, 10, 2, 10).getTime(); // lunes 2/11/2026

describe("1RM", () => {
  it("usa Epley o Brzycki", () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 10)).toBeCloseTo(133.33, 2);
    expect(e1rm(100, 10, "brzycki")).toBeCloseTo(133.33, 2);
    expect(e1rm(100, 40, "brzycki")).toBe(100);
    expect(e1rm(0, 10)).toBe(0);
    expect(e1rm(100, 0)).toBe(0);
  });

  it("weightFor es la inversa", () => {
    for (const f of ["epley", "brzycki"] as const) expect(weightFor(e1rm(80, 8, f), 8, f)).toBeCloseTo(80, 10);
    expect(weightFor(120, 1)).toBe(120);
  });
});

describe("historial", () => {
  const wks = [
    workout(t0, [["bench-press", [set(20, 10, "warmup"), set(80, 8), set(80, 7), set(85, 0)]]]),
    workout(t0 + 3 * DAY, [
      ["bench-press", [set(85, 6), set(90, 1, "normal", false)]],
      ["pull-up", [set(0, 10), set(0, 12)]],
    ]),
    workout(t0 + 7 * DAY, [["bench-press", [set(80, 10)]]]),
  ];

  it("working descarta calentamiento, no hechos y sin reps", () => {
    expect(working(wks[0].entries[0]).map((s) => [s.weight, s.reps])).toEqual([
      [80, 8],
      [80, 7],
    ]);
  });

  it("arma una sesion por entrenamiento, de la mas vieja a la mas nueva", () => {
    const s = sessions([...wks].reverse(), "bench-press", "epley");
    expect(s.map((x) => x.start)).toEqual([t0, t0 + 3 * DAY, t0 + 7 * DAY]);
    expect(s[0]).toMatchObject({ topWeight: 80, topReps: 8, volume: 1200, maxReps: 8, totalReps: 15 });
    expect(s[0].e1rm).toBeCloseTo(e1rm(80, 8), 10);
    expect(sessions(wks, "squat", "epley")).toEqual([]);
  });

  it("guarda las mejores marcas antes de una fecha", () => {
    const all = bests(wks, "epley");
    expect(all.get("bench-press")).toMatchObject({ weight: 85, reps: 10 });
    expect(all.get("pull-up")).toMatchObject({ weight: 0, reps: 12 });
    expect(bests(wks, "epley", t0 + DAY).get("bench-press")?.weight).toBe(80);
  });

  it("detecta records por 1RM, peso o reps", () => {
    const best = { e1rm: e1rm(80, 8), weight: 80, reps: 8 };
    expect(prOf(set(80, 9), best, "epley")).toBe("e1rm");
    expect(prOf(set(80, 8), best, "epley")).toBeNull();
    expect(prOf(set(80, 9, "warmup"), best, "epley")).toBeNull();
    expect(prOf(set(80, 9), undefined, "epley")).toBeNull();
    expect(prOf(set(0, 13), { e1rm: 0, weight: 0, reps: 12 }, "epley")).toBe("reps");
    expect(prOf(set(90, 1), { e1rm: 200, weight: 85, reps: 10 }, "epley")).toBe("weight");
  });

  it("lista los records en orden, uno por ejercicio y entrenamiento", () => {
    const ev = prEvents(wks, "epley");
    expect(ev.map((e) => [e.exerciseId, e.kind, e.weight, e.reps])).toEqual([
      ["bench-press", "e1rm", 85, 6],
      ["bench-press", "e1rm", 80, 10],
    ]);
  });

  it("rep maxes: mejor peso para al menos esas reps", () => {
    const rm = repMaxes(sessions(wks, "bench-press", "epley"));
    expect(rm).toHaveLength(12);
    expect(rm[0]).toEqual({ reps: 1, weight: 85, start: t0 + 3 * DAY });
    expect(rm[7]).toEqual({ reps: 8, weight: 80, start: t0 });
    expect(rm[11].weight).toBe(0);
  });

  it("previous devuelve la ultima vez antes de una fecha", () => {
    const desc = [...wks].reverse();
    expect(previous(desc, "bench-press", t0 + 7 * DAY)?.sets[0].weight).toBe(85);
    expect(previous(desc, "bench-press", t0)).toBeNull();
  });

  it("resume sets, volumen y reps", () => {
    expect(summary(wks[1])).toEqual({ sets: 3, volume: 510, reps: 28, minutes: 0 });
  });

  it("cuenta sets por musculo (secundarios a la mitad) y por dia", () => {
    const ex = (id: string) => LIBRARY.find((e) => e.id === id)!;
    const m = muscleSets(wks, ex, t0);
    expect(m.get("chest")).toBe(3);
    expect(m.get("triceps")).toBe(1.5);
    expect(m.get("back")).toBe(2);
    const byDay = setsByDay(wks);
    expect([...byDay.values()]).toEqual([2, 3, 1]);
  });

  it("cuenta semanas seguidas", () => {
    expect(weekStreak(wks, t0 + 8 * DAY)).toBe(2);
    // Esta semana todavia sin entrenar: cuenta desde la anterior.
    expect(weekStreak(wks, t0 + 15 * DAY)).toBe(2);
    expect(weekStreak(wks, t0 + 30 * DAY)).toBe(0);
  });
});

describe("ejercicios parecidos", () => {
  const bench = LIBRARY.find((e) => e.id === "bench-press")!;

  it("primero las variantes del mismo movimiento", () => {
    const s = similar(bench, LIBRARY);
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((x) => x.ex.id !== bench.id)).toBe(true);
    expect(s[0].kind).toBe("variant");
    const db = s.find((x) => x.ex.id === "db-bench-press")!;
    expect(db.why).toBe("Same movement with dumbbells");
    const fly = s.find((x) => x.ex.id === "cable-fly")!;
    expect(fly.kind).toBe("same-muscles");
    expect(fly.why).toBe("Same main muscle, different movement");
  });

  it("los ya usados suben y los ocultos no aparecen", () => {
    const hidden: Exercise = { ...LIBRARY.find((e) => e.id === "db-bench-press")!, id: "x", hidden: true };
    const s = similar(bench, [...LIBRARY, hidden], new Set(["machine-chest-press"]));
    expect(s.find((x) => x.ex.id === "x")).toBeUndefined();
    const score = (id: string) => s.find((x) => x.ex.id === id)!.score;
    expect(score("machine-chest-press")).toBeGreaterThan(similar(bench, LIBRARY).find((x) => x.ex.id === "machine-chest-press")!.score);
  });

  it("forMuscle pone primero los usados", () => {
    const list = forMuscle("chest", LIBRARY, new Set(["cable-fly"]));
    expect(list[0].id).toBe("cable-fly");
    expect(list.every((e) => e.muscle === "chest")).toBe(true);
  });
});

describe("cardio", () => {
  const run = (min: number | null, speed: number | null, done = true): WorkSet => ({ ...set(null, null, "normal", done), min, speed });
  const wks = [
    workout(10 * DAY, [["treadmill", [run(30, 10), run(10, 12)]]]),
    workout(3 * DAY, [
      ["treadmill", [run(20, 9), run(5, 20, false)]],
      ["bench-press", [set(80, 5)]],
    ]),
  ];

  it("sesiones con minutos, distancia y la velocidad mas alta", () => {
    const s = cardioSessions(wks, "treadmill");
    expect(s.map((x) => x.minutes)).toEqual([20, 40]);
    expect(s[1].km).toBeCloseTo(5 + 2, 10);
    expect(s[1].speed).toBe(12);
    expect(s[0].sets).toHaveLength(1);
  });

  it("no cuenta para fuerza pero si en el resumen y el mapa de calor", () => {
    expect(working(wks[0].entries[0])).toEqual([]);
    expect(summary(wks[1])).toMatchObject({ sets: 1, minutes: 20 });
    expect(setsByDay(wks).get(dayKey(10 * DAY))).toBe(2);
    expect(muscleSets(wks, (id) => LIBRARY.find((e) => e.id === id)!, 0, 20 * DAY).get("cardio")).toBeUndefined();
    expect(prEvents(wks, "epley").every((p) => p.exerciseId === "bench-press")).toBe(true);
  });

  it("un set anotado tiene reps o minutos", () => {
    expect(filled({ reps: 8, min: null })).toBe(true);
    expect(filled({ reps: null, min: 12 })).toBe(true);
    expect(filled({ reps: null })).toBe(false);
  });

  it("el cardio solo recomienda cardio", () => {
    const tread = LIBRARY.find((e) => e.id === "treadmill")!;
    const s = similar(tread, LIBRARY);
    expect(s.length).toBeGreaterThan(3);
    expect(s.every((x) => x.ex.muscle === "cardio")).toBe(true);
    const bench = LIBRARY.find((e) => e.id === "bench-press")!;
    expect(similar(bench, LIBRARY).some((x) => x.ex.muscle === "cardio")).toBe(false);
  });
});
