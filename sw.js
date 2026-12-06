// Changez ce numéro à chaque mise à jour du site pour forcer le rafraîchissement du cache.
const CACHE = "ma-pwa-v1";
const FICHIERS = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "config.js",
  "manifest.json",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((cles) => Promise.all(cles.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Ne jamais mettre en cache les appels à Supabase (données et authentification)
  if (url.hostname.endsWith("supabase.co") || url.hostname.endsWith("supabase.in")) return;

  // Réseau d'abord, cache en secours : le site reste à jour, et fonctionne hors ligne
  e.respondWith(
    fetch(req)
      .then((rep) => {
        if (rep.ok && (url.origin === location.origin || url.hostname === "cdn.jsdelivr.net")) {
          const copie = rep.clone();
          caches.open(CACHE).then((c) => c.put(req, copie));
        }
        return rep;
      })
      .catch(() =>
        caches.match(req).then((r) => r || (req.mode === "navigate" ? caches.match("index.html") : undefined))
      )
  );
});
