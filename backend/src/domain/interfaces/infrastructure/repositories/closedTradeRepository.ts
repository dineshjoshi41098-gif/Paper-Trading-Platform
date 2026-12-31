import { ClosedTrade } from "../../../entities/trading/ClosedTrade";

export interface ClosedTradeSummaryTotals {
  bookedAll: number;
  closedCharges: number;
}

export interface IClosedTradeRepository {
  create(trade: ClosedTrade): Promise<ClosedTrade>;
  sumByStrategy(strategyId: number): Promise<ClosedTradeSummaryTotals>;
  sumNetPnlByStrategyAndDate(strategyId: number, closedDateIst: string): Promise<number>;
  findByUserOrdered(userId: number, strategyId?: number): Promise<ClosedTrade[]>;
  deleteByStrategy(strategyId: number): Promise<void>;
}

