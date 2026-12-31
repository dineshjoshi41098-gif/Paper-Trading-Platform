import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useToast } from "@/components/ui";
import { useAuthContext } from "@/features/Auth";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "@/shared/constants/messages";
import { trackEvent } from "@/shared/utils/analytics";

import type { ProductMode, StrategySummary } from "../../domain/types";
import {
  useCreateStrategyMutation,
  useResetStrategyMutation,
  useStrategiesQuery,
  useTryTestTradeMutation,
} from "../../infrastructure/strategiesApi";

export function useStrategiesScreen() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { setActiveStrategyId } = useAuthContext();

  const strategiesQuery = useStrategiesQuery();
  const createMutation = useCreateStrategyMutation();
  const testTradeMutation = useTryTestTradeMutation();
  const resetMutation = useResetStrategyMutation();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<StrategySummary | null>(null);

  const handleOpenTrade = useCallback(
    (id: number): void => {
      setActiveStrategyId(id);
      navigate("/terminal");
    },
    [setActiveStrategyId, navigate]
  );

  const handleOpenLog = useCallback(
    (id: number): void => {
      setActiveStrategyId(id);
      navigate(`/trade-log?strategy_id=${id}`);
    },
    [setActiveStrategyId, navigate]
  );

  const handleCreate = useCallback(
    async (name: string, productMode: ProductMode): Promise<void> => {
      try {
        const res = await createMutation.mutateAsync({
          name,
          product_mode: productMode,
        });
        trackEvent("strategy_created", "strategies");
        setActiveStrategyId(res.strategy.id);
        setIsCreateOpen(false);
        showToast(SUCCESS_MESSAGES.strategyCreated, "ok");
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
      }
    },
    [createMutation, setActiveStrategyId, showToast]
  );

  const handleTryTestTrade = useCallback(
    async (id: number): Promise<void> => {
      try {
        const res = await testTradeMutation.mutateAsync(id);
        trackEvent("test_trade_run", "strategies");
        showToast(`Test round-trip filled on ${res.symbol}! Check Trade Log.`, "ok");
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
      }
    },
    [testTradeMutation, showToast]
  );

  const handleConfirmReset = useCallback(async (): Promise<void> => {
    if (!resetTarget || resetMutation.isPending) return;
    try {
      await resetMutation.mutateAsync(resetTarget.id);
      setResetTarget(null);
      showToast(SUCCESS_MESSAGES.strategyReset, "ok");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
    }
  }, [resetTarget, resetMutation, showToast]);

  return {
    strategies: strategiesQuery.data ?? [],
    isLoading: strategiesQuery.isLoading,
    isError: strategiesQuery.isError,
    errorMessage:
      strategiesQuery.error instanceof Error
        ? strategiesQuery.error.message
        : ERROR_MESSAGES.unexpectedError,
    refetch: strategiesQuery.refetch,
    isCreateOpen,
    setIsCreateOpen,
    isCreating: createMutation.isPending,
    isTesting: testTradeMutation.isPending,
    resetTarget,
    setResetTarget,
    isResetting: resetMutation.isPending,
    handleOpenTrade,
    handleOpenLog,
    handleCreate,
    handleTryTestTrade,
    handleConfirmReset,
  };
}

