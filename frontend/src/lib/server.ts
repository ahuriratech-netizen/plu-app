import { create } from "zustand";

/**
 * The PLU API host sleeps when idle and needs up to about a minute to wake.
 * Instead of failing every request during that time, the app wakes it once,
 * shows one "Connecting…" notice, and lets requests wait for it.
 */
type Status = "unknown" | "waking" | "ready" | "offline";
export const useServer = create<{ status: Status }>(() => ({ status: "unknown" }));

const BASE = import.meta.env.VITE_API_URL || "/api";
const MAX_WAIT_MS = 90_000;
let inflight: Promise<boolean> | null = null;
let readyAt = 0;

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function ping(timeoutMs: number): Promise<boolean> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(BASE + "/health", { cache: "no-store", signal: c.signal });
    return r.ok;
  } catch { return false; } finally { clearTimeout(t); }
}

/** Resolves true once the server answers (or false after ~90s / when the device is offline). */
export function wakeServer(): Promise<boolean> {
  if (Date.now() - readyAt < 5 * 60_000) return Promise.resolve(true);
  if (inflight) return inflight;
  inflight = (async () => {
    const start = Date.now();
    // Only show the notice if the first answer is slow.
    const notice = setTimeout(() => useServer.setState({ status: "waking" }), 2500);
    try {
      while (Date.now() - start < MAX_WAIT_MS) {
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          useServer.setState({ status: "offline" });
          await sleep(3000);
          continue;
        }
        if (await ping(30_000)) {
          readyAt = Date.now();
          useServer.setState({ status: "ready" });
          return true;
        }
        await sleep(2000);
      }
      useServer.setState({ status: "offline" });
      return false;
    } finally {
      clearTimeout(notice);
      inflight = null;
    }
  })();
  return inflight;
}

/** True for failures caused by the server waking or a dropped connection (worth one retry). */
export function isTransient(status: number | undefined): boolean {
  return status === undefined || status === 0 || status === 502 || status === 503 || status === 504 || status === 520 || status === 522 || status === 524;
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => { useServer.setState({ status: "unknown" }); wakeServer(); });
  window.addEventListener("offline", () => useServer.setState({ status: "offline" }));
}
