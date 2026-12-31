import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { httpFetch } from "@/shared/api/HttpClient";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { invalidateTradingCaches, QUERY_KEYS } from "@/shared/utils/cacheInvalidation";

import type { CreateStrategyPayload, StrategySummary } from "../domain/types";

interface ListStrategiesResponse {
  strategies: StrategySummary[];
}

interface SingleStrategyResponse {
  strategy: StrategySummary;
}

interface TestTradeResponse {
  ok: boolean;
  symbol: string;
}

export function useStrategiesQuery(enabled: boolean = true) {
  return useQuery<StrategySummary[]>({
    queryKey: QUERY_KEYS.strategies,
    queryFn: async () => {
      const res = await httpFetch<ListStrategiesResponse>(ENDPOINTS.trading.strategies);
      return res.strategies ?? [];
    },
    enabled,
    refetchOnMount: true,
  });
}

export function useCreateStrategyMutation() {
  const client = useQueryClient();
  return useMutation<SingleStrategyResponse, Error, CreateStrategyPayload>({
    mutationFn: (payload) =>
      httpFetch<SingleStrategyResponse>(ENDPOINTS.trading.strategies, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      await invalidateTradingCaches(client);
    },
  });
}

export function useTryTestTradeMutation() {
  const client = useQueryClient();
  return useMutation<TestTradeResponse, Error, number>({
    mutationFn: (strategyId) =>
      httpFetch<TestTradeResponse>(ENDPOINTS.trading.strategyTestTrade(strategyId), {
        method: "POST",
      }),
    onSuccess: async () => {
      await invalidateTradingCaches(client);
    },
  });
}

export function useResetStrategyMutation() {
  const client = useQueryClient();
  return useMutation<{ ok: boolean; strategy: StrategySummary }, Error, number>({
    mutationFn: (strategyId) =>
      httpFetch<{ ok: boolean; strategy: StrategySummary }>(
        ENDPOINTS.trading.strategyReset(strategyId),
        { method: "POST" }
      ),
    onSuccess: async () => {
      await invalidateTradingCaches(client);
    },
  });
}

