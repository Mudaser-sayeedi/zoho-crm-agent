import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Semantic theme colors driven by CSS variables
        app: {
          bg: "var(--c-bg)",
          surface: "var(--c-surface)",
          sidebar: "var(--c-sidebar)",
          border: "var(--c-border)",
          text: "var(--c-text)",
          muted: "var(--c-muted)",
          subtle: "var(--c-subtle)",
        },
        zoho: {
          red: "#E42527",
          dark: "#1a1a2e",
          darker: "#0f0f1a",
          card: "#16213e",
          border: "#0f3460",
          accent: "#533483",
          green: "#2ECC71",
          yellow: "#F39C12",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      animation: {
        "fade-in": "fadeIn 0.3s ease-in-out",
        "slide-up": "slideUp 0.3s ease-out",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "spin-slow": "spin 2s linear infinite",
        typing: "typing 1.5s steps(3) infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { transform: "translateY(10px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        typing: {
          "0%, 100%": { content: "." },
          "33%": { content: ".." },
          "66%": { content: "..." },
        },
      },
    },
  },
  plugins: [],
};

export default config;
