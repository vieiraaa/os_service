import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#161E2E",        // texto principal / sidebar
        surface: "#FFFFFF",
        canvas: "#F5F6F8",      // fundo da aplicação
        line: "#E2E5EA",
        muted: "#6B7280",
        tag: {
          DEFAULT: "#0F6E66",   // teal do "asset tag" - cor de assinatura
          light: "#E3F1EF",
          dark: "#0B4F49",
        },
        alert: {
          amber: "#B4650B",
          amberLight: "#FBEBD8",
          red: "#B3261E",
          redLight: "#FBEAE9",
          green: "#1E7A46",
          greenLight: "#E7F4EC",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-plex)", "system-ui", "sans-serif"],
        mono: ["var(--font-plex-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        tag: "4px",
      },
    },
  },
  plugins: [],
};

export default config;
