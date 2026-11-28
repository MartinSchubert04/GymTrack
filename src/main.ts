import "@fontsource-variable/inter";
import "@fontsource-variable/geist-mono";
import "./styles/themes.css";
import "./styles/base.css";
import { mount } from "svelte";
import App from "./App.svelte";
import { app } from "./lib/store.svelte";
import { nav } from "./lib/nav.svelte";
import { applyTheme } from "./lib/ui.svelte";

await app.init();
applyTheme(app.data.settings.theme);
nav.init();
if (app.data.active) nav.tab = "train";

mount(App, { target: document.getElementById("app")! });

// Service worker: la app abre sin conexion (en el gimnasio no siempre hay señal).
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
