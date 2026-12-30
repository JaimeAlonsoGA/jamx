/* scripts/build.mjs adds VERSION and PRECACHE above this line. */
const CACHE = `jamx-${VERSION}`;

self.addEventListener("install", (event) => {
  const requests = PRECACHE.map((url) => new Request(url, { cache: "reload" }));
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all(
          requests.map(async (request) => {
            const response = await fetch(request);
            // /404 answers with that status, and is wanted all the same.
            if (!response.ok && response.status !== 404) throw new Error(`${request.url}: ${response.status}`);
            await cache.put(request, response);
          })
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function fromNetwork(request) {
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    const cache = await caches.open(CACHE);
    await cache.put(request, copy);
  }
  return response;
}

/** Pages and code: always the newest, so that they match each other. */
async function networkFirst(request) {
  try {
    return await fromNetwork(request);
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === "navigate") return caches.match("/404");
    throw error;
  }
}

/** Images and fonts. */
const cacheFirst = async (request) => (await caches.match(request)) ?? fromNetwork(request);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const isStatic = request.destination === "image" || request.destination === "font";
  event.respondWith(isStatic ? cacheFirst(request) : networkFirst(request));
});
