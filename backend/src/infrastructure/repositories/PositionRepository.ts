import { Position } from "../../domain/entities/trading/Position";
import { IDatabaseService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IPositionRepository } from "../../domain/interfaces/infrastructure/repositories/positionRepository";
import { PositionRecord } from "../../domain/types/infrastructure/repositories/positionRepository";

export class PositionRepository implements IPositionRepository {
  constructor(private readonly db: IDatabaseService) {}

  async findOpenByStrategy(strategyId: number): Promise<Position[]> {
    const rows = await this.db.select<PositionRecord>(
      "FIND_OPEN_POSITIONS_BY_STRATEGY",
      "SELECT * FROM positions WHERE strategy_id = $1 AND net_qty != 0 ORDER BY id ASC",
      [strategyId]
    );
    return rows.map(Position.fromDto);
  }

  async findOpenByStrategyAndUnderlying(
    strategyId: number,
    underlying: string
  ): Promise<Position[]> {
    const rows = await this.db.select<PositionRecord>(
      "FIND_OPEN_POSITIONS_BY_STRATEGY_UNDERLYING",
      "SELECT * FROM positions WHERE strategy_id = $1 AND underlying = $2 AND net_qty != 0 ORDER BY id ASC",
      [strategyId, underlying]
    );
    return rows.map(Position.fromDto);
  }

  async findOpenByStrategyAndSymbol(strategyId: number, symbol: string): Promise<Position[]> {
    const rows = await this.db.select<PositionRecord>(
      "FIND_OPEN_POSITIONS_BY_STRATEGY_SYMBOL",
      "SELECT * FROM positions WHERE strategy_id = $1 AND symbol = $2 AND net_qty != 0",
      [strategyId, symbol]
    );
    return rows.map(Position.fromDto);
  }

  async findByStrategyAndSymbol(strategyId: number, symbol: string): Promise<Position | null> {
    const rows = await this.db.select<PositionRecord>(
      "FIND_POSITION_BY_STRATEGY_SYMBOL",
      "SELECT * FROM positions WHERE strategy_id = $1 AND symbol = $2 LIMIT 1",
      [strategyId, symbol]
    );
    return rows.length > 0 ? Position.fromDto(rows[0]) : null;
  }

  async findAccruedChargesByUser(userId: number, strategyId?: number): Promise<number[]> {
    if (strategyId !== undefined) {
      const rows = await this.db.select<{ accrued_charges: string }>(
        "FIND_ACCRUED_CHARGES_BY_STRATEGY",
        `
        SELECT p.accrued_charges
        FROM positions p
        JOIN strategies s ON s.id = p.strategy_id
        WHERE s.user_id = $1 AND p.strategy_id = $2
        `,
        [userId, strategyId]
      );
      return rows.map((r) => parseFloat(r.accrued_charges));
    }
    const rows = await this.db.select<{ accrued_charges: string }>(
      "FIND_ACCRUED_CHARGES_BY_USER",
      `
      SELECT p.accrued_charges
      FROM positions p
      JOIN strategies s ON s.id = p.strategy_id
      WHERE s.user_id = $1
      `,
      [userId]
    );
    return rows.map((r) => parseFloat(r.accrued_charges));
  }

  async create(position: Position): Promise<Position> {
    const rows = await this.db.insert<PositionRecord>(
      "CREATE_POSITION",
      `
      INSERT INTO positions (
        strategy_id, symbol, underlying, expiry, strike, option_type,
        net_qty, avg_price, accrued_charges, updated_at_ist
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
      `,
      [
        position.strategyId,
        position.symbol,
        position.underlying,
        position.expiry,
        position.strike,
        position.optionType,
        position.netQty,
        position.avgPrice,
        position.accruedCharges,
        position.updatedAtIst,
      ]
    );
    if (rows.length === 0) {
      throw new Error("Failed to insert position");
    }
    return Position.fromDto(rows[0]);
  }

  async updateStanding(
    id: number,
    netQty: number,
    avgPrice: number,
    accruedCharges: number,
    updatedAtIst: string
  ): Promise<Position> {
    const rows = await this.db.update<PositionRecord>(
      "UPDATE_POSITION_STANDING",
      `
      UPDATE positions
      SET net_qty = $1,
          avg_price = $2,
          accrued_charges = $3,
          updated_at_ist = $4,
          updated_at = NOW()
      WHERE id = $5
      RETURNING *
      `,
      [netQty, avgPrice, accruedCharges, updatedAtIst, id]
    );
    if (rows.length === 0) {
      throw new Error("Position not found while updating standing");
    }
    return Position.fromDto(rows[0]);
  }

  async deleteById(id: number): Promise<void> {
    await this.db.execute("DELETE_POSITION_BY_ID", "DELETE FROM positions WHERE id = $1", [id]);
  }

  async deleteByStrategy(strategyId: number): Promise<void> {
    await this.db.execute(
      "DELETE_POSITIONS_BY_STRATEGY",
      "DELETE FROM positions WHERE strategy_id = $1",
      [strategyId]
    );
  }
}

