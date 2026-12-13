import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Custom service worker (src/sw.ts) so navigation failures have an
      // explicit catch handler that serves the app shell or /offline.html.
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      injectRegister: false, // registered in src/main.tsx via virtual:pwa-register
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        // Large marketing photos are fetched on demand, not precached.
        globIgnores: ["**/*.jpg", "**/*.orig", "**/plu-home-*", "**/slide-*"],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      includeAssets: ["offline.html", "plu-lion-logo.png", "icons/*.png"],
      manifest: {
        name: "PLU Mobi",
        short_name: "PLU",
        description: "Membership, verification and corruption reporting for the Patriotic League of Uganda.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        theme_color: "#FFD400",
        background_color: "#0B0B0B",
        lang: "en",
        categories: ["government", "social", "productivity"],
        icons: [
          { src: "/icons/pwa-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/pwa-maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        shortcuts: [
          { name: "Verify a member", short_name: "Verify", url: "/verify", icons: [{ src: "/icons/pwa-192x192.png", sizes: "192x192" }] },
          { name: "Report corruption", short_name: "Report", url: "/corruption/report", icons: [{ src: "/icons/pwa-192x192.png", sizes: "192x192" }] },
        ],
      },
    }),
  ],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react-dom")) return "react-vendor";
          if (id.includes("node_modules/react/")) return "react-vendor";
          if (id.includes("node_modules/react-router")) return "router";
          if (id.includes("node_modules/lucide-react")) return "ui-vendor";
          if (id.includes("node_modules/sonner")) return "ui-vendor";
          if (id.includes("node_modules/i18next")) return "i18n-vendor";
          if (id.includes("node_modules/react-i18next")) return "i18n-vendor";
          if (id.includes("node_modules/i18next-browser-languagedetector")) return "i18n-vendor";
        },
      },
    },
  },
  server: {
    port: 5175,
    host: true,
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
        secure: false,
      },
      "/uploads": {
        target: "http://localhost:4000",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
