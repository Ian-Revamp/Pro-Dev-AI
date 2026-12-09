import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0F1B2D",
          soft: "#16263D",
          line: "#243650",
        },
        amber: {
          DEFAULT: "#F5A524",
          soft: "rgb(var(--amber-soft) / <alpha-value>)",
          deep: "rgb(var(--amber-deep) / <alpha-value>)",
        },
        paper: "rgb(var(--paper) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        chip: "rgb(var(--chip) / <alpha-value>)",
        selected: "rgb(var(--selected) / <alpha-value>)",
        skeleton: "rgb(var(--skeleton) / <alpha-value>)",
        "line-strong": "rgb(var(--line-strong) / <alpha-value>)",
        steel: {
          DEFAULT: "rgb(var(--steel) / <alpha-value>)",
          soft: "rgb(var(--steel-soft) / <alpha-value>)",
          line: "rgb(var(--steel-line) / <alpha-value>)",
        },
        danger: {
          DEFAULT: "rgb(var(--danger) / <alpha-value>)",
          soft: "rgb(var(--danger-soft) / <alpha-value>)",
          solid: "rgb(var(--danger-solid) / <alpha-value>)",
        },
        success: {
          DEFAULT: "rgb(var(--success) / <alpha-value>)",
          soft: "rgb(var(--success-soft) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: [
          '"Inter Variable"',
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "var(--shadow-card)",
        panel: "var(--shadow-panel)",
        lift: "var(--shadow-lift)",
      },
      keyframes: {
        "flash-in": {
          "0%": {
            opacity: "0",
            transform: "translateY(-8px)",
            backgroundColor: "rgba(245, 165, 36, 0.20)",
          },
          "60%": {
            opacity: "1",
            transform: "translateY(0)",
            backgroundColor: "rgba(245, 165, 36, 0.12)",
          },
          "100%": {
            opacity: "1",
            transform: "translateY(0)",
            backgroundColor: "transparent",
          },
        },
        "rise-in": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.45" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
        "bubble-in": {
          "0%": { opacity: "0", transform: "translateY(4px) scale(0.99)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
      },
      animation: {
        "flash-in": "flash-in 900ms ease-out",
        "rise-in": "rise-in 240ms ease-out",
        "pulse-soft": "pulse-soft 2.4s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
        "bubble-in": "bubble-in 180ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
