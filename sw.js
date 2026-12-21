/* myHutang PWA Service Worker — Stale-While-Revalidate untuk aset statik */
const CACHE_VERSION = "myhutang-static-v200-1";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("myhutang-static-") && key !== CACHE_VERSION)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;

  // Jangan pintas permintaan POST (API Google Apps Script) atau domain luar
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Strategi Stale-While-Revalidate: buka segera daripada cache, kemas kini senyap di latar belakang
  event.respondWith(
    caches.open(CACHE_VERSION).then(async (cache) => {
      const cachedRes = await cache.match(req, { ignoreSearch: true });
      const networkFetch = fetch(req)
        .then((netRes) => {
          if (netRes && netRes.ok && netRes.type === "basic") {
            cache.put(req, netRes.clone());
          }
          return netRes;
        })
        .catch(() => null);

      if (cachedRes) {
        event.waitUntil(networkFetch);
        return cachedRes;
      }

      const freshRes = await networkFetch;
      if (freshRes) return freshRes;

      if (req.mode === "navigate") {
        const fallback = await cache.match("./index.html");
        if (fallback) return fallback;
      }
      return new Response("Luar talian — sila sambung ke internet untuk muatan pertama.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    })
  );
});
