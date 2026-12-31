/**
 * Closed color palette synced 1:1 with tailwind.config.ts -> theme.extend.colors.
 * Use Tailwind classes (`bg-primary`, `text-foreground`, etc.) wherever possible;
 * use `BRAND.*` only for SVG strokes, icon colors, gradients, and JS-only props.
 */
export const BRAND = {
  /** Tailwind: bg-background / text-background */
  background: "#0a0d14",
  /** Tailwind: bg-surface / text-surface */
  surface: "#111622",
  /** Tailwind: bg-card / text-card */
  card: "#171f30",
  /** Tailwind: bg-card-hover */
  cardHover: "#1e2940",
  /** Tailwind: bg-input */
  input: "#0b0f19",
  /** Tailwind: border-border */
  border: "#232c40",
  /** Tailwind: border-border-strong */
  borderStrong: "#334155",
  /** Tailwind: text-foreground */
  foreground: "#eef2fb",
  /** Tailwind: text-muted */
  muted: "#94a3b8",
  /** Tailwind: text-dim */
  dim: "#64748b",
  /** Tailwind: bg-primary / text-primary */
  primary: "#6366f1",
  /** Tailwind: bg-primary-hover */
  primaryHover: "#4f46e5",
  /** Tailwind: bg-primary-soft */
  primarySoft: "#1e2249",
  /** Tailwind: text-primary-foreground */
  primaryForeground: "#ffffff",
  /** Tailwind: bg-profit / text-profit */
  profit: "#10b981",
  /** Tailwind: bg-profit-hover */
  profitHover: "#059669",
  /** Tailwind: bg-profit-soft */
  profitSoft: "#0e2925",
  /** Tailwind: text-profit-foreground */
  profitForeground: "#03150e",
  /** Tailwind: bg-destructive / text-destructive */
  destructive: "#f43f5e",
  /** Tailwind: bg-destructive-hover */
  destructiveHover: "#e11d48",
  /** Tailwind: bg-destructive-soft */
  destructiveSoft: "#2c1421",
  /** Tailwind: text-destructive-foreground */
  destructiveForeground: "#ffffff",
  /** Tailwind: bg-cyan / text-cyan */
  cyan: "#38bdf8",
  /** Tailwind: bg-cyan-soft */
  cyanSoft: "#0f273a",
  /** Tailwind: bg-amber / text-amber */
  amber: "#f59e0b",
  /** Tailwind: bg-amber-soft */
  amberSoft: "#2b2112",
  /** Tailwind: bg-indigo-soft */
  indigoSoft: "#1d2348",
  /** Tailwind: bg-itm-tint */
  itmTint: "#141d31",
  /** Tailwind: bg-atm-tint */
  atmTint: "#1c2344",
  /** Tailwind: shadow-shadow */
  shadow: "#000000",
} as const;

export const FONT_SIZE = {
  micro: 10,
  xs: 11,
  sm: 12.5,
  base: 13.5,
  lg: 15,
  xl: 18,
  xxl: 24,
} as const;

