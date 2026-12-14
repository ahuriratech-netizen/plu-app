// Cloudflare Pages worker.
// /api and /uploads are passed to the PLU backend server-side, so the app works
// on any Pages domain without the backend's CORS list having to include it.
const BACKEND = "https://plu-app.onrender.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname.startsWith("/api/") || pathname.startsWith("/uploads/")) {
      const headers = new Headers(request.headers);
      headers.delete("origin");
      headers.delete("host");
      const ip = request.headers.get("cf-connecting-ip");
      if (ip) headers.set("x-forwarded-for", ip);
      const hasBody = request.method !== "GET" && request.method !== "HEAD";
      const upstream = await fetch(BACKEND + pathname + url.search, {
        method: request.method,
        headers,
        body: hasBody ? await request.arrayBuffer() : undefined,
        redirect: "manual",
      });
      return new Response(upstream.body, upstream);
    }

    if (pathname.startsWith("/assets/")) {
      return env.ASSETS.fetch(request);
    }

    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;

    return env.ASSETS.fetch(new URL("/index.html", url));
  }
};
