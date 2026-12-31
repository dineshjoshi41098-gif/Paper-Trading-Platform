import { QueryClient } from "@tanstack/react-query";

export const QUERY_KEYS = {
  authMe: ["auth", "me"] as const,
  strategies: ["trading", "strategies"] as const,
  positions: (strategyId?: number | null) =>
    ["trading", "positions", strategyId ?? "all"] as const,
  tradeLog: (strategyId?: number | null) =>
    ["trading", "tradeLog", strategyId ?? "all"] as const,
  tickers: ["market", "tickers"] as const,
  chain: (underlying: string, expiry?: string | null) =>
    ["market", "chain", underlying, expiry ?? "default"] as const,
  messages: ["trading", "messages"] as const,
  adminAnalytics: ["admin", "analytics"] as const,
} as const;

export async function invalidateTradingCaches(client: QueryClient): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: ["trading"] }),
    client.invalidateQueries({ queryKey: ["market"] }),
  ]);
}

