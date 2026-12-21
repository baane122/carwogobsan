// Cache public assets only. Checkout, staff sessions and every API request stay on the network.
const version = "cg-shop-v2";
const core = ["/offline.html", "/icons/192.png", "/images/shop/logo.webp", "/images/shop/collection.webp"];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(core))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith("cg-shop-") && k !== version).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== self.location.origin ||
    /^\/(api|admin|rider|track)(\/|$)/.test(u.pathname)
  )
    return;
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).catch(() => caches.match("/offline.html")));
    return;
  }
  if (!/^\/(images\/shop|icons|_next\/static)\//.test(u.pathname)) return;
  e.respondWith(
    caches.open(version).then(async (c) => {
      const cached = await c.match(r);
      if (cached) return cached;
      const res = await fetch(r);
      if (res.ok && !res.redirected) await c.put(r, res.clone()).catch(() => {});
      return res;
    }),
  );
});
