/**
 * sw.js — Tabrarium Theme Studio Zero-Config Local Cache & Offline Engine
 * Strategy: Pre-cache app shell on first visit + Stale-While-Revalidate
 * (0ms instant local startup + silent background updates without interrupting active edits).
 */

const CACHE_PREFIX = "tabrarium-studio-";
const CACHE_NAME = `${CACHE_PREFIX}v6`;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles.css?v=pwa6",
  "./js/studio-app.js?v=pwa6",
  "./js/tabrarium-protocol.js?v=pwa6",
  "./js/palette-prompt.js?v=pwa6",
  "./js/fx-compositor.js?v=pwa6",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
];

const OPTIONAL_ASSETS = [
  "./assets/teio-demo.webp",
  "./assets/gargantua-demo.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(
        CORE_ASSETS.map(async (assetUrl) => {
          const fullUrl = new URL(assetUrl, self.location.href).href;
          const resp = await fetch(new Request(fullUrl, { cache: "reload" }));
          if (resp.ok) {
            await cache.put(fullUrl, resp);
          }
        })
      );
      await Promise.allSettled(
        OPTIONAL_ASSETS.map(async (assetUrl) => {
          const fullUrl = new URL(assetUrl, self.location.href).href;
          const resp = await fetch(new Request(fullUrl, { cache: "reload" }));
          if (resp.ok) {
            await cache.put(fullUrl, resp);
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never cache sw.js itself so browser update checks always hit the server cleanly
  if (url.pathname.endsWith("/sw.js")) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req);

      const networkUpdate = fetch(req)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === "basic") {
            cache.put(req, resp.clone());
          }
          return resp;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkUpdate);
        return cached;
      }

      const live = await networkUpdate;
      if (live) return live;

      // Offline fallback: ignore query string or serve app shell for navigations
      const loose = await cache.match(req, { ignoreSearch: true });
      if (loose) return loose;

      if (req.mode === "navigate") {
        const indexUrl = new URL("./index.html", self.location.href).href;
        const rootUrl = new URL("./", self.location.href).href;
        return (
          (await cache.match(indexUrl)) ||
          (await cache.match(rootUrl)) ||
          new Response("Offline", { status: 503, statusText: "Offline" })
        );
      }

      return new Response("Offline", { status: 503, statusText: "Offline" });
    })()
  );
});
