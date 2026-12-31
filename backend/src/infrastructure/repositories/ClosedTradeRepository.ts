import { ClosedTrade } from "../../domain/entities/trading/ClosedTrade";
import { IDatabaseService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import {
  ClosedTradeSummaryTotals,
  IClosedTradeRepository,
} from "../../domain/interfaces/infrastructure/repositories/closedTradeRepository";
import { ClosedTradeRecord } from "../../domain/types/infrastructure/repositories/closedTradeRepository";

export class ClosedTradeRepository implements IClosedTradeRepository {
  constructor(private readonly db: IDatabaseService) {}

  async create(trade: ClosedTrade): Promise<ClosedTrade> {
    const rows = await this.db.insert<ClosedTradeRecord>(
      "CREATE_CLOSED_TRADE",
      `
      INSERT INTO closed_trades (
        strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
        qty, entry_price, exit_price, gross_pnl, charges, net_pnl,
        closed_date_ist, closed_at_ist
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
      `,
      [
        trade.strategyId,
        trade.userId,
        trade.symbol,
        trade.underlying,
        trade.expiry,
        trade.strike,
        trade.optionType,
        trade.qty,
        trade.entryPrice,
        trade.exitPrice,
        trade.grossPnl,
        trade.charges,
        trade.netPnl,
        trade.closedDateIst,
        trade.closedAtIst,
      ]
    );
    if (rows.length === 0) {
      throw new Error("Failed to insert closed trade");
    }
    return ClosedTrade.fromDto(rows[0]);
  }

  async sumByStrategy(strategyId: number): Promise<ClosedTradeSummaryTotals> {
    const rows = await this.db.select<{ booked_all: string; closed_charges: string }>(
      "SUM_CLOSED_TRADES_BY_STRATEGY",
      `
      SELECT COALESCE(SUM(net_pnl), 0) AS booked_all,
             COALESCE(SUM(charges), 0) AS closed_charges
      FROM closed_trades
      WHERE strategy_id = $1
      `,
      [strategyId]
    );
    return {
      bookedAll: parseFloat(rows[0]?.booked_all ?? "0"),
      closedCharges: parseFloat(rows[0]?.closed_charges ?? "0"),
    };
  }

  async sumNetPnlByStrategyAndDate(strategyId: number, closedDateIst: string): Promise<number> {
    const rows = await this.db.select<{ booked_today: string }>(
      "SUM_CLOSED_TRADES_TODAY",
      `
      SELECT COALESCE(SUM(net_pnl), 0) AS booked_today
      FROM closed_trades
      WHERE strategy_id = $1 AND closed_date_ist = $2
      `,
      [strategyId, closedDateIst]
    );
    return parseFloat(rows[0]?.booked_today ?? "0");
  }

  async findByUserOrdered(userId: number, strategyId?: number): Promise<ClosedTrade[]> {
    if (strategyId !== undefined) {
      const rows = await this.db.select<ClosedTradeRecord>(
        "FIND_CLOSED_TRADES_BY_USER_STRATEGY",
        `
        SELECT * FROM closed_trades
        WHERE user_id = $1 AND strategy_id = $2
        ORDER BY closed_date_ist ASC, id ASC
        `,
        [userId, strategyId]
      );
      return rows.map(ClosedTrade.fromDto);
    }
    const rows = await this.db.select<ClosedTradeRecord>(
      "FIND_CLOSED_TRADES_BY_USER",
      `
      SELECT * FROM closed_trades
      WHERE user_id = $1
      ORDER BY closed_date_ist ASC, id ASC
      `,
      [userId]
    );
    return rows.map(ClosedTrade.fromDto);
  }

  async deleteByStrategy(strategyId: number): Promise<void> {
    await this.db.execute(
      "DELETE_CLOSED_TRADES_BY_STRATEGY",
      "DELETE FROM closed_trades WHERE strategy_id = $1",
      [strategyId]
    );
  }
}

