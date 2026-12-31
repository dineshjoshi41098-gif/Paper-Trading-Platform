import { OptionType } from "../../enum/OptionType";
import { UnderlyingSymbol } from "../../enum/UnderlyingSymbol";
import { ClosedTradeRecord } from "../../types/infrastructure/repositories/closedTradeRepository";

export interface ClosedTradeData {
  id: number;
  strategyId: number;
  userId: number;
  symbol: string;
  underlying: UnderlyingSymbol;
  expiry: string;
  strike: number;
  optionType: OptionType;
  qty: number;
  entryPrice: number;
  exitPrice: number;
  grossPnl: number;
  charges: number;
  netPnl: number;
  closedDateIst: string;
  closedAtIst: string;
  createdAt: Date;
}

export interface CreateClosedTradeProps {
  strategyId: number;
  userId: number;
  symbol: string;
  underlying: UnderlyingSymbol;
  expiry: string;
  strike: number;
  optionType: OptionType;
  qty: number;
  entryPrice: number;
  exitPrice: number;
  grossPnl: number;
  charges: number;
  netPnl: number;
  closedDateIst: string;
  closedAtIst: string;
}

export class ClosedTrade {
  private readonly _id: number;
  private readonly _strategyId: number;
  private readonly _userId: number;
  private readonly _symbol: string;
  private readonly _underlying: UnderlyingSymbol;
  private readonly _expiry: string;
  private readonly _strike: number;
  private readonly _optionType: OptionType;
  private readonly _qty: number;
  private readonly _entryPrice: number;
  private readonly _exitPrice: number;
  private readonly _grossPnl: number;
  private readonly _charges: number;
  private readonly _netPnl: number;
  private readonly _closedDateIst: string;
  private readonly _closedAtIst: string;
  private readonly _createdAt: Date;

  constructor(data: ClosedTradeData) {
    this._id = data.id;
    this._strategyId = data.strategyId;
    this._userId = data.userId;
    this._symbol = data.symbol;
    this._underlying = data.underlying;
    this._expiry = data.expiry;
    this._strike = data.strike;
    this._optionType = data.optionType;
    this._qty = data.qty;
    this._entryPrice = data.entryPrice;
    this._exitPrice = data.exitPrice;
    this._grossPnl = data.grossPnl;
    this._charges = data.charges;
    this._netPnl = data.netPnl;
    this._closedDateIst = data.closedDateIst;
    this._closedAtIst = data.closedAtIst;
    this._createdAt = data.createdAt;
    this.validate();
  }

  static create(props: CreateClosedTradeProps): ClosedTrade {
    return new ClosedTrade({
      id: 0,
      ...props,
      createdAt: new Date(),
    });
  }

  static fromDto(record: ClosedTradeRecord): ClosedTrade {
    return new ClosedTrade({
      id: record.id,
      strategyId: record.strategy_id,
      userId: record.user_id,
      symbol: record.symbol,
      underlying: record.underlying as UnderlyingSymbol,
      expiry: record.expiry,
      strike: parseFloat(record.strike),
      optionType: record.option_type as OptionType,
      qty: record.qty,
      entryPrice: parseFloat(record.entry_price),
      exitPrice: parseFloat(record.exit_price),
      grossPnl: parseFloat(record.gross_pnl),
      charges: parseFloat(record.charges),
      netPnl: parseFloat(record.net_pnl),
      closedDateIst: record.closed_date_ist,
      closedAtIst: record.closed_at_ist,
      createdAt: new Date(record.created_at),
    });
  }

  private validate(): void {
    if (this._qty <= 0) {
      throw new Error("ClosedTrade qty must be positive");
    }
    if (!this._symbol.trim()) {
      throw new Error("ClosedTrade symbol is required");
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
  get qty(): number {
    return this._qty;
  }
  get entryPrice(): number {
    return this._entryPrice;
  }
  get exitPrice(): number {
    return this._exitPrice;
  }
  get grossPnl(): number {
    return this._grossPnl;
  }
  get charges(): number {
    return this._charges;
  }
  get netPnl(): number {
    return this._netPnl;
  }
  get closedDateIst(): string {
    return this._closedDateIst;
  }
  get closedAtIst(): string {
    return this._closedAtIst;
  }
  get createdAt(): Date {
    return this._createdAt;
  }
}

