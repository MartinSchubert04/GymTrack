// Lo que cambia entre el navegador y el APK (Tauri). El WebView de Android no descarga
// archivos ni muestra notificaciones web: ahi se usan los plugins de Tauri. En el navegador
// todo sigue como antes. Los plugins se cargan solo dentro del APK.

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

// ---------- notificacion del descanso ----------

const REST_ID = 1001;
let ready: Promise<boolean> | null = null;

/** Pide permiso una vez y crea el canal (en Android 8+ el sonido y la vibracion son del canal). */
function prepare(): Promise<boolean> {
  ready ??= (async () => {
    const n = await import("@tauri-apps/plugin-notification");
    let ok = await n.isPermissionGranted();
    if (!ok) ok = (await n.requestPermission()) === "granted";
    if (ok)
      await n
        .createChannel({ id: "rest", name: "Rest timer", importance: n.Importance.High, vibration: true })
        .catch(() => {});
    return ok;
  })().catch(() => false);
  return ready;
}

/** Programa el aviso de fin de descanso: llega aunque la app este en segundo plano. */
export async function scheduleRest(at: number, body: string) {
  if (!isApp() || !(await prepare())) return;
  const n = await import("@tauri-apps/plugin-notification");
  await n.cancel([REST_ID]).catch(() => {});
  n.sendNotification({
    id: REST_ID,
    channelId: "rest",
    title: "Rest is over",
    body: body || "Next set",
    schedule: n.Schedule.at(new Date(at), false, true),
  });
}

export async function cancelRest() {
  if (!isApp()) return;
  const n = await import("@tauri-apps/plugin-notification");
  await n.cancel([REST_ID]).catch(() => {});
}

/** Al empezar a entrenar: pedir el permiso de notificaciones ahi y no en medio de un set. */
export function askNotifications() {
  if (isApp()) prepare();
  else if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
}
