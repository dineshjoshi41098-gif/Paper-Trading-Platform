import React from "react";

import { Card } from "@/components/ui";
import type { StrategySummary } from "@/features/Strategies";
import { cn } from "@/lib/utils";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";
import { formatCompactINR, pnlColorClass } from "@/shared/utils/formatters";

export interface KpiRibbonProps {
  strategy: StrategySummary;
}

export function KpiRibbon({ strategy }: KpiRibbonProps): React.ReactElement {
  const marginPct = Math.min(100, Math.max(0, strategy.margin_pct));
  const barClass =
    marginPct > PLATFORM_RATES.marginDangerPct
      ? "bg-destructive"
      : marginPct > PLATFORM_RATES.marginWarningPct
        ? "bg-amber"
        : "bg-profit";

  return (
    <Card className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
      <div>
        <div className="text-[11px] uppercase tracking-wide text-dim">Net P&amp;L</div>
        <div className={cn("text-base font-bold num-mono", pnlColorClass(strategy.net_pnl))}>
          {formatCompactINR(strategy.net_pnl)}
        </div>
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wide text-dim">Day P&amp;L</div>
        <div className={cn("text-base font-bold num-mono", pnlColorClass(strategy.day_pnl))}>
          {formatCompactINR(strategy.day_pnl)}
        </div>
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wide text-dim">Open / Working</div>
        <div className="text-base font-bold num-mono text-foreground">
          {strategy.open_legs_count} / {strategy.working_orders_count}
        </div>
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wide text-dim">
          Margin Used ({strategy.margin_pct}%)
        </div>
        <div className="text-base font-bold num-mono text-foreground">
          {formatCompactINR(strategy.margin_used, false)}
        </div>
        <div className="w-full h-1.5 rounded-full bg-input overflow-hidden mt-1">
          <div className={cn("h-full", barClass)} style={{ width: `${marginPct}%` }} />
        </div>
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wide text-dim">Free Margin</div>
        <div className={cn("text-base font-bold num-mono", pnlColorClass(strategy.free_margin))}>
          {formatCompactINR(strategy.free_margin, false)}
        </div>
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wide text-dim">Virtual Equity</div>
        <div className="text-base font-bold num-mono text-foreground">
          {formatCompactINR(strategy.balance, false)}
        </div>
      </div>
    </Card>
  );
}

