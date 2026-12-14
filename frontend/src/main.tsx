import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./i18n/index";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { registerSW } from "virtual:pwa-register";

// Apply the saved theme before the first paint (no light flash in dark mode).
if (localStorage.getItem("theme") === "dark") document.documentElement.classList.add("dark");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);

// Register the PLU service worker (PWA, built from src/sw.ts). autoUpdate:
// a new deployment activates on the next load without a prompt.
registerSW({ immediate: true });