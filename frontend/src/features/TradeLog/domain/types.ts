import type { OrderRecordItem } from "@/features/Positions";

export interface ClosedTradeItem {
  id: number;
  symbol: string;
  qty: number;
  entry_price: number;
  exit_price: number;
  gross_pnl: number;
  charges: number;
  net_pnl: number;
  closed_date_ist: string;
  closed_at_ist: string;
}

export interface DailyPnlDay {
  day: string;
  gross_pnl: number;
  charges: number;
  net_pnl: number;
  closes: number;
  trades: ClosedTradeItem[];
}

export interface CumulativePnlPoint {
  day: string;
  cumulative_pnl: number;
  day_pnl: number;
}

export interface TradeLogResponse {
  kpis: {
    all_time_net_pnl: number;
    closed_trips: number;
    winning_days_pct: number;
    up_days: number;
    down_days: number;
    total_days: number;
    best_day: { day: string; net_pnl: number } | null;
    worst_day: { day: string; net_pnl: number } | null;
    avg_per_day: number;
    closed_charges: number;
  };
  orders: OrderRecordItem[];
  daily_pnl: DailyPnlDay[];
  cumulative_pnl: CumulativePnlPoint[];
  charges_breakdown: {
    brokerage: number;
    stt: number;
    exchange_txn: number;
    sebi: number;
    ipft: number;
    stamp_duty: number;
    gst: number;
    total: number;
    filled_count: number;
    closed_deducted: number;
    open_accrued: number;
  };
  current_month: string;
}

