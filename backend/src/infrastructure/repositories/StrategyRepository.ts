import { Strategy } from "../../domain/entities/trading/Strategy";
import { IDatabaseService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IStrategyRepository } from "../../domain/interfaces/infrastructure/repositories/strategyRepository";
import { StrategyRecord } from "../../domain/types/infrastructure/repositories/strategyRepository";

export class StrategyRepository implements IStrategyRepository {
  constructor(private readonly db: IDatabaseService) {}

  async findByIdAndUser(strategyId: number, userId: number): Promise<Strategy | null> {
    const rows = await this.db.select<StrategyRecord>(
      "FIND_STRATEGY_BY_ID_AND_USER",
      "SELECT * FROM strategies WHERE id = $1 AND user_id = $2 LIMIT 1",
      [strategyId, userId]
    );
    return rows.length > 0 ? Strategy.fromDto(rows[0]) : null;
  }

  async findAllByUser(userId: number): Promise<Strategy[]> {
    const rows = await this.db.select<StrategyRecord>(
      "FIND_STRATEGIES_BY_USER",
      "SELECT * FROM strategies WHERE user_id = $1 ORDER BY id ASC",
      [userId]
    );
    return rows.map(Strategy.fromDto);
  }

  async create(strategy: Strategy): Promise<Strategy> {
    const rows = await this.db.insert<StrategyRecord>(
      "CREATE_STRATEGY",
      `
      INSERT INTO strategies (user_id, name, slug, product_mode, initial_capital, created_at_ist)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
      `,
      [
        strategy.userId,
        strategy.name,
        strategy.slug,
        strategy.productMode,
        strategy.initialCapital,
        strategy.createdAtIst,
      ]
    );
    if (rows.length === 0) {
      throw new Error("Failed to insert strategy");
    }
    return Strategy.fromDto(rows[0]);
  }
}

