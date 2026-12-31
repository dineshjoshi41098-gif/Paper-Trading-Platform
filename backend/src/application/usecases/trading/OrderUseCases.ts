import { OrderSide } from "../../../domain/enum/OrderSide";
import { OrderType } from "../../../domain/enum/OrderType";
import {
  OrderNotFoundException,
  OrderStateConflictException,
  PositionNotFoundException,
  StrategyNotFoundException,
} from "../../../domain/exceptions/TradingErrors";
import { ILoggerService } from "../../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IMarketFeedService } from "../../../domain/interfaces/infrastructure/externalServices/IMarketFeedService";
import { IOrderRepository } from "../../../domain/interfaces/infrastructure/repositories/orderRepository";
import { IPositionRepository } from "../../../domain/interfaces/infrastructure/repositories/positionRepository";
import { IStrategyRepository } from "../../../domain/interfaces/infrastructure/repositories/strategyRepository";
import {
  ExecutedOrderItemOutput,
  OrderDtoOutput,
  OrderLegInput,
  StrategySummaryOutput,
} from "../../../domain/types/application/usecases/trading/tradingTypes";
import { RECENT_ORDERS_LIMIT } from "../../../shared/constants/platformRates";
import {
  CancelOrderRequest,
  OptionalStrategyFilterRequest,
  PlaceBasketRequest,
  SquareOffRequest,
} from "../../Dto/trading/TradingDtos";
import { OrderMapper } from "../../mappers/trading/OrderMapper";
import { OrderExecutionService } from "../../services/trading/OrderExecutionService";

export class PlaceOrdersUseCase {
  constructor(
    private readonly strategyRepo: IStrategyRepository,
    private readonly executionService: OrderExecutionService,
    private readonly logger: ILoggerService
  ) {}

  async execute(req: PlaceBasketRequest): Promise<{
    ok: boolean;
    orders: ExecutedOrderItemOutput[];
    strategy: StrategySummaryOutput;
  }> {
    this.logger.info("PlaceOrdersUseCase started", {
      userId: req.userId,
      strategyId: req.strategyId,
      legsCount: req.legs.length,
    });
    const strategy = await this.strategyRepo.findByIdAndUser(req.strategyId, req.userId);
    if (strategy === null) {
      throw new StrategyNotFoundException();
    }

    const res = await this.executionService.executeOrdersBasket(strategy, req.userId, req.legs);
    const summary = await this.executionService.computeStrategySummary(strategy);

    this.logger.info("PlaceOrdersUseCase completed", {
      strategyId: strategy.id,
      ordersPlaced: res.orders.length,
    });
    return {
      ok: res.ok,
      orders: res.orders,
      strategy: summary,
    };
  }
}

export class CancelOrderUseCase {
  constructor(
    private readonly orderRepo: IOrderRepository,
    private readonly logger: ILoggerService
  ) {}

  async execute(req: CancelOrderRequest): Promise<{ ok: boolean }> {
    this.logger.info("CancelOrderUseCase started", {
      userId: req.userId,
      orderId: req.orderId,
    });

    const existing = await this.orderRepo.findByIdAndUser(req.orderId, req.userId);
    if (existing === null) {
      throw new OrderNotFoundException();
    }

    const cancelled = await this.orderRepo.cancelWorkingOrder(
      req.orderId,
      req.userId,
      "Cancelled by trader"
    );
    if (cancelled === null) {
      throw new OrderStateConflictException("Only working orders can be cancelled");
    }

    this.logger.info("CancelOrderUseCase completed", { orderId: req.orderId });
    return { ok: true };
  }
}

export class ListPositionsUseCase {
  constructor(
    private readonly strategyRepo: IStrategyRepository,
    private readonly orderRepo: IOrderRepository,
    private readonly executionService: OrderExecutionService
  ) {}

  async execute(req: OptionalStrategyFilterRequest): Promise<{
    summary: {
      open_pnl: number;
      booked_today: number;
      open_legs: number;
      pending_orders: number;
    };
    books: StrategySummaryOutput[];
    pending_orders: OrderDtoOutput[];
    recent_orders: OrderDtoOutput[];
  }> {
    let strategies;
    if (req.strategyId !== undefined) {
      const one = await this.strategyRepo.findByIdAndUser(req.strategyId, req.userId);
      if (one === null) {
        throw new StrategyNotFoundException();
      }
      strategies = [one];
    } else {
      strategies = await this.strategyRepo.findAllByUser(req.userId);
    }

    const books = await Promise.all(
      strategies.map((s) => this.executionService.computeStrategySummary(s))
    );

    const totalOpenPnl = Math.round(books.reduce((acc, b) => acc + b.open_pnl, 0) * 100) / 100;
    const totalBookedToday =
      Math.round(books.reduce((acc, b) => acc + (b.day_pnl - b.open_pnl), 0) * 100) / 100;
    const totalOpenLegs = books.reduce((acc, b) => acc + b.open_legs_count, 0);

    const workingOrders = await this.orderRepo.findWorkingByUser(req.userId, req.strategyId);
    const recentOrders = await this.orderRepo.findRecentByUser(
      req.userId,
      RECENT_ORDERS_LIMIT,
      req.strategyId
    );

    return {
      summary: {
        open_pnl: totalOpenPnl,
        booked_today: totalBookedToday,
        open_legs: totalOpenLegs,
        pending_orders: workingOrders.length,
      },
      books,
      pending_orders: workingOrders.map(OrderMapper.toDto),
      recent_orders: recentOrders.map(OrderMapper.toDto),
    };
  }
}

export class SquareOffUseCase {
  constructor(
    private readonly strategyRepo: IStrategyRepository,
    private readonly positionRepo: IPositionRepository,
    private readonly feedService: IMarketFeedService,
    private readonly executionService: OrderExecutionService,
    private readonly logger: ILoggerService
  ) {}

  async execute(
    req: SquareOffRequest
  ): Promise<{ ok: boolean; strategy: StrategySummaryOutput }> {
    this.logger.info("SquareOffUseCase started", {
      userId: req.userId,
      strategyId: req.strategyId,
      symbol: req.symbol,
    });

    const strategy = await this.strategyRepo.findByIdAndUser(req.strategyId, req.userId);
    if (strategy === null) {
      throw new StrategyNotFoundException();
    }

    const positions = req.symbol
      ? await this.positionRepo.findOpenByStrategyAndSymbol(strategy.id, req.symbol)
      : await this.positionRepo.findOpenByStrategy(strategy.id);

    if (positions.length === 0) {
      throw new PositionNotFoundException();
    }

    const exitItems: OrderLegInput[] = positions.map((p) => {
      const chain = this.feedService.getChain(p.underlying, p.expiry);
      const lots = Math.max(1, Math.floor(Math.abs(p.netQty) / chain.lot_size));
      return {
        underlying: p.underlying,
        expiry: p.expiry,
        strike: p.strike,
        optionType: p.optionType,
        side: p.netQty > 0 ? OrderSide.SELL : OrderSide.BUY,
        lots,
        orderType: OrderType.MARKET,
        limitPrice: null,
        restUntilFilled: true,
        slPrice: null,
        targetPrice: null,
      };
    });

    await this.executionService.executeOrdersBasket(strategy, req.userId, exitItems);
    const summary = await this.executionService.computeStrategySummary(strategy);

    this.logger.info("SquareOffUseCase completed", { strategyId: strategy.id });
    return { ok: true, strategy: summary };
  }
}

