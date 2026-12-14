import { handleUnauthorized } from "./session";
import { wakeServer, isTransient } from "./server";

const BASE = import.meta.env.VITE_API_URL || "/api";

export function api(path: string): string {
  const clean = path.startsWith("/api") ? path.slice(4) : path;
  return BASE + clean;
}

/**
 * apiFetch - fetch with automatic auth header, a 60s timeout, and one retry
 * of reads while the server wakes up.
 * Use this instead of raw fetch() for all API calls.
 */
export async function apiFetch(path: string, init: RequestInit = {}, retried = false): Promise<Response> {
  const url = path.startsWith("/api") || path.startsWith("http") ? path : api(path);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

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
    const isRead = !init.method || init.method.toUpperCase() === "GET";
    let res: Response;
    try {
      res = await fetch(url, { ...init, headers, signal: controller.signal });
    } catch (err: any) {
      if (!retried && isRead && err.name !== "AbortError" && (await wakeServer())) return apiFetch(path, init, true);
      throw err;
    }
    if (!retried && isRead && isTransient(res.status) && (await wakeServer())) return apiFetch(path, init, true);
    if (res.status === 401) handleUnauthorized(url);
    return res;
  } catch (err: any) {
    if (err.name === "AbortError") {
      throw new Error("The PLU server took too long to answer. Check your connection and try again.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
