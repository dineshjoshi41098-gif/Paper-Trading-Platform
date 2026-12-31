export type ProductMode = "POSITIONAL" | "INTRADAY";

export interface PositionLegSummary {
  id: number;
  strategy_id: number;
  symbol: string;
  underlying: string;
  expiry: string;
  strike: number;
  option_type: string;
  net_qty: number;
  avg_price: number;
  ltp: number;
  open_pnl: number;
  accrued_charges: number;
  iv: number;
  dte_days: number;
}

export interface StrategySummary {
  id: number;
  name: string;
  slug: string;
  product_mode: ProductMode;
  initial_capital: number;
  balance: number;
  booked_pnl: number;
  open_pnl: number;
  net_pnl: number;
  day_pnl: number;
  return_pct: number;
  open_legs_count: number;
  working_orders_count: number;
  net_premium: number;
  margin_used: number;
  span_margin: number;
  exposure_margin: number;
  free_margin: number;
  margin_pct: number;
  last_trade_at: string;
  positions: PositionLegSummary[];
}

export interface CreateStrategyPayload {
  name: string;
  product_mode: ProductMode;
}

