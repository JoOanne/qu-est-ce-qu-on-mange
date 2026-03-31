/**
 * Service worker — cache statique simple (local-first, pas de backend).
 *
 * Mise à jour du cache : incrémenter CACHE_VERSION ci-dessous puis publier.
 * Les anciennes entrées sont supprimées à l’activation (voir activate).
 */
const CACHE_VERSION = "ma-recette-static-v28";

/** Fichiers à précharger (chemins relatifs au script = même dossier que ce fichier). */
const ASSETS = [
  "index.html",
  "style.css",
  "script.js",
  "vegetables.json",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
];

function assetUrls() {
  return ASSETS.map(function (path) {
    return new URL(path, self.location.href).href;
  });
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then(function (cache) {
        return cache.addAll(assetUrls());
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys.map(function (key) {
            if (key !== CACHE_VERSION) {
              return caches.delete(key);
            }
          })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

/**
 * Stratégie : cache d’abord, réseau ensuite (offline si déjà visité une fois).
 * Navigation : si échec réseau et pas en cache, retomber sur index.html.
 */
self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;

  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req)
        .then(function (response) {
          return response;
        })
        .catch(function () {
          if (req.mode === "navigate") {
            return caches.match(new URL("index.html", self.location.href).href);
          }
        });
    })
  );
});
