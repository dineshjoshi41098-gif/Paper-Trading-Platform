import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { httpFetch } from "@/shared/api/HttpClient";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { TIMEOUTS } from "@/shared/constants/timeouts";
import { invalidateTradingCaches, QUERY_KEYS } from "@/shared/utils/cacheInvalidation";

import type {
  BasketLeg,
  ChainSnapshot,
  PayoffAnalysis,
  TickerItem,
  UnderlyingSymbol,
} from "../domain/types";

interface TickersResponse {
  tickers: TickerItem[];
  practice_mode: boolean;
  market_open_ist: boolean;
  last_nse_status: string;
}

export interface PayoffPayload {
  underlying: UnderlyingSymbol;
  legs: Array<{
    underlying: UnderlyingSymbol;
    expiry: string;
    strike: number;
    option_type: string;
    side: string;
    lots: number;
    entry_price: number | null;
  }>;
  strategy_id: number | null;
  include_open_positions: boolean;
  target_spot: number | null;
  days_forward: number;
  iv_shift_pct: number;
}

export function useTickersQuery() {
  return useQuery<TickersResponse>({
    queryKey: QUERY_KEYS.tickers,
    queryFn: () => httpFetch<TickersResponse>(ENDPOINTS.market.tickers),
    refetchInterval: TIMEOUTS.terminalPollMs,
  });
}

export function useOptionChainQuery(underlying: UnderlyingSymbol, expiry: string | null) {
  return useQuery<ChainSnapshot>({
    queryKey: QUERY_KEYS.chain(underlying, expiry),
    queryFn: () => {
      const qs = expiry
        ? `?underlying=${encodeURIComponent(underlying)}&expiry=${encodeURIComponent(expiry)}`
        : `?underlying=${encodeURIComponent(underlying)}`;
      return httpFetch<ChainSnapshot>(`${ENDPOINTS.market.chain}${qs}`);
    },
    refetchInterval: TIMEOUTS.terminalPollMs,
  });
}

export function usePayoffMutation() {
  return useMutation<PayoffAnalysis, Error, PayoffPayload>({
    mutationFn: (payload) =>
      httpFetch<PayoffAnalysis>(ENDPOINTS.market.payoff, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  });
}

export function usePlaceOrdersMutation() {
  const client = useQueryClient();
  return useMutation<
    { ok: boolean },
    Error,
    { strategyId: number; legs: BasketLeg[] }
  >({
    mutationFn: ({ strategyId, legs }) =>
      httpFetch<{ ok: boolean }>(ENDPOINTS.trading.strategyOrders(strategyId), {
        method: "POST",
        body: JSON.stringify({ legs }),
      }),
    onSuccess: async () => {
      await invalidateTradingCaches(client);
    },
  });
}

export function useTogglePracticeModeMutation() {
  const client = useQueryClient();
  return useMutation<{ practice_mode: boolean }, Error, boolean>({
    mutationFn: (enabled) =>
      httpFetch<{ practice_mode: boolean }>(ENDPOINTS.market.practiceMode, {
        method: "POST",
        body: JSON.stringify({ enabled }),
      }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: QUERY_KEYS.authMe }),
        invalidateTradingCaches(client),
      ]);
    },
  });
}

export function usePollNseNowMutation() {
  const client = useQueryClient();
  return useMutation<{ nse_live: boolean; last_nse_status: string }, Error, void>({
    mutationFn: () =>
      httpFetch<{ nse_live: boolean; last_nse_status: string }>(ENDPOINTS.market.pollNow, {
        method: "POST",
      }),
    onSuccess: async () => {
      await invalidateTradingCaches(client);
    },
  });
}

