// Piezas globales de la interfaz: avisos, confirmaciones, tema y animaciones.
import { cubicOut, backOut } from "svelte/easing";
import { fade, fly, scale, slide } from "svelte/transition";
import type { Theme } from "./types";

// ---------- animaciones (duran 0 con "reducir animaciones") ----------

const reduce = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const ms = (n: number) => (reduce() ? 0 : n);

export const rise = (node: Element, o: { delay?: number; y?: number } = {}) =>
  fly(node, { y: o.y ?? 8, duration: ms(220), delay: ms(o.delay ?? 0), easing: cubicOut });
export const sheetIn = (node: Element) => fly(node, { y: 60, duration: ms(280), easing: backOut, opacity: 0 });
export const sheetOut = (node: Element) => fly(node, { y: 40, duration: ms(160), easing: cubicOut });
export const pop = (node: Element) => scale(node, { start: 0.95, duration: ms(160), easing: cubicOut });
export const fadeQuick = (node: Element) => fade(node, { duration: ms(140) });
export const expand = (node: Element) => slide(node, { duration: ms(220), easing: cubicOut });

// ---------- avisos ----------

type ToastKind = "ok" | "pr" | "info" | "bad";
export const toasts = $state<{ id: number; text: string; kind: ToastKind; busy: boolean }[]>([]);
let tid = 0;

function drop(id: number, ms: number) {
  setTimeout(() => {
    const i = toasts.findIndex((t) => t.id === id);
    if (i >= 0 && !toasts[i].busy) toasts.splice(i, 1);
  }, ms);
}

/** Un aviso. Con `busy` queda (con una ruedita) hasta que se cierre con `setToast` (como en Haze). */
export function toast(text: string, kind: ToastKind = "info", ms = 2600, busy = false): number {
  const id = ++tid;
  toasts.push({ id, text, kind, busy });
  if (!busy) drop(id, ms);
  return id;
}

/** Saca un aviso (deslizandolo al costado). */
export function dismiss(id: number) {
  const i = toasts.findIndex((t) => t.id === id);
  if (i >= 0) toasts.splice(i, 1);
}

/** Cambia el texto de un aviso ocupado sin cerrarlo ("Downloading… 42%"). */
export function busyToast(id: number, text: string) {
  const t = toasts.find((x) => x.id === id);
  if (t) t.text = text;
}

/** Termina un aviso ocupado con su resultado (o muestra uno nuevo si ya no estaba). */
export function setToast(id: number, text: string, kind: ToastKind = "info", ms = 3200) {
  const t = toasts.find((x) => x.id === id);
  if (!t) return void toast(text, kind, ms);
  Object.assign(t, { text, kind, busy: false });
  drop(id, ms);
}

// ---------- confirmaciones ----------

export const confirmState = $state({
  open: false,
  title: "",
  body: "",
  confirm: "OK",
  danger: false,
  resolve: null as ((ok: boolean) => void) | null,
});

export function ask(o: { title: string; body?: string; confirm?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    Object.assign(confirmState, {
      title: o.title,
      body: o.body ?? "",
      confirm: o.confirm ?? "OK",
      danger: o.danger ?? false,
      open: true,
      resolve: (ok: boolean) => {
        confirmState.open = false;
        resolve(ok);
      },
    });
  });
}

// ---------- tema ----------

export const THEMES: { id: Theme; label: string; swatch: string }[] = [
  { id: "default", label: "Default", swatch: "#6ee7b7" },
  { id: "haze", label: "Haze", swatch: "#f9e2af" },
  { id: "warp", label: "Warp", swatch: "#a78bfa" },
  { id: "paper", label: "Paper", swatch: "#0f766e" },
  { id: "neovim", label: "Neovim", swatch: "#d0d0d0" },
];

export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg || "#0d0f14");
}
