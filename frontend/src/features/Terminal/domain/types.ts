export type UnderlyingSymbol = "NIFTY" | "BANKNIFTY" | "FINNIFTY" | "MIDCPNIFTY";
export type OptionType = "CE" | "PE" | "FUT";
export type OrderSide = "BUY" | "SELL";
export type OrderType = "MARKET" | "LIMIT";
export type RightTabKey = "build" | "chain" | "positions" | "orders";
export type PayoffMode = "live" | "custom";
export type PresetKey =
  | "straddle"
  | "strangle"
  | "iron_condor"
  | "bull_call"
  | "bear_put";

export interface TickerItem {
  symbol: UnderlyingSymbol;
  spot: number;
  change_pct: number;
  lot_size: number;
  strike_step: number;
  expiries: string[];
}

export interface OptionStrikeRow {
  strike: number;
  call_ltp: number;
  call_oi: number;
  call_iv: number;
  call_delta: number;
  call_gamma: number;
  call_theta: number;
  call_vega: number;
  put_ltp: number;
  put_oi: number;
  put_iv: number;
  put_delta: number;
  put_gamma: number;
  put_theta: number;
  put_vega: number;
}

export interface ChainSnapshot {
  underlying: UnderlyingSymbol;
  spot: number;
  change_pct: number;
  lot_size: number;
  strike_step: number;
  expiries: string[];
  selected_expiry: string;
  dte_days: number;
  futures_ltp: number;
  rows: OptionStrikeRow[];
  pcr: number;
  max_pain: number;
  source: "NSE_LIVE" | "SIMULATED";
  updated_at_ist: string;
  age_seconds: number;
}

export interface BasketLeg {
  underlying: UnderlyingSymbol;
  expiry: string;
  strike: number;
  option_type: OptionType;
  side: OrderSide;
  lots: number;
  order_type: OrderType;
  limit_price: number | null;
  rest_until_filled: boolean;
  sl_price: number | null;
  target_price: number | null;
}

export interface PayoffCurvePoint {
  spot: number;
  expiry_pnl: number;
  t0_pnl: number;
  t1_pnl: number;
}

export interface PayoffAnalysis {
  current_spot: number;
  target_spot: number;
  days_forward: number;
  iv_shift_pct: number;
  points: PayoffCurvePoint[];
  max_profit: number;
  max_loss: number;
  is_unlimited_profit: boolean;
  is_unlimited_loss: boolean;
  breakevens: number[];
  net_premium: number;
  pnl_at_spot: number;
  pop_pct: number;
  risk_reward: number | null;
  margin_required: number;
  span_margin: number;
  exposure_margin: number;
  lot_size: number;
  scenario: {
    spot: number;
    expiry_pnl: number;
    t0_pnl: number;
    t1_pnl: number;
    net_delta_t0?: number;
    net_gamma_t0?: number;
    net_theta_t0?: number;
    net_vega_t0?: number;
  };
}

