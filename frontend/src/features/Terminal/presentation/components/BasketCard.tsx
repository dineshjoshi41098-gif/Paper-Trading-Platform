import React from "react";
import { X } from "@phosphor-icons/react";

import { Badge, Button, Card } from "@/components/ui";
import { BRAND } from "@/shared/constants/brand";
import { INFO_MESSAGES } from "@/shared/constants/messages";

import type { BasketLeg } from "../../domain/types";

export interface BasketCardProps {
  basket: BasketLeg[];
  isExecuting: boolean;
  onClear: () => void;
  onRemoveLeg: (index: number) => void;
  onExecuteBasket: () => void;
}

export function BasketCard({
  basket,
  isExecuting,
  onClear,
  onRemoveLeg,
  onExecuteBasket,
}: BasketCardProps): React.ReactElement {
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">
          Basket ({basket.length} leg{basket.length === 1 ? "" : "s"})
        </h3>
        {basket.length > 0 ? (
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
        ) : null}
      </div>

      {basket.length === 0 ? (
        <p className="text-xs text-muted leading-relaxed">{INFO_MESSAGES.emptyBasketHint}</p>
      ) : (
        <div className="space-y-2">
          {basket.map((leg, idx) => (
            <div
              key={`${leg.underlying}-${leg.strike}-${leg.option_type}-${leg.side}-${idx}`}
              className="flex items-center justify-between gap-2 p-2 rounded-sm bg-input border border-border"
            >
              <div className="flex items-center gap-2">
                <Badge tone={leg.side === "BUY" ? "green" : "red"}>{leg.side[0]}</Badge>
                <div>
                  <div className="num-mono text-xs font-semibold text-foreground">
                    {leg.underlying}{" "}
                    {leg.option_type === "FUT"
                      ? "FUT"
                      : `${Math.round(leg.strike)} ${leg.option_type}`}
                  </div>
                  <div className="num-mono text-[11px] text-dim">
                    {leg.lots} lot(s) · {leg.order_type}
                    {leg.limit_price ? ` @ ₹${leg.limit_price}` : ""}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Remove leg"
                onClick={() => onRemoveLeg(idx)}
                className="p-1 text-muted hover:text-foreground"
              >
                <X size={14} color={BRAND.muted} />
              </button>
            </div>
          ))}

          <Button
            variant="buy"
            size="lg"
            isLoading={isExecuting}
            onClick={onExecuteBasket}
            className="w-full"
          >
            Execute Basket ({basket.length} legs)
          </Button>
        </div>
      )}
    </Card>
  );
}

