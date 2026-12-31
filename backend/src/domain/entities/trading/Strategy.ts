import { ProductMode } from "../../enum/ProductMode";
import { StrategyRecord } from "../../types/infrastructure/repositories/strategyRepository";

export interface StrategyData {
  id: number;
  userId: number;
  name: string;
  slug: string;
  productMode: ProductMode;
  initialCapital: number;
  createdAtIst: string;
  createdAt: Date;
}

export interface CreateStrategyProps {
  userId: number;
  name: string;
  slug: string;
  productMode: ProductMode;
  initialCapital: number;
  createdAtIst: string;
}

export class Strategy {
  private readonly _id: number;
  private readonly _userId: number;
  private readonly _name: string;
  private readonly _slug: string;
  private readonly _productMode: ProductMode;
  private readonly _initialCapital: number;
  private readonly _createdAtIst: string;
  private readonly _createdAt: Date;

  constructor(data: StrategyData) {
    this._id = data.id;
    this._userId = data.userId;
    this._name = data.name;
    this._slug = data.slug;
    this._productMode = data.productMode;
    this._initialCapital = data.initialCapital;
    this._createdAtIst = data.createdAtIst;
    this._createdAt = data.createdAt;
    this.validate();
  }

  static create(props: CreateStrategyProps): Strategy {
    return new Strategy({
      id: 0,
      userId: props.userId,
      name: props.name.trim(),
      slug: props.slug,
      productMode: props.productMode,
      initialCapital: props.initialCapital,
      createdAtIst: props.createdAtIst,
      createdAt: new Date(),
    });
  }

  static fromDto(record: StrategyRecord): Strategy {
    const mode =
      record.product_mode.toUpperCase() === ProductMode.INTRADAY
        ? ProductMode.INTRADAY
        : ProductMode.POSITIONAL;
    return new Strategy({
      id: record.id,
      userId: record.user_id,
      name: record.name,
      slug: record.slug,
      productMode: mode,
      initialCapital: parseFloat(record.initial_capital),
      createdAtIst: record.created_at_ist,
      createdAt: new Date(record.created_at),
    });
  }

  private validate(): void {
    if (this._userId <= 0) {
      throw new Error("Strategy userId must be positive");
    }
    if (!this._name.trim()) {
      throw new Error("Strategy name is required");
    }
    if (this._initialCapital <= 0) {
      throw new Error("Initial capital must be positive");
    }
  }

  get id(): number {
    return this._id;
  }
  get userId(): number {
    return this._userId;
  }
  get name(): string {
    return this._name;
  }
  get slug(): string {
    return this._slug;
  }
  get productMode(): ProductMode {
    return this._productMode;
  }
  get initialCapital(): number {
    return this._initialCapital;
  }
  get createdAtIst(): string {
    return this._createdAtIst;
  }
  get createdAt(): Date {
    return this._createdAt;
  }
}

