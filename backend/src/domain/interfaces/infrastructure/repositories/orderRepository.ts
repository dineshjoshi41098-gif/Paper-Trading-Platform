import { Order } from "../../../entities/trading/Order";
import { OrderStatus } from "../../../enum/OrderStatus";
import { ChargeBreakdownJson } from "../../../types/infrastructure/repositories/orderRepository";

export interface IOrderRepository {
  create(order: Order): Promise<Order>;
  findByIdAndUser(orderId: number, userId: number): Promise<Order | null>;
  findWorkingByStrategyCount(strategyId: number): Promise<number>;
  findLastPlacedAtByStrategy(strategyId: number): Promise<string | null>;
  findWorkingByUser(userId: number, strategyId?: number): Promise<Order[]>;
  findAllWorking(): Promise<Order[]>;
  findRecentByUser(userId: number, limit: number, strategyId?: number): Promise<Order[]>;
  cancelWorkingOrder(orderId: number, userId: number, reason: string): Promise<Order | null>;
  markFilledIfWorking(
    orderId: number,
    fillPrice: number,
    charges: ChargeBreakdownJson,
    placedAtIst: string
  ): Promise<Order | null>;
  cancelOcoSiblings(ocoGroupId: string, exceptOrderId: number, reason: string): Promise<number>;
  deleteByStrategy(strategyId: number): Promise<void>;
  countByStrategyStatus(strategyId: number, status: OrderStatus): Promise<number>;
}

