import React from "react";

import { ConfirmModal } from "@/components/shared/ConfirmModal";
import { Badge, Button, Card, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";
import { CONFIRMATION_MESSAGES, INFO_MESSAGES } from "@/shared/constants/messages";
import { formatINR, pnlColorClass } from "@/shared/utils/formatters";

import { usePositionsScreen } from "../hooks/usePositionsScreen";

export default function PositionsScreen(): React.ReactElement {
  const screen = usePositionsScreen();

  if (screen.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (screen.isError || !screen.data) {
    return (
      <Card className="border-destructive/40 text-center py-6 space-y-3">
        <p className="text-sm text-destructive">{screen.errorMessage}</p>
        <Button onClick={() => void screen.refetch()}>Retry</Button>
      </Card>
    );
  }

  const { summary, books, pending_orders: pendingOrders } = screen.data;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-foreground leading-8">Open Positions</h2>
        <p className="text-sm text-muted leading-normal">
          Live mark-to-market across all your strategy books.
        </p>
      </div>

      <Card className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-dim uppercase tracking-wide">Open P&amp;L (Live)</div>
          <div className={cn("text-lg font-bold num-mono", pnlColorClass(summary.open_pnl))}>
            {formatINR(summary.open_pnl, true)}
          </div>
        </div>
        <div>
          <div className="text-xs text-dim uppercase tracking-wide">Booked Today</div>
          <div className={cn("text-lg font-bold num-mono", pnlColorClass(summary.booked_today))}>
            {formatINR(summary.booked_today, true)}
          </div>
        </div>
        <div>
          <div className="text-xs text-dim uppercase tracking-wide">Open Legs</div>
          <div className="text-lg font-bold num-mono text-foreground">{summary.open_legs}</div>
        </div>
        <div>
          <div className="text-xs text-dim uppercase tracking-wide">Pending Orders</div>
          <div className="text-lg font-bold num-mono text-foreground">
            {summary.pending_orders}
          </div>
        </div>
      </Card>

      {books.map((book) => (
        <Card key={book.id} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-foreground">{book.name}</span>
              <Badge tone="indigo">{book.product_mode}</Badge>
              <span className={cn("text-sm font-bold num-mono", pnlColorClass(book.open_pnl))}>
                {formatINR(book.open_pnl, true)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {book.positions.length > 0 ? (
                <Button
                  variant="sell"
                  size="sm"
                  disabled={screen.isMutating}
                  onClick={() => screen.setConfirmBookId(book.id)}
                >
                  Square Off Book
                </Button>
              ) : null}
              <Button size="sm" onClick={() => screen.handleGoToTerminal(book.id)}>
                Trade / Manage ↗
              </Button>
            </div>
          </div>

          {book.positions.length === 0 ? (
            <p className="text-sm text-muted">{INFO_MESSAGES.noOpenPositions}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-xs text-dim uppercase">
                    <th className="py-2 pr-3">Instrument</th>
                    <th className="py-2 pr-3">Expiry</th>
                    <th className="py-2 pr-3">Qty</th>
                    <th className="py-2 pr-3">Avg</th>
                    <th className="py-2 pr-3">LTP</th>
                    <th className="py-2 pr-3">Open P&amp;L</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {book.positions.map((pos) => (
                    <tr key={pos.id} className="border-b border-border/50">
                      <td className="py-2 pr-3 num-mono font-semibold text-foreground">
                        {pos.symbol} <Badge>{pos.option_type}</Badge>
                      </td>
                      <td className="py-2 pr-3 num-mono text-muted">{pos.expiry}</td>
                      <td
                        className={cn(
                          "py-2 pr-3 num-mono font-semibold",
                          pos.net_qty > 0 ? "text-profit" : "text-destructive"
                        )}
                      >
                        {pos.net_qty}
                      </td>
                      <td className="py-2 pr-3 num-mono text-foreground">
                        ₹{pos.avg_price.toFixed(2)}
                      </td>
                      <td className="py-2 pr-3 num-mono text-foreground">
                        ₹{pos.ltp.toFixed(2)}
                      </td>
                      <td
                        className={cn("py-2 pr-3 num-mono font-semibold", pnlColorClass(pos.open_pnl))}
                      >
                        {formatINR(pos.open_pnl, true)}
                      </td>
                      <td className="py-2 text-right">
                        <Button
                          size="sm"
                          disabled={screen.isMutating}
                          onClick={() => void screen.handleSquareOffSingle(book.id, pos.symbol)}
                        >
                          Exit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ))}

      <Card className="space-y-3">
        <h3 className="text-base font-bold text-foreground">
          Pending Working Orders ({pendingOrders.length})
        </h3>
        {pendingOrders.length === 0 ? (
          <p className="text-sm text-muted">{INFO_MESSAGES.noWorkingOrders}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-xs text-dim uppercase">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Book</th>
                  <th className="py-2 pr-3">Contract</th>
                  <th className="py-2 pr-3">Side</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2 pr-3">Trigger / Limit</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {pendingOrders.map((ord) => (
                  <tr key={ord.id} className="border-b border-border/50">
                    <td className="py-2 pr-3 num-mono text-xs text-muted">{ord.placed_at_ist}</td>
                    <td className="py-2 pr-3 text-foreground">{ord.strategy_name ?? "—"}</td>
                    <td className="py-2 pr-3 num-mono text-foreground">{ord.symbol}</td>
                    <td
                      className={cn(
                        "py-2 pr-3 num-mono font-semibold",
                        ord.side === "BUY" ? "text-profit" : "text-destructive"
                      )}
                    >
                      {ord.side}
                    </td>
                    <td className="py-2 pr-3 num-mono text-foreground">{ord.qty}</td>
                    <td className="py-2 pr-3 num-mono text-foreground">
                      ₹{Number(ord.limit_price ?? 0).toFixed(2)}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge tone="amber">{ord.oco_role ?? "LIMIT"}</Badge>
                    </td>
                    <td className="py-2 text-right">
                      <Button
                        size="sm"
                        disabled={screen.isMutating}
                        onClick={() => void screen.handleCancelOrder(ord.id)}
                      >
                        Cancel
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmModal
        open={screen.confirmBookId !== null}
        title={CONFIRMATION_MESSAGES.squareOffAllTitle}
        body={CONFIRMATION_MESSAGES.squareOffAllBody}
        confirmLabel="Square Off All"
        isDestructive
        isPending={screen.isMutating}
        onConfirm={() => void screen.handleConfirmSquareOffBook()}
        onCancel={() => screen.setConfirmBookId(null)}
      />
    </div>
  );
}

