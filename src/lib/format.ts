// Unidades, numeros y fechas. Todo lo que se muestra pasa por aca.
import type { Unit } from "./types";

export const LB = 2.2046226218;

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

export function duration(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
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
