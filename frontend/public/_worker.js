// Cloudflare Pages worker.
// - /api/* and /uploads/* are forwarded to the backend on Render, so the site and
//   the API share one origin (no CORS setup, no VITE_API_URL needed).
// - Everything else is served from the built site, with index.html as the
//   single-page-app fallback.
// Set API_ORIGIN in the Pages project settings to point somewhere else.
const DEFAULT_API_ORIGIN = "https://plu-app-voe4.onrender.com";

function isBackendPath(pathname) {
  return pathname === "/api" || pathname.startsWith("/api/") || pathname.startsWith("/uploads/");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (isBackendPath(url.pathname)) {
      const apiOrigin = (env.API_ORIGIN || DEFAULT_API_ORIGIN).replace(/\/+$/, "");
      const target = new URL(url.pathname + url.search, apiOrigin);
      const headers = new Headers(request.headers);
      // Pass the visitor's real IP so the backend's per-IP rate limits work.
      // Overwrite (not append) so clients cannot spoof it.
      const clientIp = request.headers.get("CF-Connecting-IP");
      if (clientIp) headers.set("X-Forwarded-For", clientIp);
      headers.set("X-Forwarded-Host", url.host);
      headers.set("X-Forwarded-Proto", url.protocol.replace(":", ""));
      const hasBody = !["GET", "HEAD"].includes(request.method);
      return fetch(target, {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: "manual",
      });
    }

    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;
    // Missing JS/CSS files should stay 404, not turn into the HTML page.
    if (url.pathname.startsWith("/assets/")) return asset;
    return env.ASSETS.fetch(new URL("/index.html", url));
  },
};
