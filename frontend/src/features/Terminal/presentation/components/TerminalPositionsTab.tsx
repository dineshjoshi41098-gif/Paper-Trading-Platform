import React from "react";

import { Button } from "@/components/ui";
import type { StrategySummary } from "@/features/Strategies";
import { cn } from "@/lib/utils";
import { INFO_MESSAGES } from "@/shared/constants/messages";
import { formatINR, pnlColorClass } from "@/shared/utils/formatters";

export interface TerminalPositionsTabProps {
  strategy: StrategySummary | undefined;
  isBusy: boolean;
  onSquareOffSymbol: (symbol: string) => void;
  onSquareOffAll: () => void;
}

export function TerminalPositionsTab({
  strategy,
  isBusy,
  onSquareOffSymbol,
  onSquareOffAll,
}: TerminalPositionsTabProps): React.ReactElement {
  const positions = strategy?.positions ?? [];
  if (positions.length === 0) {
    return <p className="text-sm text-muted py-6 text-center">{INFO_MESSAGES.noOpenPositions}</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">{positions.length} open leg(s)</span>
        <Button variant="sell" size="sm" isLoading={isBusy} onClick={onSquareOffAll}>
          Square Off All
        </Button>
      </div>

      <div className="max-h-96 overflow-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-border text-[11px] text-dim uppercase">
              <th className="py-2 pr-2">Contract</th>
              <th className="py-2 pr-2">Qty</th>
              <th className="py-2 pr-2">Avg</th>
              <th className="py-2 pr-2">LTP</th>
              <th className="py-2 pr-2">P&amp;L</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {positions.map((p) => (
              <tr key={p.id} className="border-b border-border/50">
                <td className="py-2 pr-2 num-mono text-foreground">{p.symbol}</td>
                <td
                  className={cn(
                    "py-2 pr-2 num-mono font-semibold",
                    p.net_qty > 0 ? "text-profit" : "text-destructive"
                  )}
                >
                  {p.net_qty}
                </td>
                <td className="py-2 pr-2 num-mono text-foreground">₹{p.avg_price.toFixed(2)}</td>
                <td className="py-2 pr-2 num-mono text-foreground">₹{p.ltp.toFixed(2)}</td>
                <td className={cn("py-2 pr-2 num-mono font-semibold", pnlColorClass(p.open_pnl))}>
                  {formatINR(p.open_pnl, true)}
                </td>
                <td className="py-2 text-right">
                  <Button
                    size="sm"
                    disabled={isBusy}
                    onClick={() => onSquareOffSymbol(p.symbol)}
                  >
                    Exit
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

