import React from "react";
import { ArrowsClockwise } from "@phosphor-icons/react";

import { Button, Select } from "@/components/ui";
import type { StrategySummary } from "@/features/Strategies";
import { cn } from "@/lib/utils";
import { BRAND } from "@/shared/constants/brand";
import { pnlColorClass } from "@/shared/utils/formatters";

import type { TickerItem, UnderlyingSymbol } from "../../domain/types";

export interface TickerStripProps {
  tickers: TickerItem[];
  selectedUnderlying: UnderlyingSymbol;
  strategies: StrategySummary[];
  activeStrategyId: number | null;
  isPollingNse: boolean;
  onSelectIndex: (sym: UnderlyingSymbol) => void;
  onSelectStrategy: (id: number) => void;
  onPollNse: () => void;
}

export function TickerStrip({
  tickers,
  selectedUnderlying,
  strategies,
  activeStrategyId,
  isPollingNse,
  onSelectIndex,
  onSelectStrategy,
  onPollNse,
}: TickerStripProps): React.ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {tickers.map((t) => (
        <button
          key={t.symbol}
          type="button"
          onClick={() => onSelectIndex(t.symbol)}
          className={cn(
            "px-3 py-1.5 rounded-sm border text-xs flex items-center gap-2 transition-colors",
            t.symbol === selectedUnderlying
              ? "bg-indigo-soft border-primary/50 text-foreground"
              : "bg-surface border-border text-muted hover:text-foreground hover:bg-card"
          )}
        >
          <strong className="text-foreground">{t.symbol}</strong>
          <span className="num-mono">
            {t.spot.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </span>
          <span className={cn("num-mono", pnlColorClass(t.change_pct))}>
            {t.change_pct >= 0 ? "+" : ""}
            {t.change_pct}%
          </span>
        </button>
      ))}

      <div className="ml-auto flex items-center gap-2">
        <Select
          aria-label="Active strategy"
          value={String(activeStrategyId ?? "")}
          options={strategies.map((s) => ({
            value: String(s.id),
            label: `${s.name} (${s.product_mode})`,
          }))}
          onChange={(e) => onSelectStrategy(Number(e.target.value))}
        />
        <Button isLoading={isPollingNse} onClick={onPollNse}>
          <ArrowsClockwise size={14} color={BRAND.foreground} />
          <span>Sync NSE</span>
        </Button>
      </div>
    </div>
  );
}

