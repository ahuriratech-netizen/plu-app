import { handleUnauthorized } from "./session";

const BASE = import.meta.env.VITE_API_URL || "/api";

export function api(path: string): string {
  const clean = path.startsWith("/api") ? path.slice(4) : path;
  return BASE + clean;
}

/**
 * apiFetch - fetch with automatic auth header + 8s timeout.
 * Use this instead of raw fetch() for all API calls.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = path.startsWith("/api") || path.startsWith("http") ? path : api(path);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  const token = localStorage.getItem("plu_token");
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (init.body && !(init.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const res = await fetch(url, { ...init, headers, signal: controller.signal });
    if (res.status === 401) handleUnauthorized(url);
    return res;
  } catch (err: any) {
    if (err.name === "AbortError") {
      throw new Error("Request timed out after 8s. Check your connection.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
