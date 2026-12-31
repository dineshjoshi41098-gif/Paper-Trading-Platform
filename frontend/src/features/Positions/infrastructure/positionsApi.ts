import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { httpFetch } from "@/shared/api/HttpClient";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { invalidateTradingCaches, QUERY_KEYS } from "@/shared/utils/cacheInvalidation";

import type { PositionsResponse } from "../domain/types";

export function usePositionsQuery(strategyId?: number | null) {
  return useQuery<PositionsResponse>({
    queryKey: QUERY_KEYS.positions(strategyId),
    queryFn: () => {
      const qs = strategyId ? `?strategy_id=${strategyId}` : "";
      return httpFetch<PositionsResponse>(`${ENDPOINTS.trading.positions}${qs}`);
    },
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
}

export function useSquareOffMutation() {
  const client = useQueryClient();
  return useMutation<
    { ok: boolean },
    Error,
    { strategyId: number; symbol?: string | null }
  >({
    mutationFn: ({ strategyId, symbol }) =>
      httpFetch<{ ok: boolean }>(ENDPOINTS.trading.squareOff, {
        method: "POST",
        body: JSON.stringify({
          strategy_id: strategyId,
          symbol: symbol ?? null,
        }),
      }),
    onSuccess: async () => {
      await invalidateTradingCaches(client);
    },
  });
}

export function useCancelOrderMutation() {
  const client = useQueryClient();
  return useMutation<{ ok: boolean }, Error, number>({
    mutationFn: (orderId) =>
      httpFetch<{ ok: boolean }>(ENDPOINTS.trading.cancelOrder(orderId), {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await invalidateTradingCaches(client);
    },
  });
}

