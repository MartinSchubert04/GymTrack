import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// El service worker cachea la app para abrir sin conexion. Cada build le cambia el nombre de
// cache (asi el celular baja la version nueva) y le pasa la lista de archivos del build.
function serviceWorker(): Plugin {
  return {
    name: "gymtrack-sw",
    apply: "build",
    writeBundle(opts, bundle) {
      // Lo que arma Vite mas lo de public/ (manifest e iconos), que no pasa por el bundle.
      const pub = readdirSync(new URL("./public", import.meta.url));
      const files = [...new Set([...Object.keys(bundle), ...pub])].filter((f) => !f.endsWith(".map") && f !== "sw.js");
      const src = readFileSync(new URL("./src/sw.js", import.meta.url), "utf8")
        .replace("__VERSION__", Date.now().toString(36))
        .replace("__FILES__", JSON.stringify(["./", ...files.map((f) => `./${f}`)]));
      writeFileSync(`${opts.dir}/sw.js`, src);
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [svelte(), serviceWorker()],
  server: { port: 5173, host: true },
  build: { target: "es2022" },
});
