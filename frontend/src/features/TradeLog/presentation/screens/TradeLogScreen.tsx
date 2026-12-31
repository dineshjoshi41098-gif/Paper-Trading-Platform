import React from "react";

import { Badge, Button, Card, Select, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";
import { formatINR, pnlColorClass } from "@/shared/utils/formatters";

import { CumulativePnlChart } from "../components/CumulativePnlChart";
import { PnlCalendarCard } from "../components/PnlCalendarCard";
import { useTradeLogScreen } from "../hooks/useTradeLogScreen";

export default function TradeLogScreen(): React.ReactElement {
  const screen = useTradeLogScreen();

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

  const { kpis, charges_breakdown: ch, cumulative_pnl: cumPnl, orders, current_month: month } =
    screen.data;

  const strategyOptions = [
    { value: "", label: "All Strategies Combined" },
    ...screen.strategies.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-foreground leading-8">
            Trade Log &amp; Analytics
          </h2>
          <p className="text-sm text-muted leading-normal">
            Every fill, rejection, tax breakdown, and booked day-by-day P&amp;L.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            aria-label="Filter by strategy"
            value={screen.filterStrategyId}
            options={strategyOptions}
            onChange={(e) => screen.setFilterStrategyId(e.target.value)}
          />
          <Button onClick={screen.handleExportCsv}>Download CSV ↓</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card>
          <div className="text-xs text-dim uppercase">All-Time Net P&amp;L</div>
          <div className={cn("text-lg font-bold num-mono mt-1", pnlColorClass(kpis.all_time_net_pnl))}>
            {formatINR(kpis.all_time_net_pnl, true)}
          </div>
          <div className="text-xs text-dim mt-0.5">{kpis.closed_trips} closed trips</div>
        </Card>
        <Card>
          <div className="text-xs text-dim uppercase">Winning Days</div>
          <div className="text-lg font-bold num-mono text-foreground mt-1">
            {kpis.winning_days_pct}%
          </div>
          <div className="text-xs text-dim mt-0.5">
            {kpis.up_days} up · {kpis.down_days} down · {kpis.total_days} days
          </div>
        </Card>
        <Card>
          <div className="text-xs text-dim uppercase">Best Day</div>
          <div className="text-lg font-bold num-mono text-profit mt-1">
            {kpis.best_day ? formatINR(kpis.best_day.net_pnl, true) : "—"}
          </div>
          <div className="text-xs text-dim num-mono mt-0.5">{kpis.best_day?.day ?? ""}</div>
        </Card>
        <Card>
          <div className="text-xs text-dim uppercase">Worst Day</div>
          <div
            className={cn(
              "text-lg font-bold num-mono mt-1",
              kpis.worst_day ? pnlColorClass(kpis.worst_day.net_pnl) : "text-muted"
            )}
          >
            {kpis.worst_day ? formatINR(kpis.worst_day.net_pnl, true) : "—"}
          </div>
          <div className="text-xs text-dim num-mono mt-0.5">{kpis.worst_day?.day ?? ""}</div>
        </Card>
        <Card>
          <div className="text-xs text-dim uppercase">Avg / Trading Day</div>
          <div className={cn("text-lg font-bold num-mono mt-1", pnlColorClass(kpis.avg_per_day))}>
            {formatINR(kpis.avg_per_day, true)}
          </div>
          <div className="text-xs text-dim mt-0.5">Charges ₹{kpis.closed_charges.toFixed(2)}</div>
        </Card>
      </div>

      <Card className="space-y-3">
        <h3 className="text-base font-bold text-foreground">Cumulative Booked P&amp;L</h3>
        <CumulativePnlChart points={cumPnl} />
      </Card>

      <PnlCalendarCard
        currentMonth={month}
        dailyByDate={screen.dailyByDate}
        selectedDate={screen.selectedDate}
        onSelectDate={screen.setSelectedDate}
      />

      <Card className="space-y-3">
        <h3 className="text-base font-bold text-foreground">
          Indian F&amp;O Charges &amp; Tax Stack ({ch.filled_count} filled orders)
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <div className="text-xs text-dim uppercase">Brokerage</div>
            <div className="num-mono text-sm font-semibold text-foreground">
              ₹{ch.brokerage.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-dim uppercase">STT</div>
            <div className="num-mono text-sm font-semibold text-foreground">
              ₹{ch.stt.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-dim uppercase">Exchange Txn</div>
            <div className="num-mono text-sm font-semibold text-foreground">
              ₹{ch.exchange_txn.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-dim uppercase">SEBI + IPFT</div>
            <div className="num-mono text-sm font-semibold text-foreground">
              ₹{(ch.sebi + ch.ipft).toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-dim uppercase">Stamp Duty</div>
            <div className="num-mono text-sm font-semibold text-foreground">
              ₹{ch.stamp_duty.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-dim uppercase">GST (18%)</div>
            <div className="num-mono text-sm font-semibold text-foreground">
              ₹{ch.gst.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-dim uppercase">Deducted (Closed)</div>
            <div className="num-mono text-sm font-semibold text-foreground">
              ₹{ch.closed_deducted.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-dim uppercase">Accrued (Open)</div>
            <div className="num-mono text-sm font-semibold text-foreground">
              ₹{ch.open_accrued.toFixed(2)}
            </div>
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-base font-bold text-foreground">
          Orders Audit Ledger (Recent {orders.length})
        </h3>
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-border text-xs text-dim uppercase">
                <th className="py-2 pr-3">Time (IST)</th>
                <th className="py-2 pr-3">Book</th>
                <th className="py-2 pr-3">Contract</th>
                <th className="py-2 pr-3">Side</th>
                <th className="py-2 pr-3">Qty</th>
                <th className="py-2 pr-3">Price</th>
                <th className="py-2 pr-3">Charges</th>
                <th className="py-2 pr-3">Result</th>
                <th className="py-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-border/50">
                  <td className="py-2 pr-3 num-mono text-xs text-muted">{o.placed_at_ist}</td>
                  <td className="py-2 pr-3 text-foreground">{o.strategy_name ?? "—"}</td>
                  <td className="py-2 pr-3 num-mono text-foreground">{o.symbol}</td>
                  <td
                    className={cn(
                      "py-2 pr-3 num-mono font-semibold",
                      o.side === "BUY" ? "text-profit" : "text-destructive"
                    )}
                  >
                    {o.side}
                  </td>
                  <td className="py-2 pr-3 num-mono text-foreground">{o.qty}</td>
                  <td className="py-2 pr-3 num-mono text-foreground">
                    ₹{Number(o.fill_price ?? o.limit_price ?? 0).toFixed(2)}
                  </td>
                  <td className="py-2 pr-3 num-mono text-foreground">
                    ₹{Number(o.total_charges ?? 0).toFixed(2)}
                  </td>
                  <td className="py-2 pr-3">
                    <Badge
                      tone={
                        o.status === "FILLED"
                          ? "green"
                          : o.status === "WORKING"
                            ? "amber"
                            : "red"
                      }
                    >
                      {o.status}
                    </Badge>
                  </td>
                  <td className="py-2 text-xs text-muted">{o.reject_reason || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

