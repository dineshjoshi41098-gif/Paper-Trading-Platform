export interface ClosedTradeRecord {
  id: number;
  strategy_id: number;
  user_id: number;
  symbol: string;
  underlying: string;
  expiry: string;
  strike: string;
  option_type: string;
  qty: number;
  entry_price: string;
  exit_price: string;
  gross_pnl: string;
  charges: string;
  net_pnl: string;
  closed_date_ist: string;
  closed_at_ist: string;
  created_at: Date;
}

