import { OptionType } from "../../../domain/enum/OptionType";
import { OrderSide } from "../../../domain/enum/OrderSide";
import { UnderlyingSymbol } from "../../../domain/enum/UnderlyingSymbol";
import { AuthenticationRequiredException } from "../../../domain/exceptions/AuthErrors";
import { IAuthenticatedRequest } from "../../../shared/types/http";

interface GetOptionChainRequestData {
  underlying: string;
  expiry: string | undefined;
}

export class GetOptionChainRequest {
  readonly underlying: string;
  readonly expiry: string | undefined;

  constructor(data: GetOptionChainRequestData) {
    this.underlying = data.underlying;
    this.expiry = data.expiry;
  }

  static fromReq(req: IAuthenticatedRequest): GetOptionChainRequest {
    const underlying =
      typeof req.query.underlying === "string" ? req.query.underlying : UnderlyingSymbol.NIFTY;
    const expiry =
      typeof req.query.expiry === "string" && req.query.expiry.length > 0
        ? req.query.expiry
        : undefined;
    return new GetOptionChainRequest({ underlying, expiry });
  }
}

export interface PayoffLegDtoInput {
  underlying: string;
  expiry: string;
  strike: number;
  optionType: OptionType;
  side: OrderSide;
  lots: number;
  entryPrice: number | null;
}

interface CalculatePayoffRequestData {
  userId: number;
  underlying: string;
  legs: PayoffLegDtoInput[];
  strategyId: number | null;
  includeOpenPositions: boolean;
  targetSpot: number | null;
  daysForward: number;
  ivShiftPct: number;
}

export class CalculatePayoffRequest {
  readonly userId: number;
  readonly underlying: string;
  readonly legs: PayoffLegDtoInput[];
  readonly strategyId: number | null;
  readonly includeOpenPositions: boolean;
  readonly targetSpot: number | null;
  readonly daysForward: number;
  readonly ivShiftPct: number;

  constructor(data: CalculatePayoffRequestData) {
    this.userId = data.userId;
    this.underlying = data.underlying;
    this.legs = data.legs;
    this.strategyId = data.strategyId;
    this.includeOpenPositions = data.includeOpenPositions;
    this.targetSpot = data.targetSpot;
    this.daysForward = data.daysForward;
    this.ivShiftPct = data.ivShiftPct;
  }

  static fromReq(req: IAuthenticatedRequest): CalculatePayoffRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    const body = req.body as Record<string, unknown>;
    const rawLegs = Array.isArray(body.legs) ? body.legs : [];
    const legs: PayoffLegDtoInput[] = rawLegs.map((raw) => {
      const item = raw as Record<string, unknown>;
      return {
        underlying: String(item.underlying ?? UnderlyingSymbol.NIFTY).toUpperCase(),
        expiry: String(item.expiry ?? ""),
        strike: Number(item.strike ?? 0),
        optionType: String(item.option_type ?? OptionType.CE).toUpperCase() as OptionType,
        side: String(item.side ?? OrderSide.BUY).toUpperCase() as OrderSide,
        lots: Number(item.lots ?? 1),
        entryPrice:
          item.entry_price !== null && item.entry_price !== undefined
            ? Number(item.entry_price)
            : null,
      };
    });

    return new CalculatePayoffRequest({
      userId: req.user.id,
      underlying: String(body.underlying ?? UnderlyingSymbol.NIFTY).toUpperCase(),
      legs,
      strategyId:
        body.strategy_id !== null && body.strategy_id !== undefined
          ? Number(body.strategy_id)
          : null,
      includeOpenPositions: body.include_open_positions !== false,
      targetSpot:
        body.target_spot !== null && body.target_spot !== undefined
          ? Number(body.target_spot)
          : null,
      daysForward: body.days_forward !== undefined ? Number(body.days_forward) : 1.0,
      ivShiftPct: body.iv_shift_pct !== undefined ? Number(body.iv_shift_pct) : 0.0,
    });
  }
}

interface SetPracticeModeRequestData {
  enabled: boolean;
}

export class SetPracticeModeRequest {
  readonly enabled: boolean;

  constructor(data: SetPracticeModeRequestData) {
    this.enabled = data.enabled;
  }

  static fromReq(req: IAuthenticatedRequest): SetPracticeModeRequest {
    const body = req.body as Record<string, unknown>;
    return new SetPracticeModeRequest({ enabled: Boolean(body.enabled) });
  }
}

