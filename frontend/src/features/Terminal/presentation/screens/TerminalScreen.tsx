import React from "react";

import { Button, Card, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

import type { RightTabKey } from "../../domain/types";
import { BasketCard } from "../components/BasketCard";
import { BuildLegTab } from "../components/BuildLegTab";
import { KpiRibbon } from "../components/KpiRibbon";
import { OptionChainTab } from "../components/OptionChainTab";
import { PayoffSimulatorPanel } from "../components/PayoffSimulatorPanel";
import { TerminalOrdersTab } from "../components/TerminalOrdersTab";
import { TerminalPositionsTab } from "../components/TerminalPositionsTab";
import { TickerStrip } from "../components/TickerStrip";
import { useTerminalScreen } from "../hooks/useTerminalScreen";

export default function TerminalScreen(): React.ReactElement {
  const screen = useTerminalScreen();

  if (screen.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (screen.isError || !screen.chain) {
    return (
      <Card className="border-destructive/40 text-center py-6 space-y-3">
        <p className="text-sm text-destructive">{screen.errorMessage}</p>
        <Button onClick={() => void screen.refetchAll()}>Retry</Button>
      </Card>
    );
  }

  const rightTabs: Array<{ key: RightTabKey; label: string }> = [
    { key: "build", label: "+ Build" },
    { key: "chain", label: "Chain (ATM±20)" },
    {
      key: "positions",
      label: `Positions (${screen.activeStrategy?.open_legs_count ?? 0})`,
    },
    { key: "orders", label: "Orders" },
  ];

  return (
    <div className="space-y-4">
      <TickerStrip
        tickers={screen.tickers}
        selectedUnderlying={screen.underlying}
        strategies={screen.strategies}
        activeStrategyId={screen.activeStrategy?.id ?? null}
        isPollingNse={screen.isPollingNse}
        onSelectIndex={screen.handleSelectIndex}
        onSelectStrategy={screen.setActiveStrategyId}
        onPollNse={() => void screen.handlePollNse()}
      />

      {screen.activeStrategy ? <KpiRibbon strategy={screen.activeStrategy} /> : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7">
          <PayoffSimulatorPanel
            chain={screen.chain}
            payoff={screen.payoff}
            payoffMode={screen.payoffMode}
            targetSpot={screen.targetSpot}
            daysForward={screen.daysForward}
            ivShiftPct={screen.ivShiftPct}
            onPayoffModeChange={screen.setPayoffMode}
            onTargetSpotChange={screen.setTargetSpot}
            onSpotDeltaClick={screen.handleSpotDelta}
            onDaysForwardChange={screen.setDaysForward}
            onIvShiftChange={screen.setIvShiftPct}
          />
        </div>

        <div className="xl:col-span-5 space-y-4">
          <Card className="space-y-4">
            <div className="grid grid-cols-4 gap-1 bg-input p-1 rounded-sm border border-border">
              {rightTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => screen.handleRightTabChange(t.key)}
                  className={cn(
                    "py-1.5 px-2 rounded-sm text-xs font-semibold transition-colors",
                    screen.rightTab === t.key
                      ? "bg-primary text-primary-foreground"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {screen.rightTab === "build" ? (
              <BuildLegTab
                chain={screen.chain}
                side={screen.side}
                optionType={screen.optionType}
                strike={screen.strike}
                lots={screen.lots}
                currentLtp={screen.currentLtp}
                limitPrice={screen.limitPrice}
                restUntilFilled={screen.restUntilFilled}
                slPrice={screen.slPrice}
                targetPrice={screen.targetPrice}
                isExecuting={screen.isExecuting}
                onApplyPreset={screen.handleApplyPreset}
                onSelectExpiry={screen.setExpiry}
                onSideChange={screen.setSide}
                onOptionTypeChange={screen.setOptionType}
                onStrikeChange={screen.setStrike}
                onJumpAtm={screen.handleJumpAtm}
                onLotsChange={screen.setLots}
                onLimitPriceChange={screen.setLimitPrice}
                onRestToggle={screen.setRestUntilFilled}
                onSlPriceChange={screen.setSlPrice}
                onTargetPriceChange={screen.setTargetPrice}
                onAddToBasket={screen.handleAddToBasket}
                onExecuteSingle={() => void screen.handleExecuteSingle()}
              />
            ) : null}

            {screen.rightTab === "chain" ? (
              <OptionChainTab
                chain={screen.chain}
                chainFilter={screen.chainFilter}
                showGreeks={screen.showGreeks}
                onFilterChange={screen.setChainFilter}
                onShowGreeksChange={screen.setShowGreeks}
                onQuickAdd={screen.handleQuickChainAdd}
              />
            ) : null}

            {screen.rightTab === "positions" ? (
              <TerminalPositionsTab
                strategy={screen.activeStrategy}
                isBusy={screen.isMutatingPosition}
                onSquareOffSymbol={(sym) => void screen.handleSquareOff(sym)}
                onSquareOffAll={() => void screen.handleSquareOff(null)}
              />
            ) : null}

            {screen.rightTab === "orders" ? (
              <TerminalOrdersTab
                orders={screen.positionsData?.recent_orders ?? []}
                isBusy={screen.isMutatingPosition}
                onCancelOrder={(id) => void screen.handleCancelOrder(id)}
              />
            ) : null}
          </Card>

          <BasketCard
            basket={screen.basket}
            isExecuting={screen.isExecuting}
            onClear={screen.clearBasket}
            onRemoveLeg={screen.removeBasketLeg}
            onExecuteBasket={() => void screen.handleExecuteBasket()}
          />
        </div>
      </div>
    </div>
  );
}

