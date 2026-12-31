import React from "react";

import { Badge, Input } from "@/components/ui";
import { cn } from "@/lib/utils";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";

import type { ChainSnapshot, OptionType, OrderSide } from "../../domain/types";

export interface OptionChainTabProps {
  chain: ChainSnapshot;
  chainFilter: string;
  showGreeks: boolean;
  onFilterChange: (val: string) => void;
  onShowGreeksChange: (checked: boolean) => void;
  onQuickAdd: (side: OrderSide, optionType: OptionType, strike: number) => void;
}

export function OptionChainTab({
  chain,
  chainFilter,
  showGreeks,
  onFilterChange,
  onShowGreeksChange,
  onQuickAdd,
}: OptionChainTabProps): React.ReactElement {
  const atm = Math.round(chain.spot / chain.strike_step) * chain.strike_step;
  const maxOi = Math.max(
    1,
    ...chain.rows.map((r) => Math.max(r.call_oi, r.put_oi))
  );
  const filtered = chain.rows.filter((r) =>
    chainFilter.trim() ? String(Math.round(r.strike)).includes(chainFilter.trim()) : true
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="indigo">
            PCR <strong className="num-mono">{chain.pcr}</strong>
          </Badge>
          <Badge>
            Max Pain <strong className="num-mono">{Math.round(chain.max_pain)}</strong>
          </Badge>
          <Badge tone={chain.source === "NSE_LIVE" ? "green" : "amber"}>
            {chain.source === "NSE_LIVE" ? "NSE Live" : "Practice Feed"} · {chain.age_seconds}s
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <Input
            aria-label="Filter strike"
            type="text"
            placeholder="Strike..."
            value={chainFilter}
            onChange={(e) => onFilterChange(e.target.value)}
            className="w-24 py-1 px-2 text-xs"
          />
          <label className="flex items-center gap-1 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={showGreeks}
              onChange={(e) => onShowGreeksChange(e.target.checked)}
            />
            <span>Greeks</span>
          </label>
        </div>
      </div>

      <div className="max-h-96 overflow-auto border border-border rounded-sm">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="sticky top-0 bg-surface border-b border-border text-[11px] text-dim uppercase z-10">
            <tr>
              {showGreeks ? <th className="py-2 px-2">IV / Δ</th> : null}
              <th className="py-2 px-2">Call OI</th>
              <th className="py-2 px-2">Call LTP</th>
              <th className="py-2 px-2 text-center">Strike</th>
              <th className="py-2 px-2">Put LTP</th>
              <th className="py-2 px-2">Put OI</th>
              {showGreeks ? <th className="py-2 px-2">IV / Δ</th> : null}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const isAtm = Math.abs(r.strike - atm) < 0.01;
              const callItm = r.strike < chain.spot && !isAtm;
              const putItm = r.strike > chain.spot && !isAtm;
              const ceBarW = Math.round((r.call_oi / maxOi) * 100);
              const peBarW = Math.round((r.put_oi / maxOi) * 100);

              return (
                <tr
                  key={r.strike}
                  className={cn(
                    "border-b border-border/50",
                    isAtm && "bg-atm-tint"
                  )}
                >
                  {showGreeks ? (
                    <td className={cn("py-1.5 px-2 num-mono text-muted", callItm && "bg-itm-tint")}>
                      {r.call_iv.toFixed(1)}% / {r.call_delta.toFixed(2)}
                    </td>
                  ) : null}

                  <td
                    className={cn(
                      "py-1.5 px-2 num-mono relative text-foreground",
                      callItm && "bg-itm-tint"
                    )}
                  >
                    <div
                      className="absolute inset-y-0 right-0 bg-destructive/20 pointer-events-none"
                      style={{ width: `${ceBarW}%` }}
                    />
                    <span className="relative z-10">
                      {(r.call_oi / PLATFORM_RATES.oiLakhsDivisor).toFixed(1)}L
                    </span>
                  </td>

                  <td className={cn("py-1.5 px-2", callItm && "bg-itm-tint")}>
                    <div className="flex items-center gap-1">
                      <span className="num-mono min-w-[44px] text-foreground">
                        {r.call_ltp.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickAdd("BUY", "CE", r.strike)}
                        className="px-1.5 py-0.5 rounded bg-profit-soft text-profit font-bold text-[10px] hover:bg-profit hover:text-profit-foreground"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAdd("SELL", "CE", r.strike)}
                        className="px-1.5 py-0.5 rounded bg-destructive-soft text-destructive font-bold text-[10px] hover:bg-destructive hover:text-destructive-foreground"
                      >
                        S
                      </button>
                    </div>
                  </td>

                  <td className="py-1.5 px-2 num-mono text-center font-bold text-foreground">
                    {Math.round(r.strike)}
                  </td>

                  <td className={cn("py-1.5 px-2", putItm && "bg-itm-tint")}>
                    <div className="flex items-center gap-1">
                      <span className="num-mono min-w-[44px] text-foreground">
                        {r.put_ltp.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickAdd("BUY", "PE", r.strike)}
                        className="px-1.5 py-0.5 rounded bg-profit-soft text-profit font-bold text-[10px] hover:bg-profit hover:text-profit-foreground"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAdd("SELL", "PE", r.strike)}
                        className="px-1.5 py-0.5 rounded bg-destructive-soft text-destructive font-bold text-[10px] hover:bg-destructive hover:text-destructive-foreground"
                      >
                        S
                      </button>
                    </div>
                  </td>

                  <td
                    className={cn(
                      "py-1.5 px-2 num-mono relative text-foreground",
                      putItm && "bg-itm-tint"
                    )}
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-profit/20 pointer-events-none"
                      style={{ width: `${peBarW}%` }}
                    />
                    <span className="relative z-10">
                      {(r.put_oi / PLATFORM_RATES.oiLakhsDivisor).toFixed(1)}L
                    </span>
                  </td>

                  {showGreeks ? (
                    <td className={cn("py-1.5 px-2 num-mono text-muted", putItm && "bg-itm-tint")}>
                      {r.put_iv.toFixed(1)}% / {r.put_delta.toFixed(2)}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

