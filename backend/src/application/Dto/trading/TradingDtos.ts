import { OptionType } from "../../../domain/enum/OptionType";
import { OrderSide } from "../../../domain/enum/OrderSide";
import { OrderType } from "../../../domain/enum/OrderType";
import { ProductMode } from "../../../domain/enum/ProductMode";
import { UnderlyingSymbol } from "../../../domain/enum/UnderlyingSymbol";
import { AuthenticationRequiredException } from "../../../domain/exceptions/AuthErrors";
import { OrderLegInput } from "../../../domain/types/application/usecases/trading/tradingTypes";
import { IAuthenticatedRequest } from "../../../shared/types/http";

interface UserScopedRequestData {
  userId: number;
}

export class UserScopedRequest {
  readonly userId: number;

  constructor(data: UserScopedRequestData) {
    this.userId = data.userId;
  }

  static fromReq(req: IAuthenticatedRequest): UserScopedRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    return new UserScopedRequest({ userId: req.user.id });
  }
}

interface CreateStrategyRequestData {
  userId: number;
  name: string;
  productMode: ProductMode;
}

export class CreateStrategyRequest {
  readonly userId: number;
  readonly name: string;
  readonly productMode: ProductMode;

  constructor(data: CreateStrategyRequestData) {
    this.userId = data.userId;
    this.name = data.name;
    this.productMode = data.productMode;
  }

  static fromReq(req: IAuthenticatedRequest): CreateStrategyRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    const body = req.body as Record<string, unknown>;
    const rawMode = String(body.product_mode ?? ProductMode.POSITIONAL).toUpperCase();
    const productMode =
      rawMode === ProductMode.INTRADAY ? ProductMode.INTRADAY : ProductMode.POSITIONAL;
    return new CreateStrategyRequest({
      userId: req.user.id,
      name: String(body.name ?? ""),
      productMode,
    });
  }
}

interface StrategyActionRequestData {
  userId: number;
  strategyId: number;
}

export class StrategyActionRequest {
  readonly userId: number;
  readonly strategyId: number;

  constructor(data: StrategyActionRequestData) {
    this.userId = data.userId;
    this.strategyId = data.strategyId;
  }

  static fromReq(req: IAuthenticatedRequest): StrategyActionRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    return new StrategyActionRequest({
      userId: req.user.id,
      strategyId: Number(req.params.strategyId),
    });
  }
}

interface PlaceBasketRequestData {
  userId: number;
  strategyId: number;
  legs: OrderLegInput[];
}

export class PlaceBasketRequest {
  readonly userId: number;
  readonly strategyId: number;
  readonly legs: OrderLegInput[];

  constructor(data: PlaceBasketRequestData) {
    this.userId = data.userId;
    this.strategyId = data.strategyId;
    this.legs = data.legs;
  }

  static fromReq(req: IAuthenticatedRequest): PlaceBasketRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    const body = req.body as Record<string, unknown>;
    const rawLegs = Array.isArray(body.legs) ? body.legs : [];
    const legs: OrderLegInput[] = rawLegs.map((raw) => {
      const item = raw as Record<string, unknown>;
      return {
        underlying: String(item.underlying ?? UnderlyingSymbol.NIFTY).toUpperCase() as UnderlyingSymbol,
        expiry: String(item.expiry ?? ""),
        strike: Number(item.strike ?? 0),
        optionType: String(item.option_type ?? OptionType.CE).toUpperCase() as OptionType,
        side: String(item.side ?? OrderSide.BUY).toUpperCase() as OrderSide,
        lots: Number(item.lots ?? 1),
        orderType: String(item.order_type ?? OrderType.MARKET).toUpperCase() as OrderType,
        limitPrice:
          item.limit_price !== null && item.limit_price !== undefined
            ? Number(item.limit_price)
            : null,
        restUntilFilled: item.rest_until_filled !== false,
        slPrice:
          item.sl_price !== null && item.sl_price !== undefined
            ? Number(item.sl_price)
            : null,
        targetPrice:
          item.target_price !== null && item.target_price !== undefined
            ? Number(item.target_price)
            : null,
      };
    });

    return new PlaceBasketRequest({
      userId: req.user.id,
      strategyId: Number(req.params.strategyId),
      legs,
    });
  }
}

interface CancelOrderRequestData {
  userId: number;
  orderId: number;
}

export class CancelOrderRequest {
  readonly userId: number;
  readonly orderId: number;

  constructor(data: CancelOrderRequestData) {
    this.userId = data.userId;
    this.orderId = data.orderId;
  }

  static fromReq(req: IAuthenticatedRequest): CancelOrderRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    return new CancelOrderRequest({
      userId: req.user.id,
      orderId: Number(req.params.orderId),
    });
  }
}

interface OptionalStrategyFilterRequestData {
  userId: number;
  strategyId: number | undefined;
}

export class OptionalStrategyFilterRequest {
  readonly userId: number;
  readonly strategyId: number | undefined;

  constructor(data: OptionalStrategyFilterRequestData) {
    this.userId = data.userId;
    this.strategyId = data.strategyId;
  }

  static fromReq(req: IAuthenticatedRequest): OptionalStrategyFilterRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    const rawStrat = req.query.strategy_id;
    const strategyId =
      typeof rawStrat === "string" && rawStrat.trim().length > 0 ? Number(rawStrat) : undefined;
    return new OptionalStrategyFilterRequest({
      userId: req.user.id,
      strategyId: strategyId && !Number.isNaN(strategyId) ? strategyId : undefined,
    });
  }
}

interface SquareOffRequestData {
  userId: number;
  strategyId: number;
  symbol: string | null;
}

export class SquareOffRequest {
  readonly userId: number;
  readonly strategyId: number;
  readonly symbol: string | null;

  constructor(data: SquareOffRequestData) {
    this.userId = data.userId;
    this.strategyId = data.strategyId;
    this.symbol = data.symbol;
  }

  static fromReq(req: IAuthenticatedRequest): SquareOffRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    const body = req.body as Record<string, unknown>;
    return new SquareOffRequest({
      userId: req.user.id,
      strategyId: Number(body.strategy_id),
      symbol: typeof body.symbol === "string" && body.symbol.length > 0 ? body.symbol : null,
    });
  }
}

interface PostDeskMessageRequestData {
  userId: number;
  body: string;
}

export class PostDeskMessageRequest {
  readonly userId: number;
  readonly body: string;

  constructor(data: PostDeskMessageRequestData) {
    this.userId = data.userId;
    this.body = data.body;
  }

  static fromReq(req: IAuthenticatedRequest): PostDeskMessageRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    const payload = req.body as Record<string, unknown>;
    return new PostDeskMessageRequest({
      userId: req.user.id,
      body: String(payload.body ?? ""),
    });
  }
}

