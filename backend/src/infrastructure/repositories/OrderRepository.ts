import { Order } from "../../domain/entities/trading/Order";
import { OrderStatus } from "../../domain/enum/OrderStatus";
import { IDatabaseService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IOrderRepository } from "../../domain/interfaces/infrastructure/repositories/orderRepository";
import {
  ChargeBreakdownJson,
  OrderRecord,
} from "../../domain/types/infrastructure/repositories/orderRepository";

export class OrderRepository implements IOrderRepository {
  constructor(private readonly db: IDatabaseService) {}

  async create(order: Order): Promise<Order> {
    const rows = await this.db.insert<OrderRecord>(
      "CREATE_ORDER",
      `
      INSERT INTO orders (
        strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
        side, qty, lots, order_type, limit_price, rest_until_filled,
        sl_price, target_price, oco_group_id, oco_role, parent_order_id,
        fill_price, charges_json, total_charges, status, reject_reason, placed_at_ist
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17, $18,
        $19, $20::jsonb, $21, $22, $23, $24
      )
      RETURNING *
      `,
      [
        order.strategyId,
        order.userId,
        order.symbol,
        order.underlying,
        order.expiry,
        order.strike,
        order.optionType,
        order.side,
        order.qty,
        order.lots,
        order.orderType,
        order.limitPrice,
        order.restUntilFilled,
        order.slPrice,
        order.targetPrice,
        order.ocoGroupId,
        order.ocoRole,
        order.parentOrderId,
        order.fillPrice,
        JSON.stringify(order.chargesJson),
        order.totalCharges,
        order.status,
        order.rejectReason,
        order.placedAtIst,
      ]
    );
    if (rows.length === 0) {
      throw new Error("Failed to insert order");
    }
    return Order.fromDto(rows[0]);
  }

  async findByIdAndUser(orderId: number, userId: number): Promise<Order | null> {
    const rows = await this.db.select<OrderRecord>(
      "FIND_ORDER_BY_ID_AND_USER",
      "SELECT * FROM orders WHERE id = $1 AND user_id = $2 LIMIT 1",
      [orderId, userId]
    );
    return rows.length > 0 ? Order.fromDto(rows[0]) : null;
  }

  async findWorkingByStrategyCount(strategyId: number): Promise<number> {
    const rows = await this.db.select<{ cnt: string }>(
      "COUNT_WORKING_ORDERS_BY_STRATEGY",
      "SELECT COUNT(*) AS cnt FROM orders WHERE strategy_id = $1 AND status = $2",
      [strategyId, OrderStatus.WORKING]
    );
    return Number(rows[0]?.cnt ?? 0);
  }

  async findLastPlacedAtByStrategy(strategyId: number): Promise<string | null> {
    const rows = await this.db.select<{ placed_at_ist: string }>(
      "FIND_LAST_ORDER_TIME_BY_STRATEGY",
      "SELECT placed_at_ist FROM orders WHERE strategy_id = $1 ORDER BY id DESC LIMIT 1",
      [strategyId]
    );
    return rows.length > 0 ? rows[0].placed_at_ist : null;
  }

  async findWorkingByUser(userId: number, strategyId?: number): Promise<Order[]> {
    if (strategyId !== undefined) {
      const rows = await this.db.select<OrderRecord>(
        "FIND_WORKING_ORDERS_BY_USER_STRATEGY",
        `
        SELECT o.*, s.name AS strategy_name
        FROM orders o
        JOIN strategies s ON s.id = o.strategy_id
        WHERE o.user_id = $1 AND o.status = $2 AND o.strategy_id = $3
        ORDER BY o.id DESC
        `,
        [userId, OrderStatus.WORKING, strategyId]
      );
      return rows.map(Order.fromDto);
    }
    const rows = await this.db.select<OrderRecord>(
      "FIND_WORKING_ORDERS_BY_USER",
      `
      SELECT o.*, s.name AS strategy_name
      FROM orders o
      JOIN strategies s ON s.id = o.strategy_id
      WHERE o.user_id = $1 AND o.status = $2
      ORDER BY o.id DESC
      `,
      [userId, OrderStatus.WORKING]
    );
    return rows.map(Order.fromDto);
  }

  async findAllWorking(): Promise<Order[]> {
    const rows = await this.db.select<OrderRecord>(
      "FIND_ALL_WORKING_ORDERS",
      "SELECT * FROM orders WHERE status = $1 ORDER BY id ASC",
      [OrderStatus.WORKING]
    );
    return rows.map(Order.fromDto);
  }

  async findRecentByUser(userId: number, limit: number, strategyId?: number): Promise<Order[]> {
    if (strategyId !== undefined) {
      const rows = await this.db.select<OrderRecord>(
        "FIND_RECENT_ORDERS_BY_USER_STRATEGY",
        `
        SELECT o.*, s.name AS strategy_name
        FROM orders o
        JOIN strategies s ON s.id = o.strategy_id
        WHERE o.user_id = $1 AND o.strategy_id = $2
        ORDER BY o.id DESC
        LIMIT $3
        `,
        [userId, strategyId, limit]
      );
      return rows.map(Order.fromDto);
    }
    const rows = await this.db.select<OrderRecord>(
      "FIND_RECENT_ORDERS_BY_USER",
      `
      SELECT o.*, s.name AS strategy_name
      FROM orders o
      JOIN strategies s ON s.id = o.strategy_id
      WHERE o.user_id = $1
      ORDER BY o.id DESC
      LIMIT $2
      `,
      [userId, limit]
    );
    return rows.map(Order.fromDto);
  }

  async cancelWorkingOrder(orderId: number, userId: number, reason: string): Promise<Order | null> {
    const rows = await this.db.update<OrderRecord>(
      "CANCEL_WORKING_ORDER",
      `
      UPDATE orders
      SET status = $1, reject_reason = $2, updated_at = NOW()
      WHERE id = $3 AND user_id = $4 AND status = $5
      RETURNING *
      `,
      [OrderStatus.CANCELLED, reason, orderId, userId, OrderStatus.WORKING]
    );
    return rows.length > 0 ? Order.fromDto(rows[0]) : null;
  }

  async markFilledIfWorking(
    orderId: number,
    fillPrice: number,
    charges: ChargeBreakdownJson,
    placedAtIst: string
  ): Promise<Order | null> {
    const rows = await this.db.update<OrderRecord>(
      "FILL_WORKING_ORDER",
      `
      UPDATE orders
      SET status = $1,
          fill_price = $2,
          charges_json = $3::jsonb,
          total_charges = $4,
          placed_at_ist = $5,
          updated_at = NOW()
      WHERE id = $6 AND status = $7
      RETURNING *
      `,
      [
        OrderStatus.FILLED,
        fillPrice,
        JSON.stringify(charges),
        charges.total,
        placedAtIst,
        orderId,
        OrderStatus.WORKING,
      ]
    );
    return rows.length > 0 ? Order.fromDto(rows[0]) : null;
  }

  async cancelOcoSiblings(
    ocoGroupId: string,
    exceptOrderId: number,
    reason: string
  ): Promise<number> {
    return this.db.execute(
      "CANCEL_OCO_SIBLINGS",
      `
      UPDATE orders
      SET status = $1, reject_reason = $2, updated_at = NOW()
      WHERE oco_group_id = $3 AND id != $4 AND status = $5
      `,
      [OrderStatus.CANCELLED, reason, ocoGroupId, exceptOrderId, OrderStatus.WORKING]
    );
  }

  async deleteByStrategy(strategyId: number): Promise<void> {
    await this.db.execute(
      "DELETE_ORDERS_BY_STRATEGY",
      "DELETE FROM orders WHERE strategy_id = $1",
      [strategyId]
    );
  }

  async countByStrategyStatus(strategyId: number, status: OrderStatus): Promise<number> {
    const rows = await this.db.select<{ cnt: string }>(
      "COUNT_ORDERS_BY_STRATEGY_STATUS",
      "SELECT COUNT(*) AS cnt FROM orders WHERE strategy_id = $1 AND status = $2",
      [strategyId, status]
    );
    return Number(rows[0]?.cnt ?? 0);
  }
}

