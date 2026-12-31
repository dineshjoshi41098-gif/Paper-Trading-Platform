import React from "react";

import { Badge, Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";
import { formatINR, pnlColorClass } from "@/shared/utils/formatters";

import type { StrategySummary } from "../../domain/types";

export interface StrategyCardProps {
  strategy: StrategySummary;
  isBusy: boolean;
  onTrade: (id: number) => void;
  onOpenLog: (id: number) => void;
  onTryTestTrade: (id: number) => void;
  onRequestReset: (strategy: StrategySummary) => void;
}

export function StrategyCard({
  strategy,
  isBusy,
  onTrade,
  onOpenLog,
  onTryTestTrade,
  onRequestReset,
}: StrategyCardProps): React.ReactElement {
  return (
    <Card elevated className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-foreground leading-tight">{strategy.name}</h3>
          <div className="text-xs text-dim num-mono mt-0.5">{strategy.slug}</div>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge tone="indigo">{strategy.product_mode}</Badge>
          <Badge tone="green">PRACTICE</Badge>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 py-3 border-y border-border">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-dim mb-0.5">
            Today (Incl. Open)
          </div>
          <div className={cn("text-sm font-bold num-mono", pnlColorClass(strategy.day_pnl))}>
            {formatINR(strategy.day_pnl, true)}
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-dim mb-0.5">
            All-Time Net P&amp;L
          </div>
          <div className={cn("text-sm font-bold num-mono", pnlColorClass(strategy.net_pnl))}>
            {formatINR(strategy.net_pnl, true)}
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-dim mb-0.5">
            Return / Open Legs
          </div>
          <div className="text-sm font-semibold num-mono text-foreground">
            {strategy.return_pct >= 0 ? "+" : ""}
            {strategy.return_pct}% · {strategy.open_legs_count} legs
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={() => onTrade(strategy.id)}>
            Trade Terminal
          </Button>
          <Button onClick={() => onOpenLog(strategy.id)}>Trade Log</Button>
          <Button isLoading={isBusy} onClick={() => onTryTestTrade(strategy.id)}>
            Try Test Trade
          </Button>
        </div>
        <Button
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={() => onRequestReset(strategy)}
        >
          Reset
        </Button>
      </div>
    </Card>
  );
}

