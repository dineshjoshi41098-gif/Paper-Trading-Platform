export interface ChargeBreakdownJson {
  brokerage: number;
  stt: number;
  exchange_txn: number;
  sebi: number;
  ipft: number;
  stamp_duty: number;
  gst: number;
  total: number;
}

export interface OrderRecord {
  id: number;
  strategy_id: number;
  user_id: number;
  symbol: string;
  underlying: string;
  expiry: string;
  strike: string;
  option_type: string;
  side: string;
  qty: number;
  lots: number;
  order_type: string;
  limit_price: string | null;
  rest_until_filled: boolean;
  sl_price: string | null;
  target_price: string | null;
  oco_group_id: string | null;
  oco_role: string | null;
  parent_order_id: number | null;
  fill_price: string | null;
  charges_json: ChargeBreakdownJson;
  total_charges: string;
  status: string;
  reject_reason: string;
  placed_at_ist: string;
  created_at: Date;
  updated_at: Date;
  strategy_name?: string;
}

