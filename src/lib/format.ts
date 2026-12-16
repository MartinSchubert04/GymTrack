// Unidades, numeros y fechas. Todo lo que se muestra pasa por aca.
import type { Unit } from "./types";

export const LB = 2.2046226218;
export const MI = 1.609344;

/** Velocidad y distancia van con la unidad de peso: km/h y km con kg, mph y millas con lb. */
export const speedUnit = (u: Unit) => (u === "lb" ? "mph" : "km/h");
export const distUnit = (u: Unit) => (u === "lb" ? "mi" : "km");
export const toSpeed = (kmh: number, u: Unit) => (u === "lb" ? kmh / MI : kmh);
export const fromSpeed = (v: number, u: Unit) => (u === "lb" ? v * MI : v);
/** Un decimal como mucho, sin ceros de mas (10, 7.5). */
export const dec1 = (n: number) => String(+n.toFixed(1));

export const toUnit = (kg: number, u: Unit) => (u === "lb" ? kg * LB : kg);
export const fromUnit = (v: number, u: Unit) => (u === "lb" ? v / LB : v);

/** Peso para mostrar: hasta 2 decimales, sin ceros de mas (82.5, 100, 22.75). */
export function w(kg: number | null | undefined, u: Unit): string {
  if (kg == null) return "";
  const v = Math.round(toUnit(kg, u) * 100) / 100;
  return String(+v.toFixed(2));
}

/** Para inputs: lo mismo que w pero redondeado a 0.25 en lb (evita 225.0000001). */
export function wInput(kg: number | null | undefined, u: Unit): string {
  if (kg == null) return "";
  const v = toUnit(kg, u);
  return String(u === "lb" ? Math.round(v * 4) / 4 : Math.round(v * 100) / 100);
}

export function compact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 10_000) return `${+(n / 1000).toFixed(1)}K`;
  return Math.round(n).toLocaleString("en-US");
}

export const int = (n: number) => Math.round(n).toLocaleString("en-US");

const DAY = 86_400_000;

export function dayKey(t: number | Date): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Lunes de la semana de t, a las 00:00. */
export function weekStart(t: number): number {
  const d = new Date(startOfDay(t));
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

export function relDay(t: number, now = Date.now()): string {
  const diff = Math.round((startOfDay(now) - startOfDay(t)) / DAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return `${diff} days ago`;
  return date(t);
}

export function date(t: number, opts: Intl.DateTimeFormatOptions = {}): string {
  const d = new Date(t);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
    ...opts,
  });
}

export const shortDate = (t: number) =>
  new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export const monthYear = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "long", year: "numeric" });

/**
 * Sets en una linea, como en una nota: "3×12 · 85 kg" si se repiten, "15·8·10 · 25·30·30 kg" si
 * no. Sin peso, solo las reps.
 */
export function setsLine(sets: { weight: number | null; reps: number | null }[], u: Unit): string {
  const same = (a: string[]) => a.every((x) => x === a[0]);
  const reps = sets.map((s) => String(s.reps ?? 0));
  const kg = sets.map((s) => w(s.weight ?? 0, u));
  const r = same(reps) ? `${sets.length}×${reps[0]}` : reps.join("·");
  if (kg.every((x) => x === "0")) return `${r} reps`;
  return `${r} · ${same(kg) ? kg[0] : kg.join("·")} ${u}`;
}

/**
 * Sets de cardio en una linea: "30 min · 10 km/h", o "20·10 min · 8·12 km/h" si son varios
 * distintos. Sin velocidad, solo los minutos.
 */
export function cardioLine(sets: { min?: number | null; speed?: number | null }[], u: Unit): string {
  const same = (a: string[]) => a.every((x) => x === a[0]);
  const min = sets.map((s) => dec1(s.min ?? 0));
  const sp = sets.map((s) => (s.speed ? dec1(toSpeed(s.speed, u)) : "–"));
  const m = `${same(min) ? (sets.length > 1 ? `${sets.length}×${min[0]}` : min[0]) : min.join("·")} min`;
  if (sp.every((x) => x === "–")) return m;
  return `${m} · ${same(sp) ? sp[0] : sp.join("·")} ${speedUnit(u)}`;
}

/** Cronometro: 1:05:09 o 4:09. */
export function clock(sec: number): string {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function parseNum(s: string): number | null {
  const v = parseFloat(s.replace(",", "."));
  return Number.isFinite(v) ? v : null;
}
