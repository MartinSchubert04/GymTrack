// Actualizaciones del APK: pregunta a Updater.kt (window.GymTrackUpdater) por el ultimo Release
// de GitHub, baja el APK y lo instala. En el navegador no existe y todo esto no hace nada.
import { isApp } from "./native";
import { toast } from "./ui.svelte";

interface Release {
  version: string;
  url: string;
  sha256: string;
}

interface Bridge {
  check(): void;
  download(url: string, sha256: string): void;
  install(): boolean;
}

declare global {
  interface Window {
    GymTrackUpdater?: Bridge;
    __gtUpdater?: (event: string, data: unknown) => void;
  }
}

type Status = "idle" | "checking" | "none" | "available" | "downloading" | "ready" | "error";

class Update {
  current = $state("");
  status = $state<Status>("idle");
  latest = $state<Release | null>(null);
  progress = $state(0);
  error = $state("");
}

export const update = new Update();

const bridge = () => (isApp() ? window.GymTrackUpdater : undefined);
export const canUpdate = () => !!bridge();

/** "1.10.0" > "1.9.3". */
export function newer(a: string, b: string): boolean {
  const pa = a.split(".").map(Number),
    pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
}

/** Al abrir la app: engancha las respuestas y busca en silencio. */
export async function initUpdater() {
  if (!bridge()) return;
  const { getVersion } = await import("@tauri-apps/api/app");
  update.current = await getVersion();
  window.__gtUpdater = (event, data) => {
    if (event === "latest") {
      const r = data as Release | null;
      if (r?.version && newer(r.version, update.current)) {
        update.latest = r;
        update.status = "available";
      } else update.status = "none";
    } else if (event === "progress") update.progress = Number(data);
    else if (event === "ready") {
      update.status = "ready";
      update.progress = 1;
    } else if (event === "error") {
      update.status = "error";
      update.error = String(data);
    }
  };
  checkUpdate();
}

export function checkUpdate() {
  const b = bridge();
  if (!b || update.status === "downloading") return;
  update.status = "checking";
  b.check();
}

export function downloadUpdate() {
  const b = bridge();
  if (!b || !update.latest) return;
  update.status = "downloading";
  update.progress = 0;
  b.download(update.latest.url, update.latest.sha256);
}

/** Instala; si falta el permiso de instalar apps, Android abre ese ajuste. */
export function installUpdate() {
  const b = bridge();
  if (!b) return;
  if (!b.install()) toast("Allow GymTrack to install apps, then tap Install again", "info", 5000);
}
