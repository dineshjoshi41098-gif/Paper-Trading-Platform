import { DeskMessage } from "../../../domain/entities/trading/DeskMessage";
import { Order } from "../../../domain/entities/trading/Order";
import { OrderDtoOutput } from "../../../domain/types/application/usecases/trading/tradingTypes";

export interface DeskMessageDtoOutput {
  id: number;
  user_id: number;
  sender: string;
  title: string;
  body: string;
  created_at_ist: string;
  is_read: boolean;
}

export class OrderMapper {
  static toDto(order: Order): OrderDtoOutput {
    return {
      id: order.id,
      strategy_id: order.strategyId,
      strategy_name: order.strategyName,
      user_id: order.userId,
      symbol: order.symbol,
      underlying: order.underlying,
      expiry: order.expiry,
      strike: order.strike,
      option_type: order.optionType,
      side: order.side,
      qty: order.qty,
      lots: order.lots,
      order_type: order.orderType,
      limit_price: order.limitPrice,
      rest_until_filled: order.restUntilFilled,
      sl_price: order.slPrice,
      target_price: order.targetPrice,
      oco_group_id: order.ocoGroupId,
      oco_role: order.ocoRole,
      parent_order_id: order.parentOrderId,
      fill_price: order.fillPrice,
      charges_json: order.chargesJson,
      total_charges: order.totalCharges,
      status: order.status,
      reject_reason: order.rejectReason,
      placed_at_ist: order.placedAtIst,
    };
  }

  static toDeskMessageDto(msg: DeskMessage): DeskMessageDtoOutput {
    return {
      id: msg.id,
      user_id: msg.userId,
      sender: msg.sender,
      title: msg.title,
      body: msg.body,
      created_at_ist: msg.createdAtIst,
      is_read: msg.isRead,
    };
  }
}

