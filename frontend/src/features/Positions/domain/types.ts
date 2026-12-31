export interface OrderRecordItem {
  id: number;
  strategy_id: number;
  strategy_name?: string;
  symbol: string;
  underlying: string;
  expiry: string;
  strike: number;
  option_type: string;
  side: "BUY" | "SELL";
  qty: number;
  lots: number;
  order_type: "MARKET" | "LIMIT";
  limit_price: number | null;
  oco_role: string | null;
  fill_price: number | null;
  total_charges: number;
  status: "FILLED" | "WORKING" | "CANCELLED" | "REJECTED";
  reject_reason: string;
  placed_at_ist: string;
}

export interface PositionsResponse {
  summary: {
    open_pnl: number;
    booked_today: number;
    open_legs: number;
    pending_orders: number;
  };
  books: Array<{
    id: number;
    name: string;
    product_mode: string;
    open_pnl: number;
    positions: Array<{
      id: number;
      symbol: string;
      expiry: string;
      option_type: string;
      net_qty: number;
      avg_price: number;
      ltp: number;
      open_pnl: number;
    }>;
  }>;
  pending_orders: OrderRecordItem[];
  recent_orders: OrderRecordItem[];
}

