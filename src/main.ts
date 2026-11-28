import "@fontsource-variable/inter";
import "@fontsource-variable/geist-mono";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/jetbrains-mono/700.css";
import "./styles/themes.css";
import "./styles/base.css";
import { mount } from "svelte";
import App from "./App.svelte";
import { app } from "./lib/store.svelte";
import { nav } from "./lib/nav.svelte";
import { applyTheme, rest } from "./lib/ui.svelte";
import { isApp } from "./lib/native";
import { initUpdater } from "./lib/updater.svelte";

await app.init();
applyTheme(app.data.settings.theme);
nav.init();
if (app.data.active) {
  nav.push({ name: "active" });
  rest.restore();
}

mount(App, { target: document.getElementById("app")! });
// En el APK: busca una version nueva unos segundos despues de abrir.
setTimeout(() => initUpdater(), 4000);

// Editando un campo:
// - el teclado achica la pantalla y lo fijo abajo (pestañas, descanso) taparia el campo:
//   mientras haya un campo con foco, base.css lo esconde;
// - Atras sale del campo (como cerrar una hoja) en vez de volver de pantalla o salir de la app:
//   el foco ocupa un lugar en el historial (nav.layer) mientras dura. Pasar de un campo a otro
//   no lo suelta.
const typing = (el: EventTarget | null) => el instanceof HTMLElement && el.matches("input:not([type=checkbox]), textarea, select");
let releaseFocus: (() => void) | null = null;
addEventListener("focusin", (e) => {
  if (!typing(e.target)) return;
  document.documentElement.dataset.typing = "";
  releaseFocus ??= nav.layer(() => {
    releaseFocus = null;
    (document.activeElement as HTMLElement | null)?.blur();
  });
});
addEventListener("focusout", () => {
  setTimeout(() => {
    if (typing(document.activeElement)) return;
    delete document.documentElement.dataset.typing;
    const release = releaseFocus;
    releaseFocus = null;
    release?.();
  });
});

// Service worker: la app abre sin conexion (en el gimnasio no siempre hay señal).
// En el APK no hace falta: los archivos ya estan en la app.
if ("serviceWorker" in navigator && import.meta.env.PROD && !isApp()) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
