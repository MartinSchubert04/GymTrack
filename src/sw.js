// Service worker: cachea todos los archivos del build al instalarse y despues responde desde
// el cache (la app funciona sin conexion). vite.config.ts completa VERSION y FILES.
const CACHE = "gymtrack-__VERSION__";
const FILES = __FILES__;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Navegacion: siempre index.html del cache (es una app de una sola pagina).
  if (e.request.mode === "navigate") {
    e.respondWith(caches.match("./", { ignoreVary: true }).then((r) => r || fetch(e.request)));
    return;
  }
  // ignoreVary: los modulos se piden con cabecera Origin y el servidor puede responder con
  // "Vary: Origin"; sin esto el archivo cacheado no coincide y sin conexion no carga.
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then((r) => r || fetch(e.request)));
});

// Tocar la notificacion de descanso vuelve a la app.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow("./"))),
  );
});
