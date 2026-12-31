import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#0a0d14",
        surface: "#111622",
        card: "#171f30",
        "card-hover": "#1e2940",
        input: "#0b0f19",
        border: "#232c40",
        "border-strong": "#334155",
        foreground: "#eef2fb",
        muted: "#94a3b8",
        dim: "#64748b",
        primary: "#6366f1",
        "primary-hover": "#4f46e5",
        "primary-soft": "#1e2249",
        "primary-foreground": "#ffffff",
        profit: "#10b981",
        "profit-hover": "#059669",
        "profit-soft": "#0e2925",
        "profit-foreground": "#03150e",
        destructive: "#f43f5e",
        "destructive-hover": "#e11d48",
        "destructive-soft": "#2c1421",
        "destructive-foreground": "#ffffff",
        cyan: "#38bdf8",
        "cyan-soft": "#0f273a",
        amber: "#f59e0b",
        "amber-soft": "#2b2112",
        "indigo-soft": "#1d2348",
        "itm-tint": "#141d31",
        "atm-tint": "#1c2344",
        shadow: "#000000",
      },
      borderRadius: {
        sm: "8px",
        md: "12px",
        lg: "16px",
        xl: "24px",
        xxl: "32px",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;

