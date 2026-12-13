import { create } from "zustand";
import { api } from "../lib/apiBase";

export const useAuth = create<any>((set) => ({
  token: localStorage.getItem("plu_token"),
  member: JSON.parse(localStorage.getItem("plu_member") || "null"),

  login: async (identifier: string, pin: string, rememberMe = false) => {
    const r = await fetch(api("/auth/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, pin, rememberMe }),
    });
    const body = await r.json();
    if (!r.ok) throw { response: { status: r.status, data: body } };
    if (body.mfaRequired) return { mfaRequired: true, mfaToken: body.mfaToken };
    localStorage.setItem("plu_token", body.token);
    localStorage.setItem("plu_member", JSON.stringify(body.member));
    set({ token: body.token, member: body.member });
    return body;
  },

  verifyMfa: async (mfaToken: string, code: string, rememberMe = false) => {
    const r = await fetch(api("/auth/mfa/verify"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mfaToken, code, rememberMe }),
    });
    const body = await r.json();
    if (!r.ok) throw { response: { status: r.status, data: body } };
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
