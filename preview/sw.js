/* Retired preview service worker (The Upside, 10 Dec 2026).
   The mobile build moved from /the-upside/preview/ to /the-upside/. A browser
   that still has the old preview worker fetches this file on its next update
   check and installs it. It then:
     1. deletes the preview caches ("upside-preview-*");
     2. unregisters itself;
     3. reloads any open preview page, which now redirects to the site root.
   It has no fetch handler, so it never answers a request. */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("upside-preview-")).map((k) => caches.delete(k)));
    try { await self.clients.claim(); } catch (err) { /* nothing to claim */ }
    await self.registration.unregister();
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      try { await client.navigate(client.url); } catch (err) { /* the page may already be gone */ }
    }
  })());
});
