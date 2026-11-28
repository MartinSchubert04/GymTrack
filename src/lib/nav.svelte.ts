// Navegacion con el boton Atras del celular: cada pagina y cada hoja abierta suma una
// entrada al historial del navegador, y Atras cierra lo de arriba (primero hojas, despues
// paginas).

export type Tab = "home" | "history" | "train" | "exercises" | "body";

export type View =
  | { name: Tab }
  | { name: "settings" }
  | { name: "exercise"; id: string }
  | { name: "workout"; id: string }
  | { name: "routine"; id: string };

class Nav {
  tab = $state<Tab>("home");
  stack = $state<View[]>([]);
  private layers: { id: number; close: () => void }[] = [];
  private ignore = 0;
  private seq = 0;
  private queue: (() => void)[] = [];

  /** Si hay un history.back() en camino, espera a que termine para no pisarlo. */
  private later(f: () => void) {
    if (this.ignore) this.queue.push(f);
    else f();
  }

  get view(): View {
    return this.stack.at(-1) ?? { name: this.tab };
  }

  init() {
    history.replaceState({ root: true }, "");
    addEventListener("popstate", () => {
      if (this.ignore > 0) {
        this.ignore--;
        // history.back() es asincronico: lo que se quiso abrir mientras tanto va ahora.
        if (!this.ignore) for (const f of this.queue.splice(0)) f();
        return;
      }
      const layer = this.layers.pop();
      if (layer) return layer.close();
      if (this.stack.length) this.stack.pop();
    });
  }

  go(tab: Tab) {
    // Volver al principio de la pestaña: deshace las paginas abiertas del historial.
    const n = this.stack.length;
    this.stack = [];
    this.tab = tab;
    if (n) {
      this.ignore++;
      history.go(-n);
    }
    scrollTo({ top: 0 });
  }

  push(v: View) {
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
