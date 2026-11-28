// Piezas globales de la interfaz: avisos, confirmaciones, temporizador de descanso, tema y
// animaciones.
import { cubicOut, backOut } from "svelte/easing";
import { fade, fly, scale, slide } from "svelte/transition";
import { cancelRest, isApp, scheduleRest } from "./native";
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

// ---------- temporizador de descanso ----------

class Rest {
  endsAt = $state(0);
  total = $state(0);
  now = $state(Date.now());
  label = $state("");
  private tick: ReturnType<typeof setInterval> | undefined;
  private fired = false;
  vibrate = true;

  get left() {
    return Math.max(0, Math.ceil((this.endsAt - this.now) / 1000));
  }
  get running() {
    return this.endsAt > 0;
  }

  start(seconds: number, label = "") {
    this.run(Date.now() + seconds * 1000, seconds, label);
  }

  private run(endsAt: number, total: number, label: string) {
    this.total = total;
    this.endsAt = endsAt;
    this.now = Date.now();
    this.label = label;
    this.fired = endsAt <= Date.now();
    clearInterval(this.tick);
    this.tick = setInterval(() => this.step(), 250);
    this.keep();
    if (!this.fired) scheduleRest(endsAt, label);
  }

  add(seconds: number) {
    if (!this.running) return;
    this.endsAt = Math.max(Date.now() + 1000, this.endsAt + seconds * 1000);
    this.total = Math.max(this.total + seconds, 1);
    this.keep();
    scheduleRest(this.endsAt, this.label);
  }

  /** `skip`: la persona corto el descanso, asi que el aviso programado ya no va. */
  stop(skip = true) {
    this.endsAt = 0;
    clearInterval(this.tick);
    this.keep();
    if (skip) cancelRest();
  }

  // Si el celular cierra la pestaña entre sets, al volver el descanso sigue donde estaba.
  private keep() {
    try {
      if (this.endsAt) localStorage.setItem("rest", JSON.stringify({ e: this.endsAt, t: this.total, l: this.label }));
      else localStorage.removeItem("rest");
    } catch {
      /* sin almacenamiento */
    }
  }

  restore() {
    try {
      const r = JSON.parse(localStorage.getItem("rest") ?? "null");
      if (r && r.e > Date.now() - 4000) this.run(r.e, r.t, r.l);
    } catch {
      /* nada guardado */
    }
  }

  private step() {
    this.now = Date.now();
    if (this.left > 0 || this.fired) {
      // Terminado hace rato: se cierra la barra sin tocar el aviso (Android lo entrega aunque
      // llegue unos segundos tarde).
      if (this.now - this.endsAt > 4000) this.stop(false);
      return;
    }
    this.fired = true;
    // Con la app a la vista alcanza con el pitido y la vibracion: fuera el aviso de Android.
    if (!document.hidden) setTimeout(() => cancelRest(), 1500);
    beep();
    if (this.vibrate) navigator.vibrate?.([220, 120, 220]);
    // En el APK el aviso ya esta programado en Android (native.ts); en el navegador se
    // muestra ahora si la pagina esta en segundo plano.
    if (!isApp() && document.hidden && "Notification" in window && Notification.permission === "granted") {
      navigator.serviceWorker?.ready
        .then((r) => r.showNotification("Rest is over", { body: this.label || "Next set", tag: "rest", silent: false }))
        .catch(() => {});
    }
  }
}

export const rest = new Rest();

let audio: AudioContext | null = null;
/** Tres pitidos cortos con WebAudio (no hace falta un archivo de sonido). */
export function beep() {
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = i === 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.18 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.18 + 0.14);
      o.connect(g).connect(audio.destination);
      o.start(t0 + i * 0.18);
      o.stop(t0 + i * 0.18 + 0.15);
    }
  } catch {
    /* sin audio */
  }
}

/** El AudioContext se tiene que crear despues de un toque del usuario (politica de autoplay). */
export function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
  } catch {
    /* nada */
  }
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
