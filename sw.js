/* The Upside service worker (mobile MVP preview).
   - App shell: precached; served from cache and refreshed in the background,
     so the page opens at once, also offline.
   - data/*.json (stories.json, archive-editions.json): network first, so fresh
     stories always win. Offline, or after NETWORK_TIMEOUT_MS with no answer,
     the last copy that loaded is used.
   - Pull to refresh asks for data/stories.json?refresh=<time>: network only
     (no timeout, no stale answer, so a failure is reported to the reader). A
     good answer also replaces the saved copy used offline.
   - Only same-origin GET requests are handled. Publisher links and the email
     signup post go straight to the network.
   Bump VERSION when a shell file changes; old shell caches are deleted. The
   data cache is kept across versions. */
const VERSION = "v11";
// Cache Storage is shared by every page on oplante.github.io, so every name
// carries this app's prefix. On activate, any other "upside-" cache is deleted
// (older shells, and the retired /preview/ caches "upside-preview-*").
const CACHE_PREFIX = "upside-root-";
const SHELL_CACHE = `${CACHE_PREFIX}shell-${VERSION}`;
const DATA_CACHE = `${CACHE_PREFIX}data`;
const NETWORK_TIMEOUT_MS = 4000;

const SHELL = [
  "./",
  "index.html",
  "app.js",
  "styles.css",
  "signup.css",
  "signup.js",
  "mobile.css",
  "app.css",
  "app-nav.js",
  "pwa.js",
  "install.js",
  "privacy.html",
  "quiz.html",
  "quiz.css",
  "quiz.js",
  "go.html",
  "logo-mark.png",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "fonts/fonts.css",
  "fonts/font-2.woff2",
  "fonts/font-3.woff2",
  "fonts/font-4.woff2",
  "fonts/font-5.woff2",
  "fonts/font-6.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith("upside-") && k !== SHELL_CACHE && k !== DATA_CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function isData(url) {
  return /\/data\/[^/]+\.json$/.test(url.pathname);
}

async function networkFirst(request) {
  const cache = await caches.open(DATA_CACHE);
  const key = new Request(request.url);
  const network = fetch(request, { cache: "no-store" }).then((res) => {
    if (res && res.ok) cache.put(key, res.clone());
    return res;
  });
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS);
  });
  try {
    const res = await Promise.race([network, timeout]);
    if (res) return res;
    // Slow network: use the last copy if there is one, else keep waiting.
    return (await cache.match(key)) || network;
  } catch (err) {
    const hit = await cache.match(key);
    if (hit) return hit;
    throw err;
  } finally {
    clearTimeout(timer);
    network.catch(() => {}); // a late failure after the timeout is not an error
  }
}

// Pull to refresh: straight to the network. Offline or failing, the page gets
// the error and shows "Couldn't refresh" instead of silently getting old data.
async function networkOnly(request) {
  const res = await fetch(request, { cache: "no-store" });
  if (res && res.ok) {
    const cache = await caches.open(DATA_CACHE);
    const key = new URL(request.url);
    key.search = "";
    await cache.put(new Request(key.href), res.clone());
  }
  return res;
}

async function shellFirst(request, event) {
  const cache = await caches.open(SHELL_CACHE);
  const hit = await cache.match(request, { ignoreSearch: true });
  const refresh = fetch(request).then((res) => {
    if (res && res.ok) cache.put(request, res.clone());
    return res;
  });
  if (hit) {
    event.waitUntil(refresh.catch(() => {}));
    return hit;
  }
  return refresh;
}

async function navigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(request);
    if (res && res.ok && new URL(request.url).search === "") cache.put(request, res.clone());
    return res;
  } catch (err) {
    // Offline: the same page if cached (ignoring ?category=), else the app.
    return (await cache.match(request, { ignoreSearch: true })) ||
      (await cache.match("index.html")) ||
      Response.error();
  }
}

// Paths this worker answers for: the shell files and data/*.json. Anything
// else in scope (for example the retired preview/ folder) goes to the network.
const SCOPE = new URL(self.registration ? self.registration.scope : "./", self.location.href);
const SHELL_PATHS = new Set(SHELL.map((u) => new URL(u, SCOPE).pathname));
const PREVIEW_PATH = new URL("preview/", SCOPE).pathname;

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Cross-origin (publishers, embedded players, signup): never intercepted or cached.
  if (url.origin !== self.location.origin) return;
  // The retired preview has its own (self-removing) worker; never touch it.
  if (url.pathname.startsWith(PREVIEW_PATH)) return;
  if (isData(url) && url.searchParams.has("refresh")) {
    event.respondWith(networkOnly(request));
  } else if (isData(url)) {
    event.respondWith(networkFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(navigation(request));
  } else if (SHELL_PATHS.has(url.pathname)) {
    event.respondWith(shellFirst(request, event));
  }
});
