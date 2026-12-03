// Lo que cambia entre el navegador y el APK (Tauri). El WebView de Android no descarga
// archivos ni abre el selector de archivos web: ahi se usan los plugins de Tauri. En el
// navegador todo sigue como antes. Los plugins se cargan solo dentro del APK. Tambien el puente
// con la notificacion del cronometro (Stopwatch.kt), que en el navegador no existe.

export const isApp = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Guarda un archivo de texto. En el APK abre el dialogo de Android para elegir donde. */
export async function saveFile(name: string, text: string, type: string): Promise<boolean> {
  if (!isApp()) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }
  const { save } = await import("@tauri-apps/plugin-dialog");
  const ext = name.split(".").pop() ?? "txt";
  const path = await save({ defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (!path) return false;
  const { writeTextFile } = await import("@tauri-apps/plugin-fs");
  await writeTextFile(path, text);
  return true;
}

/**
 * Elige un archivo de texto. En el APK usa el selector de Android (plugin-dialog) y lo lee con
 * plugin-fs; en el navegador, un <input type="file">. null si se cancela.
 */
export async function pickFile(exts: string[]): Promise<{ name: string; text: string } | null> {
  if (isApp()) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    // Sin filtro: Android filtra por tipo MIME y muchos .json o .csv bajados figuran como
    // "application/octet-stream", asi que no se podrian elegir.
    const path = await open({ multiple: false, directory: false });
    if (!path) return null;
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    const text = await readTextFile(path);
    // En Android la ruta es un content:// que puede no tener el nombre: el contenido decide.
    const name = decodeURIComponent(path.split(/[/\\]/).pop() ?? "");
    return { name, text };
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = exts.join(",");
    input.onchange = async () => {
      const f = input.files?.[0];
      resolve(f ? { name: f.name, text: await f.text() } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** El estado del cronometro: cuando arranco la tanda actual (o null en pausa) y lo acumulado. */
export interface WatchState {
  since: number | null;
  acc: number;
}

interface WatchBridge {
  state(): string;
  sync(json: string): void;
}

declare global {
  interface Window {
    GymTrackStopwatch?: WatchBridge;
    __gtStopwatch?: (s: WatchState) => void;
  }
}

const watchBridge = () => (isApp() ? window.GymTrackStopwatch : undefined);

/**
 * El cronometro en el APK vive tambien en una notificacion (Stopwatch.kt) que lo cambia con la
 * app cerrada: lo guardado ahi manda. null en el navegador o si el APK todavia no tiene nada.
 */
export function nativeWatch(): WatchState | null {
  const raw = watchBridge()?.state();
  return raw ? (JSON.parse(raw) as WatchState) : null;
}

/** Manda el estado a la notificacion (la muestra, la actualiza o la saca). */
export function syncWatch(s: WatchState) {
  watchBridge()?.sync(JSON.stringify(s));
}

/** Lo que se toca en la notificacion con la app abierta. */
export function onWatchChange(fn: (s: WatchState) => void) {
  if (watchBridge()) window.__gtStopwatch = fn;
}
