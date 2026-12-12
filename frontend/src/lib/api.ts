import axios from "axios";
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/api" });
api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("plu_token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});
