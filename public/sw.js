// Only the offline notice and its logo are required at install time.
// Next's hashed scripts, styles and fonts already use the browser's immutable cache.
const version = "cg-shop-v3";
const offline = "/offline.html";
const core = [offline, "/images/shop/logo.webp"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) => cache.addAll(core.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("cg-shop-") && name !== version)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function publicImage(event) {
  const request = event.request;
  const cache = await caches.open(version).catch(() => null);
  if (!cache) return fetch(request);
  const saved = await cache.match(request).catch(() => null);
  if (saved && Date.now() - Date.parse(saved.headers.get("date")) < 86400000) return saved;
  const response = await fetch(request).catch((error) => {
    if (saved) return saved;
    throw error;
  });
  if (
    response !== saved &&
    response.status === 200 &&
    !response.redirected &&
    response.headers.get("content-type")?.startsWith("image/") &&
    !/private|no-store/i.test(response.headers.get("cache-control") || "")
  ) {
    // Return the image without waiting for disk writes, even on storage-constrained phones.
    event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("authorization") || request.headers.has("range"))
    return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || /^\/(api|admin|rider|track)(\/|$)/.test(url.pathname)) return;
  if (request.mode === "navigate") {
    // Never store HTML, including checkout. The fallback has no account or order information.
    event.respondWith(fetch(request).catch(() => caches.match(offline, { cacheName: version })));
    return;
  }
  if (url.search || request.destination !== "image") return;
  if (/^\/(images\/shop\/[\w-]+\.webp|icons\/[\w-]+\.png)$/.test(url.pathname)) {
    event.respondWith(publicImage(event));
  }
});
