/**
 * sw.js — Tabrarium Theme Studio Zero-Config Local Cache & Offline Engine
 * Strategy: Pre-cache app shell on first visit + Stale-While-Revalidate
 * (0ms instant local startup + silent background updates without interrupting active edits).
 */

const CACHE_PREFIX = "tabrarium-studio-";
const CACHE_NAME = `${CACHE_PREFIX}studio11`;

const MOBILE_UA_RE =
  /Android.*Mobile|iPhone|iPod|Windows Phone|IEMobile|Opera Mini|BlackBerry|HarmonyOS|OpenHarmony|ArkWeb|MicroMessenger|MQQBrowser|QQ\/|Quark|UCBrowser|MiuiBrowser|HeyTapBrowser|VivoBrowser|HuaweiBrowser|HonorBrowser|baiduboxapp|SogouMobileBrowser|AlipayClient|DingTalk|Lark|Feishu|Weibo|\bPhone\b|\bMobi(?:le)?\b/i;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles.css?v=studio11",
  "./preview.css?v=studio11",
  "./open-widgets.css?v=studio11",
  "./js/sample-datasets.js?v=studio11",
  "./js/open-widgets.js?v=studio11",
  "./js/open-widgets-ui.js?v=studio11",
  "./js/preview.js?v=studio11",
  "./js/projects.js?v=studio11",
  "./js/studio-app.js?v=studio11",
  "./js/tabrarium-protocol.js?v=studio11",
  "./js/palette-prompt.js?v=studio11",
  "./js/fx-compositor.js?v=studio11",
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
      const hadOlderCache = keys.some(
        (key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME
      );
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      );
      await self.clients.claim();

      // If upgrading from an older SW cache on a mobile phone, immediately refresh open tabs into the mobile gate
      const ua = (self.navigator && self.navigator.userAgent) || "";
      const isMobileWorker =
        (self.navigator && self.navigator.userAgentData && self.navigator.userAgentData.mobile === true) ||
        MOBILE_UA_RE.test(ua);
      if (hadOlderCache && isMobileWorker && self.clients && self.clients.matchAll) {
        const windowClients = await self.clients.matchAll({ type: "window" });
        await Promise.allSettled(
          windowClients.map((client) =>
            typeof client.navigate === "function" ? client.navigate(client.url) : Promise.resolve()
          )
        );
      }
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

  const isHtmlNav =
    req.mode === "navigate" ||
    url.pathname === "/" ||
    url.pathname.endsWith("/index.html");

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // HTML document navigations: Network-First (ensures instant rollout of gates/updates) + offline cache fallback
      if (isHtmlNav) {
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.status === 200 && fresh.type === "basic") {
            await cache.put(req, fresh.clone());
          }
          return fresh;
        } catch {
          const cachedNav = await cache.match(req);
          if (cachedNav) return cachedNav;
          const indexUrl = new URL("./index.html", self.location.href).href;
          const rootUrl = new URL("./", self.location.href).href;
          return (
            (await cache.match(indexUrl)) ||
            (await cache.match(rootUrl)) ||
            new Response("Offline", { status: 503, statusText: "Offline" })
          );
        }
      }

      // Versioned static assets (CSS/JS/icons/WebP): 0ms Cache-First + Stale-While-Revalidate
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

      const loose = await cache.match(req, { ignoreSearch: true });
      if (loose) return loose;

      return new Response("Offline", { status: 503, statusText: "Offline" });
    })()
  );
});
