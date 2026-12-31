import React from "react";

import { Badge, Button } from "@/components/ui";
import type { OrderRecordItem } from "@/features/Positions";
import { cn } from "@/lib/utils";
import { INFO_MESSAGES } from "@/shared/constants/messages";

export interface TerminalOrdersTabProps {
  orders: OrderRecordItem[];
  isBusy: boolean;
  onCancelOrder: (orderId: number) => void;
}

export function TerminalOrdersTab({
  orders,
  isBusy,
  onCancelOrder,
}: TerminalOrdersTabProps): React.ReactElement {
  if (orders.length === 0) {
    return <p className="text-sm text-muted py-6 text-center">{INFO_MESSAGES.noOrdersPlaced}</p>;
  }

  return (
    <div className="max-h-96 overflow-auto">
      <table className="w-full text-xs text-left border-collapse">
        <thead>
          <tr className="border-b border-border text-[11px] text-dim uppercase">
            <th className="py-2 pr-2">Contract</th>
            <th className="py-2 pr-2">Side</th>
            <th className="py-2 pr-2">Qty</th>
            <th className="py-2 pr-2">Price</th>
            <th className="py-2 pr-2">Status</th>
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {orders.slice(0, 25).map((o) => (
            <tr key={o.id} className="border-b border-border/50">
              <td className="py-2 pr-2 num-mono text-foreground">{o.symbol}</td>
              <td
                className={cn(
                  "py-2 pr-2 num-mono font-semibold",
                  o.side === "BUY" ? "text-profit" : "text-destructive"
                )}
              >
                {o.side}
              </td>
              <td className="py-2 pr-2 num-mono text-foreground">{o.qty}</td>
              <td className="py-2 pr-2 num-mono text-foreground">
                ₹{Number(o.fill_price ?? o.limit_price ?? 0).toFixed(2)}
              </td>
              <td className="py-2 pr-2">
                <Badge
                  tone={
                    o.status === "FILLED" ? "green" : o.status === "WORKING" ? "amber" : "red"
                  }
                >
                  {o.status}
                </Badge>
              </td>
              <td className="py-2 text-right">
                {o.status === "WORKING" ? (
                  <Button
                    size="sm"
                    disabled={isBusy}
                    onClick={() => onCancelOrder(o.id)}
                  >
                    Cancel
                  </Button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

