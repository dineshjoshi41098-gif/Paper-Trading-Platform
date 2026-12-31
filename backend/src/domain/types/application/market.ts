import { FeedSource } from "../../enum/FeedSource";
import { OptionType } from "../../enum/OptionType";
import { OrderSide } from "../../enum/OrderSide";
import { UnderlyingSymbol } from "../../enum/UnderlyingSymbol";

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
  source: FeedSource;
  updated_at: Date;
  updated_at_ist: string;
}

export interface TickerItem {
  symbol: UnderlyingSymbol;
  spot: number;
  change_pct: number;
  lot_size: number;
  strike_step: number;
  expiries: string[];
}

export interface MarketQuote {
  ltp: number;
  iv: number;
  dteDays: number;
  spot: number;
  ageSeconds: number;
}

export interface FeedStatusSummary {
  market_open_ist: boolean;
  last_nse_status: string;
  server_time_ist: string;
}

export interface PayoffLegInputDomain {
  symbol: string;
  optionType: OptionType;
  strike: number;
  side: OrderSide;
  qty: number;
  entryPrice: number;
  dteDays: number;
  ivPct: number;
}

export interface MarginPositionInput {
  underlying: UnderlyingSymbol;
  optionType: OptionType;
  strike: number;
  netQty: number;
  avgPrice: number;
  spot: number;
  dteDays: number;
  ivPct: number;
}

export interface MarginSummaryResult {
  spanMargin: number;
  exposureMargin: number;
  longPremiumUsed: number;
  totalMarginRequired: number;
}

