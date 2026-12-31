import { OptionType } from "../../../../enum/OptionType";
import { OrderSide } from "../../../../enum/OrderSide";
import { OrderStatus } from "../../../../enum/OrderStatus";
import { OrderType } from "../../../../enum/OrderType";
import { ProductMode } from "../../../../enum/ProductMode";
import { UnderlyingSymbol } from "../../../../enum/UnderlyingSymbol";
import { ChargeBreakdownJson } from "../../../infrastructure/repositories/orderRepository";

export interface OrderLegInput {
  underlying: UnderlyingSymbol;
  expiry: string;
  strike: number;
  optionType: OptionType;
  side: OrderSide;
  lots: number;
  orderType: OrderType;
  limitPrice: number | null;
  restUntilFilled: boolean;
  slPrice: number | null;
  targetPrice: number | null;
}

export interface EnrichedPositionSummary {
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

export interface StrategySummaryOutput {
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
  positions: EnrichedPositionSummary[];
}

export interface ExecutedOrderItemOutput {
  id: number;
  symbol: string;
  status: OrderStatus;
  fill_price?: number | null;
  limit_price?: number | null;
  charges?: number;
}

export interface OrderDtoOutput {
  id: number;
  strategy_id: number;
  strategy_name?: string;
  user_id: number;
  symbol: string;
  underlying: string;
  expiry: string;
  strike: number;
  option_type: string;
  side: string;
  qty: number;
  lots: number;
  order_type: string;
  limit_price: number | null;
  rest_until_filled: boolean;
  sl_price: number | null;
  target_price: number | null;
  oco_group_id: string | null;
  oco_role: string | null;
  parent_order_id: number | null;
  fill_price: number | null;
  charges_json: ChargeBreakdownJson;
  total_charges: number;
  status: string;
  reject_reason: string;
  placed_at_ist: string;
}
