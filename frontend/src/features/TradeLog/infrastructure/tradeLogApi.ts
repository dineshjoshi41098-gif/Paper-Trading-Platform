import { useQuery } from "@tanstack/react-query";

import { httpFetch } from "@/shared/api/HttpClient";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { QUERY_KEYS } from "@/shared/utils/cacheInvalidation";

import type { TradeLogResponse } from "../domain/types";

export function useTradeLogQuery(strategyId: number | null) {
  return useQuery<TradeLogResponse>({
    queryKey: QUERY_KEYS.tradeLog(strategyId),
    queryFn: () => {
      const qs = strategyId ? `?strategy_id=${strategyId}` : "";
      return httpFetch<TradeLogResponse>(`${ENDPOINTS.trading.tradeLog}${qs}`);
    },
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
}

