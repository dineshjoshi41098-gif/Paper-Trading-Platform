import { useCallback, useEffect, useMemo, useState } from "react";

import { useToast } from "@/components/ui";
import { useAuthContext } from "@/features/Auth";
import {
  useCancelOrderMutation,
  usePositionsQuery,
  useSquareOffMutation,
} from "@/features/Positions";
import { useStrategiesQuery } from "@/features/Strategies";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "@/shared/constants/messages";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";
import { trackEvent } from "@/shared/utils/analytics";

import { buildPresetBasketLegs } from "../../domain/presets";
import type {
  BasketLeg,
  OptionType,
  OrderSide,
  PayoffMode,
  PresetKey,
  RightTabKey,
  UnderlyingSymbol,
} from "../../domain/types";
import {
  useOptionChainQuery,
  usePayoffMutation,
  usePlaceOrdersMutation,
  usePollNseNowMutation,
  useTickersQuery,
} from "../../infrastructure/terminalApi";

export function useTerminalScreen() {
  const { showToast } = useToast();
  const { activeStrategyId, setActiveStrategyId } = useAuthContext();

  const [underlying, setUnderlying] = useState<UnderlyingSymbol>("NIFTY");
  const [expiry, setExpiry] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<RightTabKey>("build");
  const [payoffMode, setPayoffMode] = useState<PayoffMode>("live");
  const [showGreeks, setShowGreeks] = useState(true);
  const [chainFilter, setChainFilter] = useState("");
  const [side, setSide] = useState<OrderSide>("BUY");
  const [optionType, setOptionType] = useState<OptionType>("CE");
  const [strike, setStrike] = useState<number>(25450);
  const [lots, setLots] = useState<number>(1);
  const [limitPrice, setLimitPrice] = useState("");
  const [restUntilFilled, setRestUntilFilled] = useState(true);
  const [slPrice, setSlPrice] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [basket, setBasket] = useState<BasketLeg[]>([]);
  const [targetSpot, setTargetSpot] = useState<number | null>(null);
  const [daysForward, setDaysForward] = useState<number>(PLATFORM_RATES.defaultDaysForward);
  const [ivShiftPct, setIvShiftPct] = useState<number>(0);

  const strategiesQuery = useStrategiesQuery();
  const tickersQuery = useTickersQuery();
  const chainQuery = useOptionChainQuery(underlying, expiry);
  const positionsQuery = usePositionsQuery(activeStrategyId);

  const payoffMutation = usePayoffMutation();
  const placeOrdersMutation = usePlaceOrdersMutation();
  const pollNseMutation = usePollNseNowMutation();
  const squareOffMutation = useSquareOffMutation();
  const cancelOrderMutation = useCancelOrderMutation();

  const strategies = useMemo(() => strategiesQuery.data ?? [], [strategiesQuery.data]);
  const activeStrategy = useMemo(
    () => strategies.find((s) => s.id === activeStrategyId) ?? strategies[0],
    [strategies, activeStrategyId]
  );
  const effectiveStrategyId = activeStrategy?.id ?? null;

  useEffect(() => {
    if (!activeStrategyId && strategies.length > 0) {
      setActiveStrategyId(strategies[0].id);
    }
  }, [activeStrategyId, strategies, setActiveStrategyId]);

  const chain = chainQuery.data;

  useEffect(() => {
    if (!chain) return;
    if (!expiry || !chain.expiries.includes(expiry)) {
      setExpiry(chain.selected_expiry);
    }
    const rowExists = chain.rows.some((r) => Math.abs(r.strike - strike) < 0.01);
    if (!rowExists) {
      setStrike(Math.round(chain.spot / chain.strike_step) * chain.strike_step);
    }
    if (targetSpot === null) {
      setTargetSpot(Math.round(chain.spot));
    }
  }, [chain, expiry, strike, targetSpot]);

  const { mutate: runPayoff } = payoffMutation;
  useEffect(() => {
    if (!chain) return;
    runPayoff({
      underlying,
      legs: basket.map((l) => ({
        underlying: l.underlying,
        expiry: l.expiry,
        strike: l.strike,
        option_type: l.option_type,
        side: l.side,
        lots: l.lots,
        entry_price: l.limit_price ?? null,
      })),
      strategy_id: effectiveStrategyId,
      include_open_positions: payoffMode === "live",
      target_spot: targetSpot ?? chain.spot,
      days_forward: daysForward,
      iv_shift_pct: ivShiftPct,
    });
  }, [
    chain,
    underlying,
    basket,
    effectiveStrategyId,
    payoffMode,
    targetSpot,
    daysForward,
    ivShiftPct,
    runPayoff,
  ]);

  const currentLtp = useMemo(() => {
    if (!chain) return 0;
    if (optionType === "FUT") return chain.futures_ltp;
    const row = chain.rows.find((r) => Math.abs(r.strike - strike) < 0.01);
    if (!row) return 0;
    return optionType === "CE" ? row.call_ltp : row.put_ltp;
  }, [chain, optionType, strike]);

  const buildSingleLeg = useCallback((): BasketLeg | null => {
    if (!chain) return null;
    const lp = limitPrice.trim() ? Number(limitPrice) : null;
    const sl = slPrice.trim() ? Number(slPrice) : null;
    const tg = targetPrice.trim() ? Number(targetPrice) : null;
    return {
      underlying,
      expiry: chain.selected_expiry,
      strike: optionType === "FUT" ? chain.spot : strike,
      option_type: optionType,
      side,
      lots,
      order_type: lp ? "LIMIT" : "MARKET",
      limit_price: lp,
      rest_until_filled: restUntilFilled,
      sl_price: sl,
      target_price: tg,
    };
  }, [
    chain,
    limitPrice,
    slPrice,
    targetPrice,
    underlying,
    optionType,
    strike,
    side,
    lots,
    restUntilFilled,
  ]);

  const handleSelectIndex = useCallback((sym: UnderlyingSymbol): void => {
    setUnderlying(sym);
    setExpiry(null);
    setTargetSpot(null);
  }, []);

  const handleApplyPreset = useCallback(
    (presetKey: PresetKey): void => {
      if (!chain) return;
      const legs = buildPresetBasketLegs(
        presetKey,
        underlying,
        chain.spot,
        chain.strike_step,
        chain.selected_expiry
      );
      setBasket(legs);
      trackEvent("preset_applied", "terminal", { preset: presetKey, underlying });
      showToast(`Loaded ${presetKey.replace("_", " ").toUpperCase()} into Basket`, "ok");
    },
    [chain, underlying, showToast]
  );

  const handleAddToBasket = useCallback((): void => {
    const leg = buildSingleLeg();
    if (!leg) return;
    setBasket((prev) => [...prev, leg]);
    trackEvent("leg_added", "terminal", {
      underlying: leg.underlying,
      side: leg.side,
      option_type: leg.option_type,
    });
  }, [buildSingleLeg]);

  const handleExecuteSingle = useCallback(async (): Promise<void> => {
    const leg = buildSingleLeg();
    if (!leg || !effectiveStrategyId || placeOrdersMutation.isPending) return;
    try {
      await placeOrdersMutation.mutateAsync({ strategyId: effectiveStrategyId, legs: [leg] });
      trackEvent("order_placed", "terminal", {
        underlying: leg.underlying,
        side: leg.side,
        option_type: leg.option_type,
      });
      showToast(
        `${leg.side} ${leg.lots} lot ${leg.underlying} ${leg.option_type === "FUT" ? "FUT" : `${leg.strike} ${leg.option_type}`} executed!`,
        "ok"
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
    }
  }, [buildSingleLeg, effectiveStrategyId, placeOrdersMutation, showToast]);

  const handleExecuteBasket = useCallback(async (): Promise<void> => {
    if (basket.length === 0) {
      showToast(ERROR_MESSAGES.emptyBasket, "err");
      return;
    }
    if (!effectiveStrategyId || placeOrdersMutation.isPending) return;
    try {
      await placeOrdersMutation.mutateAsync({
        strategyId: effectiveStrategyId,
        legs: basket,
      });
      trackEvent("basket_executed", "terminal", {
        legs_count: basket.length,
        underlying,
      });
      setBasket([]);
      showToast(SUCCESS_MESSAGES.basketExecuted, "ok");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
    }
  }, [basket, effectiveStrategyId, placeOrdersMutation, underlying, showToast]);

  const handleQuickChainAdd = useCallback(
    (quickSide: OrderSide, quickType: OptionType, quickStrike: number): void => {
      if (!chain) return;
      const newLeg: BasketLeg = {
        underlying,
        expiry: chain.selected_expiry,
        strike: quickStrike,
        option_type: quickType,
        side: quickSide,
        lots,
        order_type: "MARKET",
        limit_price: null,
        rest_until_filled: true,
        sl_price: null,
        target_price: null,
      };
      setBasket((prev) => [...prev, newLeg]);
      trackEvent("chain_quick_bs", "terminal", { side: quickSide, type: quickType });
      showToast(`Added ${quickSide} ${quickStrike} ${quickType} to Basket`, "ok");
    },
    [chain, underlying, lots, showToast]
  );

  const handlePollNse = useCallback(async (): Promise<void> => {
    if (pollNseMutation.isPending) return;
    try {
      const r = await pollNseMutation.mutateAsync();
      showToast(r.last_nse_status || SUCCESS_MESSAGES.nseSynced, "ok");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
    }
  }, [pollNseMutation, showToast]);

  const handleSquareOff = useCallback(
    async (symbol: string | null): Promise<void> => {
      if (!effectiveStrategyId || squareOffMutation.isPending) return;
      try {
        await squareOffMutation.mutateAsync({ strategyId: effectiveStrategyId, symbol });
        showToast(
          symbol
            ? `${SUCCESS_MESSAGES.positionSquaredOff} (${symbol})`
            : SUCCESS_MESSAGES.allPositionsSquaredOff,
          "ok"
        );
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
      }
    },
    [effectiveStrategyId, squareOffMutation, showToast]
  );

  const handleCancelOrder = useCallback(
    async (orderId: number): Promise<void> => {
      if (cancelOrderMutation.isPending) return;
      try {
        await cancelOrderMutation.mutateAsync(orderId);
        showToast(SUCCESS_MESSAGES.orderCancelled, "ok");
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
      }
    },
    [cancelOrderMutation, showToast]
  );

  const handleSpotDelta = useCallback(
    (delta: number): void => {
      if (!chain) return;
      setTargetSpot(Math.round(chain.spot + delta));
      trackEvent("payoff_simulated", "terminal", { delta });
    },
    [chain]
  );

  const handleRightTabChange = useCallback((tab: RightTabKey): void => {
    setRightTab(tab);
    trackEvent(`terminal_tab_${tab}`, "terminal");
  }, []);

  const handleJumpAtm = useCallback((): void => {
    if (!chain) return;
    setStrike(Math.round(chain.spot / chain.strike_step) * chain.strike_step);
  }, [chain]);

  return {
    underlying,
    tickers: tickersQuery.data?.tickers ?? [],
    chain,
    strategies,
    activeStrategy,
    positionsData: positionsQuery.data,
    payoff: payoffMutation.data,
    isLoading: chainQuery.isLoading || strategiesQuery.isLoading,
    isError: chainQuery.isError,
    errorMessage:
      chainQuery.error instanceof Error
        ? chainQuery.error.message
        : ERROR_MESSAGES.unexpectedError,
    refetchAll: async () => {
      await Promise.all([chainQuery.refetch(), strategiesQuery.refetch()]);
    },
    rightTab,
    handleRightTabChange,
    payoffMode,
    setPayoffMode,
    showGreeks,
    setShowGreeks,
    chainFilter,
    setChainFilter,
    side,
    setSide,
    optionType,
    setOptionType,
    strike,
    setStrike,
    lots,
    setLots,
    currentLtp,
    limitPrice,
    setLimitPrice,
    restUntilFilled,
    setRestUntilFilled,
    slPrice,
    setSlPrice,
    targetPrice,
    setTargetPrice,
    basket,
    clearBasket: () => setBasket([]),
    removeBasketLeg: (idx: number) =>
      setBasket((prev) => prev.filter((_, i) => i !== idx)),
    targetSpot: targetSpot ?? chain?.spot ?? 25000,
    setTargetSpot,
    daysForward,
    setDaysForward,
    ivShiftPct,
    setIvShiftPct,
    isExecuting: placeOrdersMutation.isPending,
    isPollingNse: pollNseMutation.isPending,
    isMutatingPosition: squareOffMutation.isPending || cancelOrderMutation.isPending,
    handleSelectIndex,
    setActiveStrategyId,
    setExpiry,
    handleApplyPreset,
    handleAddToBasket,
    handleExecuteSingle,
    handleExecuteBasket,
    handleQuickChainAdd,
    handlePollNse,
    handleSquareOff,
    handleCancelOrder,
    handleSpotDelta,
    handleJumpAtm,
  };
}

