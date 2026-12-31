import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useToast } from "@/components/ui";
import { useAuthContext } from "@/features/Auth";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "@/shared/constants/messages";
import { trackEvent } from "@/shared/utils/analytics";

import {
  useCancelOrderMutation,
  usePositionsQuery,
  useSquareOffMutation,
} from "../../infrastructure/positionsApi";

export function usePositionsScreen() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { setActiveStrategyId } = useAuthContext();

  const positionsQuery = usePositionsQuery(null);
  const squareOffMutation = useSquareOffMutation();
  const cancelOrderMutation = useCancelOrderMutation();
  const [confirmBookId, setConfirmBookId] = useState<number | null>(null);

  const handleGoToTerminal = useCallback(
    (strategyId: number): void => {
      setActiveStrategyId(strategyId);
      navigate("/terminal");
    },
    [setActiveStrategyId, navigate]
  );

  const handleSquareOffSingle = useCallback(
    async (strategyId: number, symbol: string): Promise<void> => {
      try {
        await squareOffMutation.mutateAsync({ strategyId, symbol });
        trackEvent("position_squared_off", "positions");
        showToast(SUCCESS_MESSAGES.positionSquaredOff, "ok");
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
      }
    },
    [squareOffMutation, showToast]
  );

  const handleConfirmSquareOffBook = useCallback(async (): Promise<void> => {
    if (confirmBookId === null || squareOffMutation.isPending) return;
    try {
      await squareOffMutation.mutateAsync({ strategyId: confirmBookId, symbol: null });
      trackEvent("position_squared_off", "positions");
      setConfirmBookId(null);
      showToast(SUCCESS_MESSAGES.allPositionsSquaredOff, "ok");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
    }
  }, [confirmBookId, squareOffMutation, showToast]);

  const handleCancelOrder = useCallback(
    async (orderId: number): Promise<void> => {
      try {
        await cancelOrderMutation.mutateAsync(orderId);
        showToast(SUCCESS_MESSAGES.orderCancelled, "ok");
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
      }
    },
    [cancelOrderMutation, showToast]
  );

  return {
    data: positionsQuery.data,
    isLoading: positionsQuery.isLoading,
    isError: positionsQuery.isError,
    errorMessage:
      positionsQuery.error instanceof Error
        ? positionsQuery.error.message
        : ERROR_MESSAGES.unexpectedError,
    refetch: positionsQuery.refetch,
    isMutating: squareOffMutation.isPending || cancelOrderMutation.isPending,
    confirmBookId,
    setConfirmBookId,
    handleGoToTerminal,
    handleSquareOffSingle,
    handleConfirmSquareOffBook,
    handleCancelOrder,
  };
}

