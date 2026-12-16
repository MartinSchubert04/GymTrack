// Tests de io.ts (CSV, importar de Strong y Hevy) y de normalize() en store.svelte.ts.
import { describe, expect, it } from "vitest";
import { LB } from "./format";
import { backupName, importCsv, matchExercise, parseCsv, toCsv } from "./io";
import { emptyData, normalize } from "./store.svelte";
import type { Exercise } from "./types";

const lib = () => emptyData().exercises;

describe("parseCsv", () => {
  it("respeta comillas, comillas dobles y saltos de linea", () => {
    expect(parseCsv('a,b,c\n1,"x, y","di ""hola""\nchau"\r\n\n')).toEqual([
      ["a", "b", "c"],
      ["1", "x, y", 'di "hola"\nchau'],
    ]);
  });

  it("detecta ; como separador y saca el BOM", () => {
    expect(parseCsv("﻿a;b\n1,5;2")).toEqual([
      ["a", "b"],
      ["1,5", "2"],
    ]);
  });
});

describe("toCsv", () => {
  it("exporta solo los sets hechos, con el nombre del ejercicio", () => {
    const d = emptyData();
    d.workouts.push({
      id: "w1",
      name: "Push",
      start: Date.UTC(2026, 10, 2, 10),
      end: null,
      routineId: null,
      note: "",
      entries: [
        {
          id: "e1",
          exerciseId: "bench-press",
          note: 'pausa, "lenta"',
          sets: [
            { id: "a", kind: "normal", weight: 80, reps: 8, rir: 2, done: true },
            { id: "b", kind: "normal", weight: 80, reps: null, rir: null, done: false },
          ],
        },
      ],
    });
    const rows = parseCsv(toCsv(d));
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(["2026-11-02T10:00:00.000Z", "Push", "Bench Press", "1", "normal", "80", "8", "2", 'pausa, "lenta"', "", ""]);
  });

  it("nombra la copia con la fecha", () => {
    expect(backupName("json")).toMatch(/^gymtrack-\d{4}-\d{2}-\d{2}\.json$/);
  });
});

describe("matchExercise", () => {
  it("encuentra por nombre exacto o con el equipo entre parentesis", () => {
    const ex = lib();
    expect(matchExercise("bench press", ex).id).toBe("bench-press");
    expect(matchExercise("Bench Press (Barbell)", ex).id).toBe("bench-press");
    expect(matchExercise("Bench Press (Dumbbell)", ex).id).toBe("db-bench-press");
  });

  it("si no existe lo crea y adivina el musculo", () => {
    const ex: Exercise[] = lib();
    const before = ex.length;
    const e = matchExercise("Zottman Curl (Cable)", ex);
    expect(e).toMatchObject({ custom: true, muscle: "biceps", pattern: "curl", equipment: "cable" });
    expect(ex).toHaveLength(before + 1);
    expect(matchExercise("Something Weird", ex)).toMatchObject({ muscle: "chest", pattern: "other", equipment: "other" });
  });
});

describe("importCsv", () => {
  it("importa un CSV de Strong (pesos en lb, RPE a RIR)", () => {
    const csv = [
      "Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Reps;Distance;Seconds;Notes;Workout Notes;RPE",
      '2024-11-26 18:30:00;Push;1h 5m;Bench Press (Barbell);W;95;10;0;0;;"buen dia";',
      "2024-11-26 18:30:00;Push;1h 5m;Bench Press (Barbell);1;225;5;0;0;;;8",
      "2024-11-26 18:30:00;Push;1h 5m;Bench Press (Barbell);2;225;4;0;0;;;9,5",
    ].join("\n");
    const ex = lib();
    const r = importCsv(csv, ex, "lb");
    expect(r.source).toBe("strong");
    expect(r.newExercises).toBe(0);
    expect(r.workouts).toHaveLength(1);
    const wk = r.workouts[0];
    expect(wk).toMatchObject({ name: "Push", note: "buen dia" });
    expect(wk.end! - wk.start).toBe(65 * 60_000);
    expect(wk.entries).toHaveLength(1);
    const [w0, s1, s2] = wk.entries[0].sets;
    expect(w0.kind).toBe("warmup");
    expect(s1.weight).toBeCloseTo(225 / LB, 10);
    expect(s1.rir).toBe(2);
    expect(s2.rir).toBe(1);
  });

  it("importa un CSV de Hevy", () => {
    const csv = [
      "title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe",
      'Legs,"26 Nov 2024, 18:30","26 Nov 2024, 19:40",,Squat (Barbell),,,0,normal,100,5,,,',
      'Legs,"26 Nov 2024, 18:30","26 Nov 2024, 19:40",,Squat (Barbell),,,1,dropset,80,8,,,',
      'Legs,"26 Nov 2024, 18:30","26 Nov 2024, 19:40",,Calf Raise Thing (Machine),,,0,failure,50,15,,,',
    ].join("\n");
    const r = importCsv(csv, lib(), "kg");
    expect(r.source).toBe("hevy");
    expect(r.newExercises).toBe(1);
    const wk = r.workouts[0];
    expect(new Date(wk.start)).toEqual(new Date(2024, 10, 26, 18, 30));
    expect(wk.end! - wk.start).toBe(70 * 60_000);
    expect(wk.entries.map((e) => e.sets.map((s) => s.kind))).toEqual([["normal", "drop"], ["failure"]]);
    expect(wk.entries[0].sets[0].weight).toBe(100);
  });

  it("el cardio de Hevy entra como minutos y velocidad", () => {
    const csv = [
      "title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe",
      'Cardio,"26 Nov 2024, 18:30","26 Nov 2024, 19:00",,Treadmill,,,0,normal,,,5,1800,',
      'Cardio,"26 Nov 2024, 18:30","26 Nov 2024, 19:00",,Elliptical Trainer,,,0,normal,,,,600,',
    ].join("\n");
    const ex = lib();
    const r = importCsv(csv, ex, "kg");
    const [tread, ell] = r.workouts[0].entries;
    expect(tread.exerciseId).toBe("treadmill");
    expect(tread.sets[0]).toMatchObject({ min: 30, speed: 10, reps: null, weight: null });
    expect(ell.sets[0]).toMatchObject({ min: 10, speed: null });
    expect(ex.find((e) => e.id === ell.exerciseId)?.muscle).toBe("cardio");
  });

  it("rechaza archivos vacios o de otra app", () => {
    expect(() => importCsv("", lib(), "kg")).toThrow("empty");
    expect(() => importCsv("a,b\n1,2", lib(), "kg")).toThrow("Not a Strong or Hevy");
  });
});

describe("normalize", () => {
  it("completa datos viejos y pasa el entrenamiento en curso al historial", () => {
    const d = normalize({
      version: 1,
      exercises: [{ id: "bench-press", name: "Bench Press", muscle: "chest", equipment: "barbell" } as Exercise],
      routines: [
        { id: "push", name: "Push", program: "", items: [] },
        { id: "mine", name: "Mine", program: "", items: [{ id: "i", exerciseId: "bench-press", sets: 2 as never }] },
      ],
      active: {
        id: "a",
        name: "Push",
        start: 1000,
        end: null,
        routineId: null,
        note: "",
        entries: [
          {
            id: "e",
            exerciseId: "bench-press",
            note: "",
            sets: [
              { id: "s1", kind: "normal", weight: 80, reps: 8, rir: null, done: true },
              { id: "s2", kind: "normal", weight: 80, reps: null, rir: null, done: false },
            ],
          },
        ],
      },
      settings: { unit: "lb" } as never,
    });
    expect(d.version).toBe(3);
    expect(d.exercises.length).toBe(lib().length);
    expect(d.exercises[0]).toMatchObject({ pattern: "horizontal-press", secondary: [] });
    expect(d.routines.map((r) => r.id)).toEqual(["mine"]);
    expect(d.routines[0].program).toBe("My routine");
    expect(d.routines[0].items[0].sets).toEqual([
      { weight: 80, reps: 8 },
      { weight: 80, reps: 8 },
    ]);
    expect(d.workouts).toHaveLength(1);
    expect(d.workouts[0]).toMatchObject({ end: 1000 });
    expect(d.workouts[0].entries[0].sets).toHaveLength(1);
    expect(d.settings).toMatchObject({ unit: "lb", barKg: 20 });
  });
});
