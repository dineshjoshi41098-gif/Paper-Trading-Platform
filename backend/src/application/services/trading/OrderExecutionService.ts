import { ClosedTrade } from "../../../domain/entities/trading/ClosedTrade";
import { Order } from "../../../domain/entities/trading/Order";
import { Position } from "../../../domain/entities/trading/Position";
import { Strategy } from "../../../domain/entities/trading/Strategy";
import { OcoRole } from "../../../domain/enum/OcoRole";
import { OptionType } from "../../../domain/enum/OptionType";
import { OrderSide } from "../../../domain/enum/OrderSide";
import { OrderStatus } from "../../../domain/enum/OrderStatus";
import { OrderType } from "../../../domain/enum/OrderType";
import { UnderlyingSymbol } from "../../../domain/enum/UnderlyingSymbol";
import { OrderRejectedException } from "../../../domain/exceptions/TradingErrors";
import { IMarketFeedService } from "../../../domain/interfaces/infrastructure/externalServices/IMarketFeedService";
import { IAppSettingsRepository } from "../../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import { IClosedTradeRepository } from "../../../domain/interfaces/infrastructure/repositories/closedTradeRepository";
import { IOrderRepository } from "../../../domain/interfaces/infrastructure/repositories/orderRepository";
import { IPositionRepository } from "../../../domain/interfaces/infrastructure/repositories/positionRepository";
import {
  EnrichedPositionSummary,
  ExecutedOrderItemOutput,
  OrderLegInput,
  StrategySummaryOutput,
} from "../../../domain/types/application/usecases/trading/tradingTypes";
import { MarginPositionInput } from "../../../domain/types/application/market";
import {
  INDEX_SPECS,
  MAX_ORDER_LOTS,
  MIN_ORDER_LOTS,
  PRACTICE_MODE_SETTING_KEY,
  QUOTE_STALENESS_SECONDS,
} from "../../../shared/constants/platformRates";
import { generateShortHex } from "../../../shared/utils/crypto";
import { formatIstDate, formatIstTimestamp, isMarketOpenIst } from "../../../shared/utils/time";
import { buildCanonicalContractSymbol } from "../../../shared/utils/tradingMath";
import { ChargesService } from "../pricing/ChargesService";
import { MarginService } from "../pricing/MarginService";

export interface BasketExecutionResult {
  ok: boolean;
  orders: ExecutedOrderItemOutput[];
  error?: string;
}

interface ResolvedLeg {
  item: OrderLegInput;
  canonical: string;
  qty: number;
  ltp: number;
  iv: number;
  dteDays: number;
  spot: number;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function round4(val: number): number {
  return Math.round(val * 10000) / 10000;
}

export class OrderExecutionService {
  constructor(
    private readonly orderRepo: IOrderRepository,
    private readonly positionRepo: IPositionRepository,
    private readonly closedTradeRepo: IClosedTradeRepository,
    private readonly settingsRepo: IAppSettingsRepository,
    private readonly feedService: IMarketFeedService
  ) {}

  static formatCanonicalSymbol(
    underlying: UnderlyingSymbol,
    expiry: string,
    strike: number,
    optionType: OptionType
  ): string {
    return buildCanonicalContractSymbol(underlying, expiry, strike, optionType);
  }

  async isPracticeMode(): Promise<boolean> {
    const val = await this.settingsRepo.getValue(PRACTICE_MODE_SETTING_KEY);
    return (val ?? "on") === "on";
  }

  async computeStrategySummary(strategy: Strategy): Promise<StrategySummaryOutput> {
    const totals = await this.closedTradeRepo.sumByStrategy(strategy.id);
    const todayStr = formatIstDate(new Date());
    const bookedToday = await this.closedTradeRepo.sumNetPnlByStrategyAndDate(
      strategy.id,
      todayStr
    );
    const openPositions = await this.positionRepo.findOpenByStrategy(strategy.id);

    let openPnl = 0;
    let netPremium = 0;
    const marginInputs: MarginPositionInput[] = [];
    const enrichedPositions: EnrichedPositionSummary[] = [];

    for (const pos of openPositions) {
      const quote = this.feedService.getQuote(
        pos.underlying,
        pos.expiry,
        pos.strike,
        pos.optionType
      );
      const pnl = round2((quote.ltp - pos.avgPrice) * pos.netQty);
      openPnl += pnl;
      netPremium += -pos.avgPrice * pos.netQty;

      marginInputs.push({
        underlying: pos.underlying,
        optionType: pos.optionType,
        strike: pos.strike,
        netQty: pos.netQty,
        avgPrice: pos.avgPrice,
        spot: quote.spot,
        dteDays: quote.dteDays,
        ivPct: quote.iv,
      });

      enrichedPositions.push({
        id: pos.id,
        strategy_id: strategy.id,
        symbol: pos.symbol,
        underlying: pos.underlying,
        expiry: pos.expiry,
        strike: pos.strike,
        option_type: pos.optionType,
        net_qty: pos.netQty,
        avg_price: round2(pos.avgPrice),
        ltp: round2(quote.ltp),
        open_pnl: pnl,
        accrued_charges: round2(pos.accruedCharges),
        iv: round2(quote.iv),
        dte_days: round2(quote.dteDays),
      });
    }

    const marginSummary = MarginService.estimatePortfolioMargin(marginInputs);
    const equity = round2(strategy.initialCapital + totals.bookedAll);
    const marginUsed = marginSummary.totalMarginRequired;
    const freeMargin = round2(equity - marginUsed);
    const marginPct = round2((marginUsed / Math.max(equity, 1.0)) * 100.0);
    const workingCount = await this.orderRepo.findWorkingByStrategyCount(strategy.id);
    const lastTradeAt = await this.orderRepo.findLastPlacedAtByStrategy(strategy.id);

    return {
      id: strategy.id,
      name: strategy.name,
      slug: strategy.slug,
      product_mode: strategy.productMode,
      initial_capital: strategy.initialCapital,
      balance: equity,
      booked_pnl: round2(totals.bookedAll),
      open_pnl: round2(openPnl),
      net_pnl: round2(totals.bookedAll + openPnl),
      day_pnl: round2(bookedToday + openPnl),
      return_pct: round2(((totals.bookedAll + openPnl) / Math.max(strategy.initialCapital, 1.0)) * 100.0),
      open_legs_count: enrichedPositions.length,
      working_orders_count: workingCount,
      net_premium: round2(netPremium),
      margin_used: marginUsed,
      span_margin: marginSummary.spanMargin,
      exposure_margin: marginSummary.exposureMargin,
      free_margin: freeMargin,
      margin_pct: marginPct,
      last_trade_at: lastTradeAt ?? "No trades yet",
      positions: enrichedPositions,
    };
  }

  private async recordRejectedOrder(
    strategyId: number,
    userId: number,
    item: OrderLegInput,
    lotSize: number,
    reason: string
  ): Promise<number> {
    const symbol = OrderExecutionService.formatCanonicalSymbol(
      item.underlying,
      item.expiry,
      item.strike,
      item.optionType
    );
    const created = await this.orderRepo.create(
      Order.create({
        strategyId,
        userId,
        symbol,
        underlying: item.underlying,
        expiry: item.expiry,
        strike: item.strike,
        optionType: item.optionType,
        side: item.side,
        qty: item.lots * lotSize,
        lots: item.lots,
        orderType: item.orderType,
        limitPrice: item.limitPrice,
        restUntilFilled: item.restUntilFilled,
        slPrice: item.slPrice,
        targetPrice: item.targetPrice,
        ocoGroupId: null,
        ocoRole: null,
        parentOrderId: null,
        fillPrice: null,
        chargesJson: Order.emptyCharges(),
        totalCharges: 0,
        status: OrderStatus.REJECTED,
        rejectReason: reason,
        placedAtIst: formatIstTimestamp(new Date()),
      })
    );
    return created.id;
  }

  async applyFillToPositions(
    strategyId: number,
    userId: number,
    symbol: string,
    underlying: UnderlyingSymbol,
    expiry: string,
    strike: number,
    optionType: OptionType,
    side: OrderSide,
    qty: number,
    fillPrice: number,
    orderCharges: number,
    tsIst: string
  ): Promise<void> {
    const signedFill = side === OrderSide.BUY ? qty : -qty;
    const existing = await this.positionRepo.findByStrategyAndSymbol(strategyId, symbol);

    if (existing === null || existing.netQty === 0) {
      if (existing === null) {
        await this.positionRepo.create(
          Position.create({
            strategyId,
            symbol,
            underlying,
            expiry,
            strike,
            optionType,
            netQty: signedFill,
            avgPrice: fillPrice,
            accruedCharges: orderCharges,
            updatedAtIst: tsIst,
          })
        );
      } else {
        await this.positionRepo.updateStanding(
          existing.id,
          signedFill,
          fillPrice,
          orderCharges,
          tsIst
        );
      }
      return;
    }

    const curQty = existing.netQty;
    const curAvg = existing.avgPrice;
    const curAccrued = existing.accruedCharges;

    if ((curQty > 0 && signedFill > 0) || (curQty < 0 && signedFill < 0)) {
      const newQty = curQty + signedFill;
      const newAvg = (Math.abs(curQty) * curAvg + Math.abs(signedFill) * fillPrice) / Math.abs(newQty);
      await this.positionRepo.updateStanding(
        existing.id,
        newQty,
        round4(newAvg),
        round2(curAccrued + orderCharges),
        tsIst
      );
      return;
    }

    const closedAbs = Math.min(Math.abs(curQty), Math.abs(signedFill));
    const directionSign = curQty > 0 ? 1 : -1;
    const grossPnl = (fillPrice - curAvg) * closedAbs * directionSign;

    const entryChargeShare = curAccrued * (closedAbs / Math.abs(curQty));
    const exitChargeShare = orderCharges * (closedAbs / Math.abs(signedFill));
    const tripCharges = round2(entryChargeShare + exitChargeShare);
    const netPnl = round2(grossPnl - tripCharges);
    const closedDate = formatIstDate(new Date());

    await this.closedTradeRepo.create(
      ClosedTrade.create({
        strategyId,
        userId,
        symbol,
        underlying,
        expiry,
        strike,
        optionType,
        qty: closedAbs,
        entryPrice: round2(curAvg),
        exitPrice: round2(fillPrice),
        grossPnl: round2(grossPnl),
        charges: tripCharges,
        netPnl,
        closedDateIst: closedDate,
        closedAtIst: tsIst,
      })
    );

    const newQty = curQty + signedFill;
    if (newQty === 0) {
      await this.positionRepo.deleteById(existing.id);
    } else if ((curQty > 0 && newQty > 0) || (curQty < 0 && newQty < 0)) {
      const remAccrued = Math.max(0.0, curAccrued - entryChargeShare);
      await this.positionRepo.updateStanding(
        existing.id,
        newQty,
        curAvg,
        round2(remAccrued),
        tsIst
      );
    } else {
      const remExitCharges = Math.max(0.0, orderCharges - exitChargeShare);
      await this.positionRepo.updateStanding(
        existing.id,
        newQty,
        fillPrice,
        round2(remExitCharges),
        tsIst
      );
    }
  }

  async executeOrdersBasket(
    strategy: Strategy,
    userId: number,
    items: OrderLegInput[]
  ): Promise<BasketExecutionResult> {
    if (items.length === 0) {
      throw new OrderRejectedException("Basket is empty");
    }

    const practice = await this.isPracticeMode();
    const tsIst = formatIstTimestamp(new Date());

    if (!practice && !isMarketOpenIst()) {
      for (const item of items) {
        const spec = INDEX_SPECS[item.underlying];
        await this.recordRejectedOrder(
          strategy.id,
          userId,
          item,
          spec.lotSize,
          "Market closed (09:15–15:30 IST). Enable 24/7 Practice Mode to test anytime."
        );
      }
      throw new OrderRejectedException(
        "Market is closed (09:15–15:30 IST). Enable 24/7 Practice Mode in the header to practice after hours."
      );
    }

    const resolvedLegs: ResolvedLeg[] = [];
    for (const item of items) {
      const spec = INDEX_SPECS[item.underlying];
      if (!spec) {
        throw new OrderRejectedException(`Unsupported underlying ${item.underlying}`);
      }
      if (item.lots < MIN_ORDER_LOTS || item.lots > MAX_ORDER_LOTS) {
        throw new OrderRejectedException(
          `Lots must be between ${MIN_ORDER_LOTS} and ${MAX_ORDER_LOTS}.`
        );
      }

      const quote = this.feedService.getQuote(
        item.underlying,
        item.expiry,
        item.strike,
        item.optionType
      );
      if (!practice && quote.ageSeconds > QUOTE_STALENESS_SECONDS) {
        await this.recordRejectedOrder(
          strategy.id,
          userId,
          item,
          spec.lotSize,
          `Quote stale (${quote.ageSeconds}s > ${QUOTE_STALENESS_SECONDS}s limit).`
        );
        throw new OrderRejectedException(
          `Quote stale (${quote.ageSeconds}s). Waiting for fresh NSE tick.`
        );
      }

      const canonical = OrderExecutionService.formatCanonicalSymbol(
        item.underlying,
        item.expiry,
        item.strike,
        item.optionType
      );
      resolvedLegs.push({
        item,
        canonical,
        qty: item.lots * spec.lotSize,
        ltp: quote.ltp,
        iv: quote.iv,
        dteDays: quote.dteDays,
        spot: quote.spot,
      });
    }

    const summaryBefore = await this.computeStrategySummary(strategy);
    const equity = summaryBefore.balance;
    const marginBefore = summaryBefore.margin_used;

    const simulatedPos = new Map<string, MarginPositionInput>();
    for (const pos of summaryBefore.positions) {
      const underlying = pos.underlying as UnderlyingSymbol;
      const optionType = pos.option_type as OptionType;
      const quote = this.feedService.getQuote(underlying, pos.expiry, pos.strike, optionType);
      simulatedPos.set(pos.symbol, {
        underlying,
        optionType,
        strike: pos.strike,
        netQty: pos.net_qty,
        avgPrice: pos.avg_price,
        spot: quote.spot,
        dteDays: pos.dte_days,
        ivPct: pos.iv,
      });
    }

    for (const leg of resolvedLegs) {
      const deltaQty = leg.item.side === OrderSide.BUY ? leg.qty : -leg.qty;
      const existing = simulatedPos.get(leg.canonical);
      if (existing) {
        const newQty = existing.netQty + deltaQty;
        if (newQty === 0) {
          simulatedPos.delete(leg.canonical);
        } else {
          simulatedPos.set(leg.canonical, {
            ...existing,
            netQty: newQty,
            avgPrice: leg.ltp,
            spot: leg.spot,
            dteDays: leg.dteDays,
            ivPct: leg.iv,
          });
        }
      } else {
        simulatedPos.set(leg.canonical, {
          underlying: leg.item.underlying,
          optionType: leg.item.optionType,
          strike: leg.item.strike,
          netQty: deltaQty,
          avgPrice: leg.ltp,
          spot: leg.spot,
          dteDays: leg.dteDays,
          ivPct: leg.iv,
        });
      }
    }

    const projectedMargin = MarginService.estimatePortfolioMargin(
      Array.from(simulatedPos.values())
    ).totalMarginRequired;

    if (projectedMargin > marginBefore && projectedMargin > equity) {
      for (const leg of resolvedLegs) {
        const spec = INDEX_SPECS[leg.item.underlying];
        await this.recordRejectedOrder(
          strategy.id,
          userId,
          leg.item,
          spec.lotSize,
          `Insufficient margin: requires ₹${Math.round(projectedMargin).toLocaleString("en-IN")}, equity ₹${Math.round(equity).toLocaleString("en-IN")}`
        );
      }
      throw new OrderRejectedException(
        `Insufficient margin! Strategy requires ₹${Math.round(projectedMargin).toLocaleString("en-IN")} but virtual equity is ₹${Math.round(equity).toLocaleString("en-IN")}.`
      );
    }

    const results: ExecutedOrderItemOutput[] = [];
    for (const leg of resolvedLegs) {
      const { item, canonical, qty, ltp } = leg;
      const limitP = item.limitPrice;
      let shouldFillNow = true;
      const fillPrice = ltp;

      if (item.orderType === OrderType.LIMIT) {
        if (limitP === null || limitP <= 0) {
          throw new OrderRejectedException(`Valid limit price required for ${canonical}`);
        }
        if ((item.side === OrderSide.BUY && ltp <= limitP) || (item.side === OrderSide.SELL && ltp >= limitP)) {
          shouldFillNow = true;
        } else {
          shouldFillNow = false;
        }
      }

      if (shouldFillNow) {
        const charges = ChargesService.calculateIndianFnoCharges(
          item.side,
          item.optionType,
          qty,
          fillPrice
        );
        const createdOrder = await this.orderRepo.create(
          Order.create({
            strategyId: strategy.id,
            userId,
            symbol: canonical,
            underlying: item.underlying,
            expiry: item.expiry,
            strike: item.strike,
            optionType: item.optionType,
            side: item.side,
            qty,
            lots: item.lots,
            orderType: item.orderType,
            limitPrice: limitP,
            restUntilFilled: item.restUntilFilled,
            slPrice: item.slPrice,
            targetPrice: item.targetPrice,
            ocoGroupId: null,
            ocoRole: null,
            parentOrderId: null,
            fillPrice,
            chargesJson: charges,
            totalCharges: charges.total,
            status: OrderStatus.FILLED,
            rejectReason: "",
            placedAtIst: tsIst,
          })
        );

        await this.applyFillToPositions(
          strategy.id,
          userId,
          canonical,
          item.underlying,
          item.expiry,
          item.strike,
          item.optionType,
          item.side,
          qty,
          fillPrice,
          charges.total,
          tsIst
        );

        if ((item.slPrice && item.slPrice > 0) || (item.targetPrice && item.targetPrice > 0)) {
          const ocoGroupId = `oco_${generateShortHex(5)}`;
          const exitSide = item.side === OrderSide.BUY ? OrderSide.SELL : OrderSide.BUY;

          if (item.slPrice && item.slPrice > 0) {
            await this.orderRepo.create(
              Order.create({
                strategyId: strategy.id,
                userId,
                symbol: canonical,
                underlying: item.underlying,
                expiry: item.expiry,
                strike: item.strike,
                optionType: item.optionType,
                side: exitSide,
                qty,
                lots: item.lots,
                orderType: OrderType.LIMIT,
                limitPrice: item.slPrice,
                restUntilFilled: true,
                slPrice: null,
                targetPrice: null,
                ocoGroupId,
                ocoRole: OcoRole.SL,
                parentOrderId: createdOrder.id,
                fillPrice: null,
                chargesJson: Order.emptyCharges(),
                totalCharges: 0,
                status: OrderStatus.WORKING,
                rejectReason: "",
                placedAtIst: tsIst,
              })
            );
          }

          if (item.targetPrice && item.targetPrice > 0) {
            await this.orderRepo.create(
              Order.create({
                strategyId: strategy.id,
                userId,
                symbol: canonical,
                underlying: item.underlying,
                expiry: item.expiry,
                strike: item.strike,
                optionType: item.optionType,
                side: exitSide,
                qty,
                lots: item.lots,
                orderType: OrderType.LIMIT,
                limitPrice: item.targetPrice,
                restUntilFilled: true,
                slPrice: null,
                targetPrice: null,
                ocoGroupId,
                ocoRole: OcoRole.TARGET,
                parentOrderId: createdOrder.id,
                fillPrice: null,
                chargesJson: Order.emptyCharges(),
                totalCharges: 0,
                status: OrderStatus.WORKING,
                rejectReason: "",
                placedAtIst: tsIst,
              })
            );
          }
        }

        results.push({
          id: createdOrder.id,
          symbol: canonical,
          status: OrderStatus.FILLED,
          fill_price: fillPrice,
          charges: charges.total,
        });
      } else if (!item.restUntilFilled) {
        const oid = await this.recordRejectedOrder(
          strategy.id,
          userId,
          item,
          qty / item.lots,
          `Limit price ₹${limitP} not matched (LTP ₹${ltp}) and resting disabled.`
        );
        results.push({
          id: oid,
          symbol: canonical,
          status: OrderStatus.REJECTED,
          fill_price: null,
        });
      } else {
        const resting = await this.orderRepo.create(
          Order.create({
            strategyId: strategy.id,
            userId,
            symbol: canonical,
            underlying: item.underlying,
            expiry: item.expiry,
            strike: item.strike,
            optionType: item.optionType,
            side: item.side,
            qty,
            lots: item.lots,
            orderType: OrderType.LIMIT,
            limitPrice: limitP,
            restUntilFilled: true,
            slPrice: item.slPrice,
            targetPrice: item.targetPrice,
            ocoGroupId: null,
            ocoRole: null,
            parentOrderId: null,
            fillPrice: null,
            chargesJson: Order.emptyCharges(),
            totalCharges: 0,
            status: OrderStatus.WORKING,
            rejectReason: "",
            placedAtIst: tsIst,
          })
        );
        results.push({
          id: resting.id,
          symbol: canonical,
          status: OrderStatus.WORKING,
          limit_price: limitP,
        });
      }
    }

    return { ok: true, orders: results };
  }

  async processWorkingOrders(): Promise<number> {
    const workingOrders = await this.orderRepo.findAllWorking();
    let filledCount = 0;
    const tsIst = formatIstTimestamp(new Date());

    for (const ord of workingOrders) {
      const limitP = ord.limitPrice ?? 0;
      if (limitP <= 0) continue;

      const quote = this.feedService.getQuote(
        ord.underlying,
        ord.expiry,
        ord.strike,
        ord.optionType
      );
      const ltp = quote.ltp;

      let triggered = false;
      if (ord.ocoRole === OcoRole.SL) {
        if (
          (ord.side === OrderSide.SELL && ltp <= limitP) ||
          (ord.side === OrderSide.BUY && ltp >= limitP)
        ) {
          triggered = true;
        }
      } else if (
        (ord.side === OrderSide.BUY && ltp <= limitP) ||
        (ord.side === OrderSide.SELL && ltp >= limitP)
      ) {
        triggered = true;
      }

      if (!triggered) continue;

      const charges = ChargesService.calculateIndianFnoCharges(
        ord.side,
        ord.optionType,
        ord.qty,
        ltp
      );
      const updated = await this.orderRepo.markFilledIfWorking(ord.id, ltp, charges, tsIst);
      if (!updated) {
        // Silent-skip: already filled or cancelled by concurrent OCO sibling
        continue;
      }

      await this.applyFillToPositions(
        ord.strategyId,
        ord.userId,
        ord.symbol,
        ord.underlying,
        ord.expiry,
        ord.strike,
        ord.optionType,
        ord.side,
        ord.qty,
        ltp,
        charges.total,
        tsIst
      );

      if (ord.ocoGroupId) {
        await this.orderRepo.cancelOcoSiblings(
          ord.ocoGroupId,
          ord.id,
          "Cancelled by OCO sibling fill"
        );
      }
      filledCount += 1;
    }

    return filledCount;
  }
}
