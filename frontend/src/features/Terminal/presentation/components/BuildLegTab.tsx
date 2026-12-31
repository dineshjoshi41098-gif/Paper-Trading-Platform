import React from "react";

import { Button, Input } from "@/components/ui";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";

import type { ChainSnapshot, OptionType, OrderSide, PresetKey } from "../../domain/types";

export interface BuildLegTabProps {
  chain: ChainSnapshot;
  side: OrderSide;
  optionType: OptionType;
  strike: number;
  lots: number;
  currentLtp: number;
  limitPrice: string;
  restUntilFilled: boolean;
  slPrice: string;
  targetPrice: string;
  isExecuting: boolean;
  onApplyPreset: (preset: PresetKey) => void;
  onSelectExpiry: (exp: string) => void;
  onSideChange: (side: OrderSide) => void;
  onOptionTypeChange: (opt: OptionType) => void;
  onStrikeChange: (strike: number) => void;
  onJumpAtm: () => void;
  onLotsChange: (lots: number) => void;
  onLimitPriceChange: (val: string) => void;
  onRestToggle: (checked: boolean) => void;
  onSlPriceChange: (val: string) => void;
  onTargetPriceChange: (val: string) => void;
  onAddToBasket: () => void;
  onExecuteSingle: () => void;
}

const PRESETS: Array<{ key: PresetKey; label: string }> = [
  { key: "straddle", label: "Short Straddle" },
  { key: "strangle", label: "Short Strangle" },
  { key: "iron_condor", label: "Iron Condor" },
  { key: "bull_call", label: "Bull Call Spread" },
  { key: "bear_put", label: "Bear Put Spread" },
];

export function BuildLegTab({
  chain,
  side,
  optionType,
  strike,
  lots,
  currentLtp,
  limitPrice,
  restUntilFilled,
  slPrice,
  targetPrice,
  isExecuting,
  onApplyPreset,
  onSelectExpiry,
  onSideChange,
  onOptionTypeChange,
  onStrikeChange,
  onJumpAtm,
  onLotsChange,
  onLimitPriceChange,
  onRestToggle,
  onSlPriceChange,
  onTargetPriceChange,
  onAddToBasket,
  onExecuteSingle,
}: BuildLegTabProps): React.ReactElement {
  const step = chain.strike_step;
  const lotSize = chain.lot_size;

  return (
    <div className="space-y-3">
      <div>
        <div className="text-[11px] uppercase tracking-wide text-dim mb-1.5">
          1-Click Strategy Presets
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <Button key={p.key} size="sm" onClick={() => onApplyPreset(p.key)}>
              {p.label}
            </Button>
          ))}
        </div>
      </div>

      <div>
        <div className="text-[11px] uppercase tracking-wide text-dim mb-1.5">
          Expiry ({chain.dte_days.toFixed(1)} DTE)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {chain.expiries.map((exp) => (
            <Button
              key={exp}
              size="sm"
              variant={exp === chain.selected_expiry ? "primary" : "default"}
              onClick={() => onSelectExpiry(exp)}
            >
              {exp.slice(5)}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant={side === "BUY" ? "buy" : "default"}
          onClick={() => onSideChange("BUY")}
        >
          Buy
        </Button>
        <Button
          variant={side === "SELL" ? "sell" : "default"}
          onClick={() => onSideChange("SELL")}
        >
          Sell
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button
          size="sm"
          variant={optionType === "CE" ? "primary" : "default"}
          onClick={() => onOptionTypeChange("CE")}
        >
          Call (CE)
        </Button>
        <Button
          size="sm"
          variant={optionType === "PE" ? "primary" : "default"}
          onClick={() => onOptionTypeChange("PE")}
        >
          Put (PE)
        </Button>
        <Button
          size="sm"
          variant={optionType === "FUT" ? "primary" : "default"}
          onClick={() => onOptionTypeChange("FUT")}
        >
          Future
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="flex items-center justify-between text-[11px] text-dim mb-1">
            <span>STRIKE</span>
            <button
              type="button"
              onClick={onJumpAtm}
              className="text-cyan hover:underline font-medium"
            >
              Jump ATM
            </button>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              disabled={optionType === "FUT"}
              onClick={() => onStrikeChange(strike - step)}
            >
              -
            </Button>
            <Input
              aria-label="Strike"
              type="number"
              step={step}
              disabled={optionType === "FUT"}
              value={strike}
              onChange={(e) => onStrikeChange(Number(e.target.value))}
              className="text-center num-mono px-2 py-1"
            />
            <Button
              size="sm"
              disabled={optionType === "FUT"}
              onClick={() => onStrikeChange(strike + step)}
            >
              +
            </Button>
          </div>
          <div className="text-xs text-muted num-mono mt-1">LTP ₹{currentLtp.toFixed(2)}</div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-dim mb-1">
            <span>LOTS</span>
            <span className="num-mono">{lots * lotSize} qty</span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              onClick={() => onLotsChange(Math.max(PLATFORM_RATES.minOrderLots, lots - 1))}
            >
              -
            </Button>
            <Input
              aria-label="Lots"
              type="number"
              min={PLATFORM_RATES.minOrderLots}
              max={PLATFORM_RATES.maxOrderLots}
              value={lots}
              onChange={(e) =>
                onLotsChange(
                  Math.max(
                    PLATFORM_RATES.minOrderLots,
                    Math.min(PLATFORM_RATES.maxOrderLots, Number(e.target.value) || 1)
                  )
                )
              }
              className="text-center num-mono px-2 py-1"
            />
            <Button
              size="sm"
              onClick={() => onLotsChange(Math.min(PLATFORM_RATES.maxOrderLots, lots + 1))}
            >
              +
            </Button>
          </div>
          <div className="text-xs text-muted num-mono mt-1">1 lot = {lotSize}</div>
        </div>
      </div>

      <div>
        <Input
          id="inp-limit"
          label="Limit Price (Blank = Market)"
          type="number"
          step="0.05"
          placeholder={`Market (₹${currentLtp.toFixed(2)})`}
          value={limitPrice}
          onChange={(e) => onLimitPriceChange(e.target.value)}
        />
        <label className="flex items-center gap-2 mt-1.5 text-xs text-muted cursor-pointer">
          <input
            type="checkbox"
            checked={restUntilFilled}
            onChange={(e) => onRestToggle(e.target.checked)}
          />
          <span>Rest until my price is reached (working limit order)</span>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input
          id="inp-sl"
          label="Stop-Loss (Optional)"
          type="number"
          step="0.05"
          placeholder="SL price"
          value={slPrice}
          onChange={(e) => onSlPriceChange(e.target.value)}
        />
        <Input
          id="inp-target"
          label="Target (Optional)"
          type="number"
          step="0.05"
          placeholder="Target price"
          value={targetPrice}
          onChange={(e) => onTargetPriceChange(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button variant="primary" onClick={onAddToBasket}>
          + Add to Basket
        </Button>
        <Button isLoading={isExecuting} onClick={onExecuteSingle}>
          {side} Now ({lots}L)
        </Button>
      </div>
    </div>
  );
}

