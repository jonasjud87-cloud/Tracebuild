import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        "tb-black": "#171815",
        "tb-surface": "#1c1d1a",
        "tb-graphite": "#2e2e30",
        "tb-graphite-hover": "#3a3a3d",
        "tb-white": "#ffffff",
        "tb-beige": "#ccc3b3",
        "tb-beige-hover": "#d8cebf",
        "tb-beige-deep": "#b5a893",
        "tb-cream": "#f4efe6",
        "tb-bronze-ink": "#6b6153",
        "tb-ink": "#171815",
        "tb-body": "#46464a",
        "tb-muted": "#5f5f64",
        "tb-sand": "#e9e3d8",
        "tb-line": "rgba(23,24,21,0.08)",
        "tb-ok": "#007a3d",
        "tb-ok-bg": "#d3f5e2",
        "tb-warn": "#b34700",
        "tb-warn-bg": "#ffe7bf",
        "tb-bad": "#d90000",
        "tb-bad-bg": "#ffdcd9",
      },
      fontFamily: {
        sans:    ["var(--font-sans)", "Arial", "Helvetica", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "Arial", "sans-serif"],
      },
      borderRadius: {
        sm: "var(--radius, 28px)",
        DEFAULT: "var(--radius, 28px)",
        md: "var(--radius, 28px)",
        lg: "var(--radius, 28px)",
        xl: "var(--radius, 28px)",
        "2xl": "var(--radius, 28px)",
        "3xl": "var(--radius, 28px)",
        full: "9999px",
      },
      boxShadow: {
        elevated: "0 1px 2px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.06), 0 8px 24px rgba(0,0,0,0.04)",
        float:    "0 4px 24px rgba(0,0,0,0.08), 0 12px 48px rgba(0,0,0,0.06)",
      },
    },
  },
  plugins: [],
};
export default config;
