import React from "react";

import { ConfirmModal } from "@/components/shared/ConfirmModal";
import { Badge, Button, Card, Skeleton } from "@/components/ui";
import { CONFIRMATION_MESSAGES } from "@/shared/constants/messages";

import { CreateStrategyModal } from "../components/CreateStrategyModal";
import { StrategyCard } from "../components/StrategyCard";
import { useStrategiesScreen } from "../hooks/useStrategiesScreen";

export default function StrategiesScreen(): React.ReactElement {
  const screen = useStrategiesScreen();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-foreground leading-8">Your Strategies</h2>
          <p className="text-sm text-muted leading-normal">
            Each strategy is an isolated ₹10,00,000 practice book with real Indian F&amp;O charges
            &amp; margin checks.
          </p>
        </div>
        <Button variant="primary" onClick={() => screen.setIsCreateOpen(true)}>
          + New Strategy
        </Button>
      </div>

      <Card>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <Badge tone="indigo">1</Badge>{" "}
            <strong className="text-sm text-foreground">Open a strategy</strong>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              Pick a strategy book below — ready to trade immediately.
            </p>
          </div>
          <div>
            <Badge tone="indigo">2</Badge>{" "}
            <strong className="text-sm text-foreground">Simulate &amp; execute</strong>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              Inspect Expiry, T+0, and T+1 payoff curves with NSE Greeks before executing.
            </p>
          </div>
          <div>
            <Badge tone="indigo">3</Badge>{" "}
            <strong className="text-sm text-foreground">Track net P&amp;L</strong>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              Every fill deducts real Brokerage, STT, GST &amp; exchange charges.
            </p>
          </div>
        </div>
      </Card>

      {screen.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : screen.isError ? (
        <Card className="border-destructive/40 text-center py-6 space-y-3">
          <p className="text-sm text-destructive">{screen.errorMessage}</p>
          <Button onClick={() => void screen.refetch()}>Retry</Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {screen.strategies.map((s) => (
            <StrategyCard
              key={s.id}
              strategy={s}
              isBusy={screen.isTesting}
              onTrade={screen.handleOpenTrade}
              onOpenLog={screen.handleOpenLog}
              onTryTestTrade={screen.handleTryTestTrade}
              onRequestReset={screen.setResetTarget}
            />
          ))}
        </div>
      )}

      <CreateStrategyModal
        open={screen.isCreateOpen}
        isPending={screen.isCreating}
        onClose={() => screen.setIsCreateOpen(false)}
        onCreate={screen.handleCreate}
      />

      <ConfirmModal
        open={screen.resetTarget !== null}
        title={CONFIRMATION_MESSAGES.resetStrategyTitle}
        body={CONFIRMATION_MESSAGES.resetStrategyBody}
        confirmLabel="Reset to ₹10L"
        isDestructive
        isPending={screen.isResetting}
        onConfirm={() => void screen.handleConfirmReset()}
        onCancel={() => screen.setResetTarget(null)}
      />
    </div>
  );
}

