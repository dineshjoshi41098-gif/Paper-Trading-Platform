import { useCallback, useMemo, useState } from "react";

import { useStrategiesQuery } from "@/features/Strategies";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { ERROR_MESSAGES } from "@/shared/constants/messages";
import { trackEvent } from "@/shared/utils/analytics";

import type { DailyPnlDay } from "../../domain/types";
import { useTradeLogQuery } from "../../infrastructure/tradeLogApi";

export function useTradeLogScreen() {
  const strategiesQuery = useStrategiesQuery();
  const [filterStrategyId, setFilterStrategyId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const numericStrategyId = filterStrategyId ? Number(filterStrategyId) : null;
  const tradeLogQuery = useTradeLogQuery(numericStrategyId);

  const dailyByDate = useMemo(() => {
    const map: Record<string, DailyPnlDay> = {};
    for (const d of tradeLogQuery.data?.daily_pnl ?? []) {
      map[d.day] = d;
    }
    return map;
  }, [tradeLogQuery.data]);

  const handleExportCsv = useCallback((): void => {
    trackEvent("csv_exported", "trade-log");
    const qs = filterStrategyId ? `?strategy_id=${filterStrategyId}` : "";
    window.location.href = `${ENDPOINTS.trading.tradeLogCsv}${qs}`;
  }, [filterStrategyId]);

  return {
    strategies: strategiesQuery.data ?? [],
    filterStrategyId,
    setFilterStrategyId,
    selectedDate,
    setSelectedDate,
    data: tradeLogQuery.data,
    dailyByDate,
    isLoading: tradeLogQuery.isLoading,
    isError: tradeLogQuery.isError,
    errorMessage:
      tradeLogQuery.error instanceof Error
        ? tradeLogQuery.error.message
        : ERROR_MESSAGES.unexpectedError,
    refetch: tradeLogQuery.refetch,
    handleExportCsv,
  };
}

