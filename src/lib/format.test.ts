// Tests de format.ts: unidades, numeros, fechas y la linea de sets.
import { describe, expect, it } from "vitest";
import { cardioLine, clock, compact, dayKey, fromUnit, int, LB, parseNum, relDay, setsLine, startOfDay, toUnit, w, weekStart, wInput } from "./format";

describe("unidades", () => {
  it("convierte kg y lb ida y vuelta", () => {
    expect(toUnit(100, "kg")).toBe(100);
    expect(toUnit(100, "lb")).toBeCloseTo(220.46, 2);
    expect(fromUnit(toUnit(82.5, "lb"), "lb")).toBeCloseTo(82.5, 10);
    expect(fromUnit(50, "kg")).toBe(50);
  });

  it("muestra el peso sin ceros de mas", () => {
    expect(w(82.5, "kg")).toBe("82.5");
    expect(w(100, "kg")).toBe("100");
    expect(w(22.754, "kg")).toBe("22.75");
    expect(w(null, "kg")).toBe("");
    expect(w(undefined, "lb")).toBe("");
  });

  it("en los inputs redondea a 0.25 lb", () => {
    expect(wInput(225 / LB, "lb")).toBe("225");
    expect(wInput(10, "lb")).toBe("22");
    expect(wInput(82.555, "kg")).toBe("82.56");
    expect(wInput(null, "lb")).toBe("");
  });
});

describe("numeros", () => {
  it("compacta miles y millones", () => {
    expect(compact(950)).toBe("950");
    expect(compact(9999)).toBe("9,999");
    expect(compact(12_345)).toBe("12.3K");
    expect(compact(2_500_000)).toBe("2.5M");
    expect(int(1234.6)).toBe("1,235");
  });

  it("parsea con coma o punto", () => {
    expect(parseNum("82,5")).toBe(82.5);
    expect(parseNum("100")).toBe(100);
    expect(parseNum("")).toBeNull();
    expect(parseNum("abc")).toBeNull();
  });

  it("arma el cronometro", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(249)).toBe("4:09");
    expect(clock(3909)).toBe("1:05:09");
    expect(clock(-5)).toBe("0:00");
  });
});

describe("fechas", () => {
  const t = new Date(2026, 10, 26, 18, 30).getTime(); // jueves 26/11/2026

  it("arma la clave del dia en hora local", () => {
    expect(dayKey(t)).toBe("2026-11-26");
    expect(dayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("empieza el dia y la semana (lunes)", () => {
    expect(startOfDay(t)).toBe(new Date(2026, 10, 26).getTime());
    expect(weekStart(t)).toBe(new Date(2026, 10, 23).getTime());
    // Un domingo pertenece a la semana del lunes anterior.
    expect(weekStart(new Date(2026, 10, 29, 12).getTime())).toBe(new Date(2026, 10, 23).getTime());
  });

  it("dice hoy, ayer o hace cuantos dias", () => {
    const day = 86_400_000;
    expect(relDay(t, t)).toBe("Today");
    expect(relDay(t - day, t)).toBe("Yesterday");
    expect(relDay(t - 3 * day, t)).toBe("3 days ago");
    expect(relDay(t - 10 * day, t)).toMatch(/Nov/);
  });
});

describe("setsLine", () => {
  it("agrupa sets iguales", () => {
    const s = { weight: 85, reps: 12 };
    expect(setsLine([s, s, s], "kg")).toBe("3×12 · 85 kg");
  });

  it("lista reps y pesos distintos", () => {
    expect(
      setsLine(
        [
          { weight: 25, reps: 15 },
          { weight: 30, reps: 8 },
          { weight: 30, reps: 10 },
        ],
        "kg",
      ),
    ).toBe("15·8·10 · 25·30·30 kg");
  });

  it("sin peso muestra solo las reps", () => {
    expect(setsLine([{ weight: null, reps: 10 }, { weight: 0, reps: 10 }], "kg")).toBe("2×10 reps");
  });
});

describe("cardioLine", () => {
  it("minutos y velocidad, en km/h o mph", () => {
    expect(cardioLine([{ min: 30, speed: 10 }], "kg")).toBe("30 min · 10 km/h");
    expect(cardioLine([{ min: 30, speed: 16.09344 }], "lb")).toBe("30 min · 10 mph");
  });
  it("varios sets iguales o distintos, y sin velocidad", () => {
    expect(cardioLine([{ min: 10, speed: 8 }, { min: 10, speed: 8 }], "kg")).toBe("2×10 min · 8 km/h");
    expect(cardioLine([{ min: 20, speed: 8 }, { min: 10.5, speed: null }], "kg")).toBe("20·10.5 min · 8·– km/h");
    expect(cardioLine([{ min: 25, speed: null }], "kg")).toBe("25 min");
  });
});
