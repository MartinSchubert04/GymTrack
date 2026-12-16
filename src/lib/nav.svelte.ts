// Navegacion con el boton Atras del celular: cada pagina y cada hoja abierta suma una
// entrada al historial del navegador, y Atras cierra lo de arriba (primero hojas, despues
// paginas). Tambien guarda por donde iba el scroll: al volver de una pagina, al pasar de una
// pestaña a otra y al reabrir la app si Android la cerro en segundo plano (como las apps
// nativas, que vuelven a la misma pantalla).
import { tick } from "svelte";

export type Tab = "home" | "stopwatch" | "history" | "exercises" | "body";

export type View =
  | { name: Tab }
  | { name: "settings" }
  | { name: "routines" }
  | { name: "exercise"; id: string }
  | { name: "workout"; id: string };

/** Lo que se guarda al irse de la app, para volver al mismo lugar si Android la cerro. */
interface Saved {
  at: number;
  tab: Tab;
  stack: View[];
  y: number;
  below: number[];
  tabY: Partial<Record<Tab, number>>;
}

const KEY = "gymtrack-nav";
/** Pasado este tiempo la app abre en Home, desde arriba. */
const KEEP = 30 * 60_000;

/** Lleva el scroll a `y` cuando la vista nueva ya esta en pantalla (si es corta, lo reintenta unos cuadros). */
async function scrollBack(y: number) {
  await tick();
  for (let i = 0; i < 10; i++) {
    scrollTo({ top: y });
    if (Math.abs(scrollY - y) < 2) return;
    await new Promise(requestAnimationFrame);
  }
}

class Nav {
  tab = $state<Tab>("home");
  stack = $state<View[]>([]);
  private layers: { id: number; close: () => void }[] = [];
  private ignore = 0;
  private seq = 0;
  private queue: (() => void)[] = [];
  /** Hay una entrada en el historial por estar en una pestaña que no es Home. */
  private tabEntry = false;
  /** El scroll de la vista de abajo de cada pagina abierta (alineado con stack). */
  private below: number[] = [];
  /** El scroll de cada pestaña al dejarla. */
  private tabY: Partial<Record<Tab, number>> = {};

  /** Si hay un history.back() en camino, espera a que termine para no pisarlo. */
  private later(f: () => void) {
    if (this.ignore) this.queue.push(f);
    else f();
  }

  get view(): View {
    return this.stack.at(-1) ?? { name: this.tab };
  }

  init() {
    history.scrollRestoration = "manual";
    history.replaceState({ root: true }, "");
    this.resume();
    const save = () => {
      const s: Saved = { at: Date.now(), tab: this.tab, stack: this.stack, y: scrollY, below: this.below, tabY: this.tabY };
      localStorage.setItem(KEY, JSON.stringify(s));
    };
    addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") save();
    });
    addEventListener("popstate", () => {
      if (this.ignore > 0) {
        this.ignore--;
        // history.back() es asincronico: lo que se quiso abrir mientras tanto va ahora.
        if (!this.ignore) for (const f of this.queue.splice(0)) f();
        return;
      }
      const layer = this.layers.pop();
      if (layer) return layer.close();
      if (this.stack.length) {
        this.stack.pop();
        scrollBack(this.below.pop() ?? 0);
      } else if (this.tabEntry) {
        this.tabY[this.tab] = scrollY;
        this.tabEntry = false;
        this.tab = "home";
        scrollBack(this.tabY.home ?? 0);
      }
    });
  }

  /** Si la app se cerro hace poco, vuelve a la pestaña, las paginas y el scroll de entonces. */
  private resume() {
    let s: Saved | null = null;
    try {
      s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    } catch {
      return;
    }
    if (!s || Date.now() - s.at > KEEP || !Array.isArray(s.stack) || s.below?.length !== s.stack.length) return;
    this.tab = s.tab;
    this.stack = s.stack;
    this.below = s.below;
    this.tabY = s.tabY ?? {};
    // El historial se arma de nuevo para que Atras siga funcionando igual.
    if (s.tab !== "home") {
      this.tabEntry = true;
      history.pushState({ tab: s.tab }, "");
    }
    s.stack.forEach((_, i) => history.pushState({ v: i + 1 }, ""));
    scrollBack(s.y);
  }

  go(tab: Tab) {
    // Volver al principio de la pestaña: deshace las paginas abiertas del historial. Fuera de
    // Home queda una entrada propia, asi Atras vuelve a Home antes de salir de la app (como
    // en las apps de Android). Cada pestaña vuelve al scroll en que se dejo; tocar la que ya
    // esta a la vista la lleva arriba.
    this.tabY[this.tab] = this.stack.length ? this.below[0] : scrollY;
    const y = tab === this.tab && !this.stack.length ? 0 : (this.tabY[tab] ?? 0);
    let back = this.stack.length;
    if (tab === "home" && this.tabEntry) {
      back++;
      this.tabEntry = false;
    }
    this.stack = [];
    this.below = [];
    this.tab = tab;
    if (back) {
      this.ignore++;
      history.go(-back);
    }
    if (tab !== "home" && !this.tabEntry) {
      this.tabEntry = true;
      this.later(() => history.pushState({ tab }, ""));
    }
    scrollBack(y);
  }

  push(v: View) {
    this.below.push(scrollY);
    this.stack.push(v);
    scrollTo({ top: 0 });
    this.later(() => history.pushState({ v: this.stack.length }, ""));
  }

  back() {
    history.back();
  }

  /** Registra una hoja/dialogo abierto. Devuelve la funcion para soltarlo al cerrarse solo. */
  layer(close: () => void): () => void {
    const id = ++this.seq;
    this.layers.push({ id, close });
    this.later(() => history.pushState({ layer: id }, ""));
    return () => {
      const i = this.layers.findIndex((l) => l.id === id);
      if (i < 0) return; // ya lo cerro Atras
      this.layers.splice(i, 1);
      this.ignore++;
      history.back();
    };
  }
}

export const nav = new Nav();
