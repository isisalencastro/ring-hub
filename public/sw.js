// Guarda a casca do app para ele abrir rápido. Os dados (/api) vêm sempre do computador: sem rede, sem dados velhos.
// Funciona em localhost e em HTTPS (por exemplo, pelo tailscale serve); em http://IP o navegador não liga o service worker.
const VERSAO = "ring-hub-2";
// Só o essencial para abrir; o resto (telas, núcleo) entra no cache na primeira vez que é usado.
const CASCA = ["./", "index.html", "app.css", "app.js", "ui.js", "foco.js", "componentes.js", "icone.svg", "manifest.webmanifest"];

self.addEventListener("install", (ev) => ev.waitUntil(caches.open(VERSAO).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting())));
self.addEventListener("activate", (ev) =>
  ev.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())),
);
self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.pathname.startsWith("/api/")) return;
  // Rede primeiro, cache se a rede falhar: versão nova chega logo, e o app ainda abre se o computador demorar.
  ev.respondWith(
    fetch(ev.request)
      .then((r) => {
        const copia = r.clone();
        caches.open(VERSAO).then((c) => c.put(ev.request, copia));
        return r;
      })
      .catch(() => caches.match(ev.request)),
  );
});
