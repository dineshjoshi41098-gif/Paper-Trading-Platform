import { Strategy } from "../../../entities/trading/Strategy";

export interface IStrategyRepository {
  findByIdAndUser(strategyId: number, userId: number): Promise<Strategy | null>;
  findAllByUser(userId: number): Promise<Strategy[]>;
  create(strategy: Strategy): Promise<Strategy>;
}

