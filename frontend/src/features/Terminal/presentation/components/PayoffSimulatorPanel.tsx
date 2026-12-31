import React from "react";

import { Badge, Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";
import { formatCompactINR, formatINR, pnlColorClass } from "@/shared/utils/formatters";

import type { ChainSnapshot, PayoffAnalysis, PayoffMode } from "../../domain/types";
import { PayoffChart } from "./PayoffChart";

export interface PayoffSimulatorPanelProps {
  chain: ChainSnapshot;
  payoff: PayoffAnalysis | undefined;
  payoffMode: PayoffMode;
  targetSpot: number;
  daysForward: number;
  ivShiftPct: number;
  onPayoffModeChange: (mode: PayoffMode) => void;
  onTargetSpotChange: (spot: number) => void;
  onSpotDeltaClick: (delta: number) => void;
  onDaysForwardChange: (days: number) => void;
  onIvShiftChange: (iv: number) => void;
}

const SPOT_DELTAS = [-300, -100, 0, 100, 300] as const;

export function PayoffSimulatorPanel({
  chain,
  payoff,
  payoffMode,
  targetSpot,
  daysForward,
  ivShiftPct,
  onPayoffModeChange,
  onTargetSpotChange,
  onSpotDeltaClick,
  onDaysForwardChange,
  onIvShiftChange,
}: PayoffSimulatorPanelProps): React.ReactElement {
  const step = chain.strike_step;
  const scen = payoff?.scenario;

  return (
    <Card elevated className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-bold text-foreground">
            Live Payoff — {chain.underlying}
          </h3>
          {payoff && payoff.points.length > 0 ? (
            <>
              <Badge tone="cyan">
                PoP <strong className="num-mono">{payoff.pop_pct}%</strong>
              </Badge>
              <Badge tone="indigo">
                R:R{" "}
                <strong className="num-mono">
                  {payoff.risk_reward ? `1:${payoff.risk_reward}` : "—"}
                </strong>
              </Badge>
            </>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={payoffMode === "live" ? "primary" : "default"}
            onClick={() => onPayoffModeChange("live")}
          >
            Open + Basket
          </Button>
          <Button
            size="sm"
            variant={payoffMode === "custom" ? "primary" : "default"}
            onClick={() => onPayoffModeChange("custom")}
          >
            Basket Only
          </Button>
        </div>
      </div>

      <PayoffChart data={payoff} />

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-input border border-border rounded-sm p-3">
        <div>
          <div className="text-[11px] text-dim uppercase">Max Profit</div>
          <div className="num-mono text-sm font-bold text-profit">
            {payoff?.is_unlimited_profit
              ? "Unlimited"
              : formatCompactINR(payoff?.max_profit ?? 0)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-dim uppercase">Max Loss</div>
          <div className="num-mono text-sm font-bold text-destructive">
            {payoff?.is_unlimited_loss
              ? "Unlimited"
              : formatCompactINR(payoff?.max_loss ?? 0)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-dim uppercase">Margin Req.</div>
          <div className="num-mono text-sm font-bold text-foreground">
            {formatCompactINR(payoff?.margin_required ?? 0, false)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-dim uppercase">Breakeven(s)</div>
          <div className="num-mono text-sm font-bold text-foreground">
            {payoff?.breakevens?.length
              ? payoff.breakevens.map((b) => Math.round(b)).join(", ")
              : "—"}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-dim uppercase">Net Debit / Credit</div>
          <div
            className={cn("num-mono text-sm font-bold", pnlColorClass(payoff?.net_premium ?? 0))}
          >
            {formatCompactINR(payoff?.net_premium ?? 0)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-dim uppercase">P&amp;L @ Spot</div>
          <div
            className={cn("num-mono text-sm font-bold", pnlColorClass(payoff?.pnl_at_spot ?? 0))}
          >
            {formatCompactINR(payoff?.pnl_at_spot ?? 0)}
          </div>
        </div>
      </div>

      <div className="bg-input border border-border rounded-sm p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-xs text-foreground">
            Target Spot, T+1 &amp; Greeks Simulator
          </strong>
          <div className="flex flex-wrap items-center gap-1.5">
            {SPOT_DELTAS.map((delta) => (
              <Button key={delta} size="sm" onClick={() => onSpotDeltaClick(delta)}>
                {delta === 0 ? "Spot" : delta > 0 ? `+${delta}` : String(delta)}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-muted">Target Spot</span>
              <span className="num-mono text-foreground">{Math.round(targetSpot)}</span>
            </div>
            <input
              type="range"
              aria-label="Target Spot"
              min={Math.round(chain.spot * 0.92)}
              max={Math.round(chain.spot * 1.08)}
              step={Math.max(10, Math.round(step / 2))}
              value={Math.round(targetSpot)}
              onChange={(e) => onTargetSpotChange(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-muted">Target Day</span>
              <span className="num-mono text-amber">T+{daysForward}</span>
            </div>
            <input
              type="range"
              aria-label="Target Day"
              min={0}
              max={Math.max(1, Math.ceil(chain.dte_days))}
              step={1}
              value={daysForward}
              onChange={(e) => onDaysForwardChange(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-muted">IV Shift</span>
              <span className="num-mono text-foreground">
                {ivShiftPct >= 0 ? "+" : ""}
                {ivShiftPct}%
              </span>
            </div>
            <input
              type="range"
              aria-label="IV Shift"
              min={PLATFORM_RATES.minIvShift}
              max={PLATFORM_RATES.maxIvShift}
              step={1}
              value={ivShiftPct}
              onChange={(e) => onIvShiftChange(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border text-xs">
          <div>
            <div className="text-[11px] text-dim uppercase">
              T+0 P&amp;L @ {Math.round(scen?.spot ?? chain.spot)}
            </div>
            <div className={cn("num-mono font-bold", pnlColorClass(scen?.t0_pnl ?? 0))}>
              {formatINR(scen?.t0_pnl ?? 0, true)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-dim uppercase">
              T+{daysForward} P&amp;L @ {Math.round(scen?.spot ?? chain.spot)}
            </div>
            <div className={cn("num-mono font-bold", pnlColorClass(scen?.t1_pnl ?? 0))}>
              {formatINR(scen?.t1_pnl ?? 0, true)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-dim uppercase">Expiry P&amp;L</div>
            <div className={cn("num-mono font-bold", pnlColorClass(scen?.expiry_pnl ?? 0))}>
              {formatINR(scen?.expiry_pnl ?? 0, true)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-dim uppercase">Greeks (Δ / Θ / V)</div>
            <div className="num-mono text-foreground">
              {scen?.net_delta_t0 ?? 0} / {scen?.net_theta_t0 ?? 0} / {scen?.net_vega_t0 ?? 0}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

