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

// Con el teclado abierto la pantalla se achica y lo fijo abajo (pestañas, descanso) taparia el
// campo: mientras el teclado esta a la vista, base.css lo esconde. Se mira el alto de la
// pantalla y no el foco: al cerrar el teclado el campo puede seguir con foco y la barra
// tiene que volver igual.
let fullHeight = innerHeight;
function keyboard() {
  fullHeight = Math.max(fullHeight, innerHeight);
  if (innerHeight < fullHeight - 120) document.documentElement.dataset.typing = "";
  else delete document.documentElement.dataset.typing;
}
addEventListener("resize", keyboard);

// Atras con un campo en edicion sale del campo (como cerrar una hoja) en vez de volver de
// pantalla o salir de la app: el foco ocupa un lugar en el historial (nav.layer) mientras dura.
// Pasar de un campo a otro no lo suelta.
const typing = (el: EventTarget | null) => el instanceof HTMLElement && el.matches("input:not([type=checkbox]), textarea, select");
let releaseFocus: (() => void) | null = null;
addEventListener("focusin", (e) => {
  if (!typing(e.target)) return;
  releaseFocus ??= nav.layer(() => {
    releaseFocus = null;
    (document.activeElement as HTMLElement | null)?.blur();
  });
});
addEventListener("focusout", () => {
  setTimeout(() => {
    if (typing(document.activeElement)) return;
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
