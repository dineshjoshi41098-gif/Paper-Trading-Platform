import React from "react";

import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";
import { INFO_MESSAGES } from "@/shared/constants/messages";
import { formatCompactINR, formatINR, pnlColorClass } from "@/shared/utils/formatters";

import type { DailyPnlDay } from "../../domain/types";

export interface PnlCalendarCardProps {
  currentMonth: string;
  dailyByDate: Record<string, DailyPnlDay>;
  selectedDate: string | null;
  onSelectDate: (ds: string) => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function PnlCalendarCard({
  currentMonth,
  dailyByDate,
  selectedDate,
  onSelectDate,
}: PnlCalendarCardProps): React.ReactElement {
  const [yr, mo] = currentMonth.split("-").map(Number);
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const firstWeekday = (new Date(yr, mo - 1, 1).getDay() + 6) % 7;

  const selectedInfo = selectedDate ? dailyByDate[selectedDate] : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">
            P&amp;L Calendar ({currentMonth})
          </h3>
          <span className="text-xs text-dim">Click a day</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-dim">
          {WEEKDAYS.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNum = idx + 1;
            const ds = `${currentMonth}-${String(dayNum).padStart(2, "0")}`;
            const info = dailyByDate[ds];
            const isSelected = selectedDate === ds;
            return (
              <button
                key={ds}
                type="button"
                onClick={() => onSelectDate(ds)}
                className={cn(
                  "min-h-[52px] rounded-sm border p-1.5 flex flex-col items-center justify-center gap-0.5 text-xs transition-colors",
                  info
                    ? info.net_pnl >= 0
                      ? "bg-profit-soft border-profit/40 text-profit"
                      : "bg-destructive-soft border-destructive/40 text-destructive"
                    : "bg-input border-border text-muted hover:bg-card",
                  isSelected && "ring-2 ring-primary"
                )}
              >
                <span className="num-mono font-bold">{dayNum}</span>
                {info ? (
                  <span className="num-mono text-[10px]">
                    {formatCompactINR(info.net_pnl)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">
            {selectedDate ? `Day Detail — ${selectedDate}` : "Day Detail"}
          </h3>
          {selectedInfo ? (
            <span className={cn("text-sm font-bold num-mono", pnlColorClass(selectedInfo.net_pnl))}>
              {formatINR(selectedInfo.net_pnl, true)}
            </span>
          ) : null}
        </div>

        {!selectedDate ? (
          <p className="text-sm text-muted">{INFO_MESSAGES.selectCalendarDay}</p>
        ) : !selectedInfo ? (
          <p className="text-sm text-muted">{INFO_MESSAGES.noClosedTradesForDay}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-xs text-dim uppercase">
                  <th className="py-2 pr-3">Contract</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2 pr-3">Entry</th>
                  <th className="py-2 pr-3">Exit</th>
                  <th className="py-2">Net P&amp;L</th>
                </tr>
              </thead>
              <tbody>
                {selectedInfo.trades.map((t) => (
                  <tr key={t.id} className="border-b border-border/50">
                    <td className="py-2 pr-3 num-mono text-xs text-foreground">{t.symbol}</td>
                    <td className="py-2 pr-3 num-mono text-muted">{t.qty}</td>
                    <td className="py-2 pr-3 num-mono text-foreground">
                      ₹{t.entry_price.toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 num-mono text-foreground">
                      ₹{t.exit_price.toFixed(2)}
                    </td>
                    <td className={cn("py-2 num-mono font-semibold", pnlColorClass(t.net_pnl))}>
                      {formatINR(t.net_pnl, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

