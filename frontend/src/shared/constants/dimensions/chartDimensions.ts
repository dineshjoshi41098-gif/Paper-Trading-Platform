/** Layout dimensions that cannot be expressed cleanly as Tailwind utilities */
export const PAYOFF_CHART_DIMENSIONS = {
  svgWidth: 720,
  svgHeight: 310,
  padLeft: 68,
  padRight: 20,
  padTop: 24,
  padBottom: 34,
  emptyStateHeight: 310,
} as const;

export const CUMULATIVE_CHART_DIMENSIONS = {
  svgWidth: 700,
  svgHeight: 190,
  padLeft: 62,
  padRight: 16,
  padTop: 16,
  padBottom: 26,
} as const;

