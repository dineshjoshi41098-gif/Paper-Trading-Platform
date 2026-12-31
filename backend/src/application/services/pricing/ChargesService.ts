import { OptionType } from "../../../domain/enum/OptionType";
import { OrderSide } from "../../../domain/enum/OrderSide";
import { ChargeBreakdownJson } from "../../../domain/types/infrastructure/repositories/orderRepository";
import { computeIndianFnoCharges } from "../../../shared/utils/tradingMath";

export class ChargesService {
  static calculateIndianFnoCharges(
    side: OrderSide,
    optionType: OptionType,
    qty: number,
    price: number
  ): ChargeBreakdownJson {
    return computeIndianFnoCharges(side, optionType, qty, price);
  }
}
