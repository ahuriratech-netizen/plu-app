// Kill switch. The site no longer uses a service worker, but browsers that
// installed an old one keep checking this URL for updates. This version deletes
// every cache, unregisters itself and reloads open tabs so they get the current site.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: "window" }))
      .then((clients) => clients.forEach((c) => c.navigate(c.url)))
  );
});
