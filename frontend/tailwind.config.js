/** @type {import('tailwindcss').Config} */
const channel = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: "#E5B800",
        "accent-hover": "#d4a700",
        // PLU brand palette (yellow dominant, red, black) — from the original design
        brand: { yellow: "#FFD400", red: "#E60012", black: "#0B0B0B" },
        plu: { yellow: "#FFD400", red: "#E60012", ink: "#0B0B0B", paper: "#E9E4DA", gold: "#D4AF37" },
        ink: { 50: "#F7F7F8", 100: "#EEEFF1", 200: "#D5D7DC", 300: "#B0B4BC", 400: "#7C8290", 500: "#565D6B", 600: "#3D434E", 700: "#2A2F38", 800: "#181B20", 900: "#0B0B0B" },
        // Semantic theme colours (light/dark values live in src/index.css)
        surface: channel("surface"),
        "surface-alt": channel("surface-alt"),
        border: channel("border"),
        text: channel("text"),
        muted: channel("muted"),
        subtle: channel("subtle"),
        error: channel("error"),
        info: channel("info"),
        success: channel("success"),
        warning: channel("warning"),
      },
      borderRadius: {
        card: "1rem",
        control: "0.75rem",
      },
    },
  },
  plugins: [],
}
