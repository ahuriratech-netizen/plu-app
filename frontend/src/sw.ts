/// <reference lib="webworker" />
/**
 * PLU Mobi service worker (built by vite-plugin-pwa, injectManifest strategy).
 *
 * Offline behaviour, precisely:
 *  - The app shell (HTML, JS, CSS, icons) is precached, so the app loads offline
 *    and client-side navigation between already-built pages works.
 *  - Page navigations are network-first; if the network fails we serve the
 *    precached app shell, and if even that is unavailable, /offline.html.
 *  - GET /api/* is network-first with a short timeout and a small cache, so
 *    recently viewed data can be shown offline. Writes (POST etc.) are never
 *    cached and will fail offline.
 */
import { precacheAndRoute, cleanupOutdatedCaches, matchPrecache } from "workbox-precaching";
import { registerRoute, setCatchHandler } from "workbox-routing";
import { NetworkFirst, CacheFirst } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";
import { CacheableResponsePlugin } from "workbox-cacheable-response";
import { clientsClaim } from "workbox-core";

declare let self: ServiceWorkerGlobalScope;

const OFFLINE_URL = "/offline.html";
const SHELL_URL = "/index.html";
export const API_CACHE = "api-cache";

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// Page navigations: fresh HTML when online, cached shell when offline.
registerRoute(
  ({ request }) => request.mode === "navigate",
  new NetworkFirst({
    cacheName: "pages",
    networkTimeoutSeconds: 4,
    plugins: [new CacheableResponsePlugin({ statuses: [200] })],
  }),
);

// API reads: network-first, fall back to the last good response.
registerRoute(
  ({ url, request }) => request.method === "GET" && url.pathname.startsWith("/api/"),
  new NetworkFirst({
    cacheName: API_CACHE,
    networkTimeoutSeconds: 5,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 24 * 60 * 60 }),
    ],
  }),
);

// Member photos and other uploads.
registerRoute(
  ({ url, request }) => request.destination === "image" && url.pathname.startsWith("/uploads/"),
  new CacheFirst({
    cacheName: "uploads",
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 7 * 24 * 60 * 60 }),
    ],
  }),
);

// Catch handler: when a navigation fails (offline and not in the pages cache),
// serve the precached app shell, else the branded offline page.
setCatchHandler(async ({ request }) => {
  if (request.destination === "document" || request.mode === "navigate") {
    return (await matchPrecache(SHELL_URL)) || (await matchPrecache(OFFLINE_URL)) || Response.error();
  }
  return Response.error();
});

// Let the page clear cached member data on sign-out (shared-device privacy).
self.addEventListener("message", (event) => {
  if (event.data?.type === "CLEAR_USER_CACHE") {
    event.waitUntil(Promise.all([caches.delete(API_CACHE), caches.delete("pages")]));
  }
});
