export interface PositionRecord {
  id: number;
  strategy_id: number;
  symbol: string;
  underlying: string;
  expiry: string;
  strike: string;
  option_type: string;
  net_qty: number;
  avg_price: string;
  accrued_charges: string;
  updated_at_ist: string;
  updated_at: Date;
}

