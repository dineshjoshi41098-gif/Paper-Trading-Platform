import { OptionType } from "../../enum/OptionType";
import { UnderlyingSymbol } from "../../enum/UnderlyingSymbol";
import { PositionRecord } from "../../types/infrastructure/repositories/positionRepository";

export interface PositionData {
  id: number;
  strategyId: number;
  symbol: string;
  underlying: UnderlyingSymbol;
  expiry: string;
  strike: number;
  optionType: OptionType;
  netQty: number;
  avgPrice: number;
  accruedCharges: number;
  updatedAtIst: string;
  updatedAt: Date;
}

export interface CreatePositionProps {
  strategyId: number;
  symbol: string;
  underlying: UnderlyingSymbol;
  expiry: string;
  strike: number;
  optionType: OptionType;
  netQty: number;
  avgPrice: number;
  accruedCharges: number;
  updatedAtIst: string;
}

export class Position {
  private readonly _id: number;
  private readonly _strategyId: number;
  private readonly _symbol: string;
  private readonly _underlying: UnderlyingSymbol;
  private readonly _expiry: string;
  private readonly _strike: number;
  private readonly _optionType: OptionType;
  private readonly _netQty: number;
  private readonly _avgPrice: number;
  private readonly _accruedCharges: number;
  private readonly _updatedAtIst: string;
  private readonly _updatedAt: Date;

  constructor(data: PositionData) {
    this._id = data.id;
    this._strategyId = data.strategyId;
    this._symbol = data.symbol;
    this._underlying = data.underlying;
    this._expiry = data.expiry;
    this._strike = data.strike;
    this._optionType = data.optionType;
    this._netQty = data.netQty;
    this._avgPrice = data.avgPrice;
    this._accruedCharges = data.accruedCharges;
    this._updatedAtIst = data.updatedAtIst;
    this._updatedAt = data.updatedAt;
    this.validate();
  }

  static create(props: CreatePositionProps): Position {
    return new Position({
      id: 0,
      ...props,
      updatedAt: new Date(),
    });
  }

  static fromDto(record: PositionRecord): Position {
    return new Position({
      id: record.id,
      strategyId: record.strategy_id,
      symbol: record.symbol,
      underlying: record.underlying as UnderlyingSymbol,
      expiry: record.expiry,
      strike: parseFloat(record.strike),
      optionType: record.option_type as OptionType,
      netQty: record.net_qty,
      avgPrice: parseFloat(record.avg_price),
      accruedCharges: parseFloat(record.accrued_charges),
      updatedAtIst: record.updated_at_ist,
      updatedAt: new Date(record.updated_at),
    });
  }

  private toData(): PositionData {
    return {
      id: this._id,
      strategyId: this._strategyId,
      symbol: this._symbol,
      underlying: this._underlying,
      expiry: this._expiry,
      strike: this._strike,
      optionType: this._optionType,
      netQty: this._netQty,
      avgPrice: this._avgPrice,
      accruedCharges: this._accruedCharges,
      updatedAtIst: this._updatedAtIst,
      updatedAt: this._updatedAt,
    };
  }

  updateStanding(
    netQty: number,
    avgPrice: number,
    accruedCharges: number,
    updatedAtIst: string
  ): Position {
    return new Position({
      ...this.toData(),
      netQty,
      avgPrice,
      accruedCharges,
      updatedAtIst,
      updatedAt: new Date(),
    });
  }

  private validate(): void {
    if (!this._symbol.trim()) {
      throw new Error("Position symbol is required");
    }
    if (this._avgPrice < 0) {
      throw new Error("Position avgPrice cannot be negative");
    }
  }

  get id(): number {
    return this._id;
  }
  get strategyId(): number {
    return this._strategyId;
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
  get netQty(): number {
    return this._netQty;
  }
  get avgPrice(): number {
    return this._avgPrice;
  }
  get accruedCharges(): number {
    return this._accruedCharges;
  }
  get updatedAtIst(): string {
    return this._updatedAtIst;
  }
  get updatedAt(): Date {
    return this._updatedAt;
  }
}

