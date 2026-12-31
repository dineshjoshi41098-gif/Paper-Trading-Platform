import { Position } from "../../../entities/trading/Position";

export interface IPositionRepository {
  findOpenByStrategy(strategyId: number): Promise<Position[]>;
  findOpenByStrategyAndUnderlying(strategyId: number, underlying: string): Promise<Position[]>;
  findOpenByStrategyAndSymbol(strategyId: number, symbol: string): Promise<Position[]>;
  findByStrategyAndSymbol(strategyId: number, symbol: string): Promise<Position | null>;
  findAccruedChargesByUser(userId: number, strategyId?: number): Promise<number[]>;
  create(position: Position): Promise<Position>;
  updateStanding(
    id: number,
    netQty: number,
    avgPrice: number,
    accruedCharges: number,
    updatedAtIst: string
  ): Promise<Position>;
  deleteById(id: number): Promise<void>;
  deleteByStrategy(strategyId: number): Promise<void>;
}

