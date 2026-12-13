import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./i18n/index";
import App from "./App";
import { registerSW } from "virtual:pwa-register";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Register the PLU service worker (PWA, built from src/sw.ts). autoUpdate:
// a new deployment activates on the next load without a prompt.
registerSW({ immediate: true });