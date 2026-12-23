import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: "#f6f2fd", 100: "#ece4fa", 200: "#d9c8f5", 500: "#7c3aed", 600: "#6d28d9", 700: "#5b21b6", 900: "#2e1065" },
        ink: "#222325",
        muted: "#74767e",
        line: "#e4e5e7",
      },
      fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"] },
      boxShadow: {
        card: "0 1px 3px rgba(0,0,0,.06)",
        pop: "0 4px 16px rgba(0,0,0,.10)",
      },
      maxWidth: { site: "1400px" },
    },
  },
  plugins: [],
} satisfies Config;
