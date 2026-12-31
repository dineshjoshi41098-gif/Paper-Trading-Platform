import { OcoRole } from "../../enum/OcoRole";
import { OptionType } from "../../enum/OptionType";
import { OrderSide } from "../../enum/OrderSide";
import { OrderStatus } from "../../enum/OrderStatus";
import { OrderType } from "../../enum/OrderType";
import { UnderlyingSymbol } from "../../enum/UnderlyingSymbol";
import {
  ChargeBreakdownJson,
  OrderRecord,
} from "../../types/infrastructure/repositories/orderRepository";

export interface OrderData {
  id: number;
  strategyId: number;
  userId: number;
  symbol: string;
  underlying: UnderlyingSymbol;
  expiry: string;
  strike: number;
  optionType: OptionType;
  side: OrderSide;
  qty: number;
  lots: number;
  orderType: OrderType;
  limitPrice: number | null;
  restUntilFilled: boolean;
  slPrice: number | null;
  targetPrice: number | null;
  ocoGroupId: string | null;
  ocoRole: OcoRole | null;
  parentOrderId: number | null;
  fillPrice: number | null;
  chargesJson: ChargeBreakdownJson;
  totalCharges: number;
  status: OrderStatus;
  rejectReason: string;
  placedAtIst: string;
  createdAt: Date;
  updatedAt: Date;
  strategyName?: string;
}

export interface CreateOrderProps {
  strategyId: number;
  userId: number;
  symbol: string;
  underlying: UnderlyingSymbol;
  expiry: string;
  strike: number;
  optionType: OptionType;
  side: OrderSide;
  qty: number;
  lots: number;
  orderType: OrderType;
  limitPrice: number | null;
  restUntilFilled: boolean;
  slPrice: number | null;
  targetPrice: number | null;
  ocoGroupId: string | null;
  ocoRole: OcoRole | null;
  parentOrderId: number | null;
  fillPrice: number | null;
  chargesJson: ChargeBreakdownJson;
  totalCharges: number;
  status: OrderStatus;
  rejectReason: string;
  placedAtIst: string;
}

const EMPTY_CHARGES: ChargeBreakdownJson = {
  brokerage: 0,
  stt: 0,
  exchange_txn: 0,
  sebi: 0,
  ipft: 0,
  stamp_duty: 0,
  gst: 0,
  total: 0,
};

export class Order {
  private readonly _id: number;
  private readonly _strategyId: number;
  private readonly _userId: number;
  private readonly _symbol: string;
  private readonly _underlying: UnderlyingSymbol;
  private readonly _expiry: string;
  private readonly _strike: number;
  private readonly _optionType: OptionType;
  private readonly _side: OrderSide;
  private readonly _qty: number;
  private readonly _lots: number;
  private readonly _orderType: OrderType;
  private readonly _limitPrice: number | null;
  private readonly _restUntilFilled: boolean;
  private readonly _slPrice: number | null;
  private readonly _targetPrice: number | null;
  private readonly _ocoGroupId: string | null;
  private readonly _ocoRole: OcoRole | null;
  private readonly _parentOrderId: number | null;
  private readonly _fillPrice: number | null;
  private readonly _chargesJson: ChargeBreakdownJson;
  private readonly _totalCharges: number;
  private readonly _status: OrderStatus;
  private readonly _rejectReason: string;
  private readonly _placedAtIst: string;
  private readonly _createdAt: Date;
  private readonly _updatedAt: Date;
  private readonly _strategyName?: string;

  constructor(data: OrderData) {
    this._id = data.id;
    this._strategyId = data.strategyId;
    this._userId = data.userId;
    this._symbol = data.symbol;
    this._underlying = data.underlying;
    this._expiry = data.expiry;
    this._strike = data.strike;
    this._optionType = data.optionType;
    this._side = data.side;
    this._qty = data.qty;
    this._lots = data.lots;
    this._orderType = data.orderType;
    this._limitPrice = data.limitPrice;
    this._restUntilFilled = data.restUntilFilled;
    this._slPrice = data.slPrice;
    this._targetPrice = data.targetPrice;
    this._ocoGroupId = data.ocoGroupId;
    this._ocoRole = data.ocoRole;
    this._parentOrderId = data.parentOrderId;
    this._fillPrice = data.fillPrice;
    this._chargesJson = data.chargesJson;
    this._totalCharges = data.totalCharges;
    this._status = data.status;
    this._rejectReason = data.rejectReason;
    this._placedAtIst = data.placedAtIst;
    this._createdAt = data.createdAt;
    this._updatedAt = data.updatedAt;
    this._strategyName = data.strategyName;
    this.validate();
  }

  static create(props: CreateOrderProps): Order {
    const now = new Date();
    return new Order({
      id: 0,
      ...props,
      createdAt: now,
      updatedAt: now,
    });
  }

  static emptyCharges(): ChargeBreakdownJson {
    return { ...EMPTY_CHARGES };
  }

  static fromDto(record: OrderRecord): Order {
    return new Order({
      id: record.id,
      strategyId: record.strategy_id,
      userId: record.user_id,
      symbol: record.symbol,
      underlying: record.underlying as UnderlyingSymbol,
      expiry: record.expiry,
      strike: parseFloat(record.strike),
      optionType: record.option_type as OptionType,
      side: record.side as OrderSide,
      qty: record.qty,
      lots: record.lots,
      orderType: record.order_type as OrderType,
      limitPrice: record.limit_price !== null ? parseFloat(record.limit_price) : null,
      restUntilFilled: record.rest_until_filled,
      slPrice: record.sl_price !== null ? parseFloat(record.sl_price) : null,
      targetPrice: record.target_price !== null ? parseFloat(record.target_price) : null,
      ocoGroupId: record.oco_group_id,
      ocoRole: record.oco_role ? (record.oco_role as OcoRole) : null,
      parentOrderId: record.parent_order_id,
      fillPrice: record.fill_price !== null ? parseFloat(record.fill_price) : null,
      chargesJson: record.charges_json || { ...EMPTY_CHARGES },
      totalCharges: parseFloat(record.total_charges),
      status: record.status as OrderStatus,
      rejectReason: record.reject_reason,
      placedAtIst: record.placed_at_ist,
      createdAt: new Date(record.created_at),
      updatedAt: new Date(record.updated_at),
      strategyName: record.strategy_name,
    });
  }

  private toData(): OrderData {
    return {
      id: this._id,
      strategyId: this._strategyId,
      userId: this._userId,
      symbol: this._symbol,
      underlying: this._underlying,
      expiry: this._expiry,
      strike: this._strike,
      optionType: this._optionType,
      side: this._side,
      qty: this._qty,
      lots: this._lots,
      orderType: this._orderType,
      limitPrice: this._limitPrice,
      restUntilFilled: this._restUntilFilled,
      slPrice: this._slPrice,
      targetPrice: this._targetPrice,
      ocoGroupId: this._ocoGroupId,
      ocoRole: this._ocoRole,
      parentOrderId: this._parentOrderId,
      fillPrice: this._fillPrice,
      chargesJson: this._chargesJson,
      totalCharges: this._totalCharges,
      status: this._status,
      rejectReason: this._rejectReason,
      placedAtIst: this._placedAtIst,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
      strategyName: this._strategyName,
    };
  }

  fill(fillPrice: number, charges: ChargeBreakdownJson, placedAtIst: string): Order {
    return new Order({
      ...this.toData(),
      status: OrderStatus.FILLED,
      fillPrice,
      chargesJson: charges,
      totalCharges: charges.total,
      placedAtIst,
      updatedAt: new Date(),
    });
  }

  cancel(reason: string): Order {
    return new Order({
      ...this.toData(),
      status: OrderStatus.CANCELLED,
      rejectReason: reason,
      updatedAt: new Date(),
    });
  }

  private validate(): void {
    if (!this._symbol.trim()) {
      throw new Error("Order symbol is required");
    }
    if (this._qty <= 0 || this._lots <= 0) {
      throw new Error("Order quantity and lots must be positive");
    }
  }

  get id(): number {
    return this._id;
  }
  get strategyId(): number {
    return this._strategyId;
  }
  get userId(): number {
    return this._userId;
  }
  get symbol(): string {
    return this._symbol;
  }
  get underlying(): UnderlyingSymbol {
    return this._underlying;
  }
  get expiry(): string {
    return this._expiry;
  }
  get strike(): number {
    return this._strike;
  }
  get optionType(): OptionType {
    return this._optionType;
  }
  get side(): OrderSide {
    return this._side;
  }
  get qty(): number {
    return this._qty;
  }
  get lots(): number {
    return this._lots;
  }
  get orderType(): OrderType {
    return this._orderType;
  }
  get limitPrice(): number | null {
    return this._limitPrice;
  }
  get restUntilFilled(): boolean {
    return this._restUntilFilled;
  }
  get slPrice(): number | null {
    return this._slPrice;
  }
  get targetPrice(): number | null {
    return this._targetPrice;
  }
  get ocoGroupId(): string | null {
    return this._ocoGroupId;
  }
  get ocoRole(): OcoRole | null {
    return this._ocoRole;
  }
  get parentOrderId(): number | null {
    return this._parentOrderId;
  }
  get fillPrice(): number | null {
    return this._fillPrice;
  }
  get chargesJson(): ChargeBreakdownJson {
    return this._chargesJson;
  }
  get totalCharges(): number {
    return this._totalCharges;
  }
  get status(): OrderStatus {
    return this._status;
  }
  get rejectReason(): string {
    return this._rejectReason;
  }
  get placedAtIst(): string {
    return this._placedAtIst;
  }
  get createdAt(): Date {
    return this._createdAt;
  }
  get updatedAt(): Date {
    return this._updatedAt;
  }
  get strategyName(): string | undefined {
    return this._strategyName;
  }
}

