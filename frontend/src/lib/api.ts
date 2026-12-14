import axios from "axios";
import { handleUnauthorized } from "./session";

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/api", timeout: 15000 });
api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("plu_token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) handleUnauthorized(String(err.config?.url || ""));
    return Promise.reject(err);
  }
);
