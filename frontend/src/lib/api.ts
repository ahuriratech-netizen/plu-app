import axios from "axios";
import { handleUnauthorized } from "./session";
import { wakeServer, isTransient } from "./server";

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/api", timeout: 60000 });
api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("plu_token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const status = err?.response?.status;
    if (status === 401) handleUnauthorized(String(err.config?.url || ""));
    // Server waking up or connection blip: wait for it, then retry once.
    // Only reads are retried automatically, so nothing is ever submitted twice.
    const cfg = err?.config;
    const method = String(cfg?.method || "get").toLowerCase();
    if (cfg && !cfg.__retried && method === "get" && isTransient(status)) {
      cfg.__retried = true;
      if (await wakeServer()) return api.request(cfg);
    }
    return Promise.reject(err);
  }
);
