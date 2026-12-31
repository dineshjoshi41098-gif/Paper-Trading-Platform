import { Strategy } from "../../../domain/entities/trading/Strategy";
import { OptionType } from "../../../domain/enum/OptionType";
import { OrderSide } from "../../../domain/enum/OrderSide";
import { OrderType } from "../../../domain/enum/OrderType";
import { UnderlyingSymbol } from "../../../domain/enum/UnderlyingSymbol";
import { StrategyNotFoundException } from "../../../domain/exceptions/TradingErrors";
import { ILoggerService } from "../../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IMarketFeedService } from "../../../domain/interfaces/infrastructure/externalServices/IMarketFeedService";
import { IClosedTradeRepository } from "../../../domain/interfaces/infrastructure/repositories/closedTradeRepository";
import { IOrderRepository } from "../../../domain/interfaces/infrastructure/repositories/orderRepository";
import { IPositionRepository } from "../../../domain/interfaces/infrastructure/repositories/positionRepository";
import { IStrategyRepository } from "../../../domain/interfaces/infrastructure/repositories/strategyRepository";
import { StrategySummaryOutput } from "../../../domain/types/application/usecases/trading/tradingTypes";
import { DEFAULT_INITIAL_CAPITAL } from "../../../shared/constants/platformRates";
import { generateShortHex } from "../../../shared/utils/crypto";
import { formatIstTimestamp } from "../../../shared/utils/time";
import {
  CreateStrategyRequest,
  StrategyActionRequest,
  UserScopedRequest,
} from "../../Dto/trading/TradingDtos";
import {
  BasketExecutionResult,
  OrderExecutionService,
} from "../../services/trading/OrderExecutionService";

export class ListStrategiesUseCase {
  constructor(
    private readonly strategyRepo: IStrategyRepository,
    private readonly executionService: OrderExecutionService
  ) {}

  async execute(req: UserScopedRequest): Promise<{ strategies: StrategySummaryOutput[] }> {
    const strategies = await this.strategyRepo.findAllByUser(req.userId);
    const summaries = await Promise.all(
      strategies.map((s) => this.executionService.computeStrategySummary(s))
    );
    return { strategies: summaries };
  }
}

export class CreateStrategyUseCase {
  constructor(
    private readonly strategyRepo: IStrategyRepository,
    private readonly executionService: OrderExecutionService,
    private readonly logger: ILoggerService
  ) {}

  async execute(req: CreateStrategyRequest): Promise<{ strategy: StrategySummaryOutput }> {
    this.logger.info("CreateStrategyUseCase started", { userId: req.userId });
    const cleanName = req.name.trim();
    const slugBase = cleanName.toLowerCase().replace(/\s+/g, "-").slice(0, 20);
    const slug = `u${req.userId}-${slugBase}-${generateShortHex(3)}`;

    const created = await this.strategyRepo.create(
      Strategy.create({
        userId: req.userId,
        name: cleanName,
        slug,
        productMode: req.productMode,
        initialCapital: DEFAULT_INITIAL_CAPITAL,
        createdAtIst: formatIstTimestamp(new Date()),
      })
    );
    const summary = await this.executionService.computeStrategySummary(created);
    this.logger.info("CreateStrategyUseCase completed", { strategyId: created.id });
    return { strategy: summary };
  }
}

export class TryTestTradeUseCase {
  constructor(
    private readonly strategyRepo: IStrategyRepository,
    private readonly feedService: IMarketFeedService,
    private readonly executionService: OrderExecutionService,
    private readonly logger: ILoggerService
  ) {}

  async execute(req: StrategyActionRequest): Promise<{
    ok: boolean;
    buy: BasketExecutionResult;
    sell: BasketExecutionResult;
    symbol: string;
  }> {
    this.logger.info("TryTestTradeUseCase started", {
      userId: req.userId,
      strategyId: req.strategyId,
    });
    const strategy = await this.strategyRepo.findByIdAndUser(req.strategyId, req.userId);
    if (strategy === null) {
      throw new StrategyNotFoundException();
    }

    const snap = this.feedService.getChain(UnderlyingSymbol.NIFTY);
    const atm = Math.round(snap.spot / snap.strike_step) * snap.strike_step;

    const buyRes = await this.executionService.executeOrdersBasket(strategy, req.userId, [
      {
        underlying: UnderlyingSymbol.NIFTY,
        expiry: snap.selected_expiry,
        strike: atm,
        optionType: OptionType.CE,
        side: OrderSide.BUY,
        lots: 1,
        orderType: OrderType.MARKET,
        limitPrice: null,
        restUntilFilled: true,
        slPrice: null,
        targetPrice: null,
      },
    ]);

    const sellRes = await this.executionService.executeOrdersBasket(strategy, req.userId, [
      {
        underlying: UnderlyingSymbol.NIFTY,
        expiry: snap.selected_expiry,
        strike: atm,
        optionType: OptionType.CE,
        side: OrderSide.SELL,
        lots: 1,
        orderType: OrderType.MARKET,
        limitPrice: null,
        restUntilFilled: true,
        slPrice: null,
        targetPrice: null,
      },
    ]);

    return {
      ok: true,
      buy: buyRes,
      sell: sellRes,
      symbol: `NIFTY ${Math.round(atm)} CE`,
    };
  }
}

export class ResetStrategyUseCase {
  constructor(
    private readonly strategyRepo: IStrategyRepository,
    private readonly positionRepo: IPositionRepository,
    private readonly orderRepo: IOrderRepository,
    private readonly closedTradeRepo: IClosedTradeRepository,
    private readonly executionService: OrderExecutionService,
    private readonly logger: ILoggerService
  ) {}

  async execute(
    req: StrategyActionRequest
  ): Promise<{ ok: boolean; strategy: StrategySummaryOutput }> {
    this.logger.info("ResetStrategyUseCase started", {
      userId: req.userId,
      strategyId: req.strategyId,
    });
    const strategy = await this.strategyRepo.findByIdAndUser(req.strategyId, req.userId);
    if (strategy === null) {
      throw new StrategyNotFoundException();
    }

    await this.positionRepo.deleteByStrategy(strategy.id);
    await this.orderRepo.deleteByStrategy(strategy.id);
    await this.closedTradeRepo.deleteByStrategy(strategy.id);

    const summary = await this.executionService.computeStrategySummary(strategy);
    return { ok: true, strategy: summary };
  }
}

