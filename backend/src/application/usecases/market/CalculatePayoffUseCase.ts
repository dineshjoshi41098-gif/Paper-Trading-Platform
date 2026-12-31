import { OrderSide } from "../../../domain/enum/OrderSide";
import { UnderlyingSymbol } from "../../../domain/enum/UnderlyingSymbol";
import { UnsupportedUnderlyingException } from "../../../domain/exceptions/MarketErrors";
import { IMarketFeedService } from "../../../domain/interfaces/infrastructure/externalServices/IMarketFeedService";
import { IPositionRepository } from "../../../domain/interfaces/infrastructure/repositories/positionRepository";
import { IStrategyRepository } from "../../../domain/interfaces/infrastructure/repositories/strategyRepository";
import {
  MarginPositionInput,
  PayoffLegInputDomain,
} from "../../../domain/types/application/market";
import { INDEX_SPECS } from "../../../shared/constants/platformRates";
import { computeExpiryDteDays } from "../../../shared/utils/time";
import { CalculatePayoffRequest } from "../../Dto/market/MarketDtos";
import {
  BlackScholesService,
  PayoffAnalysisResult,
} from "../../services/pricing/BlackScholesService";
import { MarginService } from "../../services/pricing/MarginService";

export interface CalculatePayoffResponse extends PayoffAnalysisResult {
  margin_required: number;
  span_margin: number;
  exposure_margin: number;
  lot_size: number;
}

export class CalculatePayoffUseCase {
  constructor(
    private readonly feedService: IMarketFeedService,
    private readonly strategyRepo: IStrategyRepository,
    private readonly positionRepo: IPositionRepository
  ) {}

  async execute(req: CalculatePayoffRequest): Promise<CalculatePayoffResponse> {
    const symUpper = req.underlying.toUpperCase();
    if (!(symUpper in INDEX_SPECS)) {
      throw new UnsupportedUnderlyingException(req.underlying);
    }
    const sym = symUpper as UnderlyingSymbol;
    const snap = this.feedService.getChain(sym);
    const payoffLegs: PayoffLegInputDomain[] = [];
    const marginPositions: MarginPositionInput[] = [];

    if (req.includeOpenPositions && req.strategyId !== null) {
      const strategy = await this.strategyRepo.findByIdAndUser(req.strategyId, req.userId);
      if (strategy !== null) {
        const openPositions = await this.positionRepo.findOpenByStrategyAndUnderlying(
          strategy.id,
          sym
        );
        for (const p of openPositions) {
          const quote = this.feedService.getQuote(sym, p.expiry, p.strike, p.optionType);
          payoffLegs.push({
            symbol: p.symbol,
            optionType: p.optionType,
            strike: p.strike,
            side: p.netQty > 0 ? OrderSide.BUY : OrderSide.SELL,
            qty: Math.abs(p.netQty),
            entryPrice: p.avgPrice,
            dteDays: quote.dteDays,
            ivPct: quote.iv,
          });
          marginPositions.push({
            underlying: sym,
            optionType: p.optionType,
            strike: p.strike,
            netQty: p.netQty,
            avgPrice: p.avgPrice,
            spot: quote.spot,
            dteDays: quote.dteDays,
            ivPct: quote.iv,
          });
        }
      }
    }

    for (const leg of req.legs) {
      const legSym = (leg.underlying in INDEX_SPECS ? leg.underlying : sym) as UnderlyingSymbol;
      const legSpec = INDEX_SPECS[legSym];
      const quote = this.feedService.getQuote(legSym, leg.expiry, leg.strike, leg.optionType);
      const entryP =
        leg.entryPrice !== null && leg.entryPrice > 0 ? leg.entryPrice : quote.ltp;
      const qty = leg.lots * legSpec.lotSize;
      const sqty = leg.side === OrderSide.BUY ? qty : -qty;

      payoffLegs.push({
        symbol: `${legSym}-${leg.strike}-${leg.optionType}`,
        optionType: leg.optionType,
        strike: leg.strike,
        side: leg.side,
        qty,
        entryPrice: entryP,
        dteDays: quote.dteDays > 0 ? quote.dteDays : computeExpiryDteDays(leg.expiry),
        ivPct: quote.iv,
      });
      marginPositions.push({
        underlying: legSym,
        optionType: leg.optionType,
        strike: leg.strike,
        netQty: sqty,
        avgPrice: entryP,
        spot: quote.spot,
        dteDays: quote.dteDays,
        ivPct: quote.iv,
      });
    }

    const analysis = BlackScholesService.computePayoffAnalysis(
      payoffLegs,
      snap.spot,
      req.targetSpot,
      req.daysForward,
      req.ivShiftPct
    );
    const margin = MarginService.estimatePortfolioMargin(marginPositions);

    return {
      ...analysis,
      margin_required: margin.totalMarginRequired,
      span_margin: margin.spanMargin,
      exposure_margin: margin.exposureMargin,
      lot_size: snap.lot_size,
    };
  }
}

