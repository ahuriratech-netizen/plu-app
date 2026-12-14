import { create } from "zustand";
import { api } from "../lib/apiBase";
import { wakeServer, isTransient } from "./server";

/** POST to an auth endpoint. Waits for a sleeping server and retries once if no answer arrived. */
async function authPost(path: string, payload: unknown) {
  const send = () => fetch(api(path), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  let r: Response;
  try { r = await send(); }
  catch { await wakeServer(); r = await send(); } // no answer at all, so nothing was processed: safe to resend
  if (isTransient(r.status) && (await wakeServer())) r = await send(); // gateway error: the server never handled it
  let body: any = {};
  try { body = await r.json(); } catch { /* error page instead of JSON */ }
  if (!r.ok) throw { response: { status: r.status, data: body } };
  return body;
}

export const useAuth = create<any>((set) => ({
  token: localStorage.getItem("plu_token"),
  member: JSON.parse(localStorage.getItem("plu_member") || "null"),

  login: async (identifier: string, pin: string, rememberMe = false) => {
    const body = await authPost("/auth/login", { identifier, pin, rememberMe });
    if (body.mfaRequired) return { mfaRequired: true, mfaToken: body.mfaToken };
    localStorage.setItem("plu_token", body.token);
    localStorage.setItem("plu_member", JSON.stringify(body.member));
    set({ token: body.token, member: body.member });
    return body;
  },

  verifyMfa: async (mfaToken: string, code: string, rememberMe = false) => {
    const body = await authPost("/auth/mfa/verify", { mfaToken, code, rememberMe });
    localStorage.setItem("plu_token", body.token);
    localStorage.setItem("plu_member", JSON.stringify(body.member));
    set({ token: body.token, member: body.member });
    return body;
  },

  logout: () => {
    localStorage.removeItem("plu_token");
    localStorage.removeItem("plu_member");
    // Drop cached member data in the service worker (shared-device privacy)
    navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_CACHE" });
    set({ token: null, member: null });
  },
}));

export async function requestReset(identifier: string) {
  const r = await fetch(api("/auth/forgot"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier }),
  });
  const body = await r.json();
  if (!r.ok) throw { response: { status: r.status, data: body } };
  return body;
}

export async function confirmReset(token: string, pin: string) {
  const r = await fetch(api("/auth/reset"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, pin }),
  });
  const body = await r.json();
  if (!r.ok) throw { response: { status: r.status, data: body } };
  return body;
}
export async function register(payload: {
  name: string;
  phone: string;
  email?: string;
  pin: string;
  pathway?: "UGANDA" | "DIASPORA";
  location?: string;
  region?: string;
  subCounty?: string;
  village?: string;
  country?: string;
  sex?: "MALE" | "FEMALE";
  age?: number;
  identityNumber?: string;
  consent: boolean;
}) {
  const r = await fetch(api("/auth/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await r.json();
  if (!r.ok) throw { response: { status: r.status, data: body } };
  if (body.token && body.member) {
    localStorage.setItem("plu_token", body.token);
    localStorage.setItem("plu_member", JSON.stringify(body.member));
  }
  return body;
}
