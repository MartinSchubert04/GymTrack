// Cronometro de la pestaña Stopwatch: arrancar, pausar y volver a cero. Se guarda la hora en
// que arranco (no un contador), asi sigue contando con la app en segundo plano, al cambiar de
// pestaña o si Android cierra el WebView y se vuelve a abrir. En el APK tambien esta en una
// notificacion con sus botones (native.ts, Stopwatch.kt): lo que se toque ahi gana.
import { nativeWatch, onWatchChange, syncWatch, type WatchState } from "./native";

const KEY = "stopwatch";

class Stopwatch {
  /** Cuando arranco la tanda actual (ms), o null si esta pausado. */
  since = $state<number | null>(null);
  /** Lo acumulado en las tandas anteriores (ms). */
  acc = $state(0);

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (s) {
        this.since = s.since ?? null;
        this.acc = s.acc ?? 0;
      }
    } catch {
      /* nada guardado o sin almacenamiento */
    }
    const native = nativeWatch();
    if (native) this.adopt(native);
    else if (this.since != null || this.acc) syncWatch(this.state);
    onWatchChange((s) => this.adopt(s));
    // Con la app en segundo plano el WebView puede no recibir el aviso: se relee al volver.
    if (typeof document !== "undefined")
      document.addEventListener("visibilitychange", () => {
        const s = document.visibilityState === "visible" && nativeWatch();
        if (s) this.adopt(s);
      });
  }

  private get state(): WatchState {
    return { since: this.since, acc: this.acc };
  }

  /** Toma el estado que cambio la notificacion, sin volver a mandarselo. */
  private adopt(s: WatchState) {
    this.since = s.since ?? null;
    this.acc = s.acc ?? 0;
    this.store();
  }

  get running() {
    return this.since != null;
  }

  elapsed(now: number) {
    return this.acc + (this.since != null ? now - this.since : 0);
  }

  toggle() {
    const now = Date.now();
    if (this.since != null) {
      this.acc += now - this.since;
      this.since = null;
    } else this.since = now;
    this.keep();
  }

  reset() {
    this.since = null;
    this.acc = 0;
    this.keep();
  }

  private keep() {
    this.store();
    syncWatch(this.state);
  }

  private store() {
    try {
      if (this.since == null && !this.acc) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({ since: this.since, acc: this.acc }));
    } catch {
      /* sin almacenamiento: sigue andando mientras la app este abierta */
    }
  }
}

export const stopwatch = new Stopwatch();
