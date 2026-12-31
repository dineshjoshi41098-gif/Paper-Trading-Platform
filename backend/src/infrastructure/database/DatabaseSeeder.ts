import { ClosedTrade } from "../../domain/entities/trading/ClosedTrade";
import { DeskMessage } from "../../domain/entities/trading/DeskMessage";
import { Order } from "../../domain/entities/trading/Order";
import { Position } from "../../domain/entities/trading/Position";
import { Strategy } from "../../domain/entities/trading/Strategy";
import { User } from "../../domain/entities/auth/User";
import { DeskMessageSender } from "../../domain/enum/DeskMessageSender";
import { OptionType } from "../../domain/enum/OptionType";
import { OrderSide } from "../../domain/enum/OrderSide";
import { OrderStatus } from "../../domain/enum/OrderStatus";
import { OrderType } from "../../domain/enum/OrderType";
import { ProductMode } from "../../domain/enum/ProductMode";
import { UnderlyingSymbol } from "../../domain/enum/UnderlyingSymbol";
import { UserRole } from "../../domain/enum/UserRole";
import { ILoggerService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IMarketFeedService } from "../../domain/interfaces/infrastructure/externalServices/IMarketFeedService";
import { IDeskMessageRepository } from "../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import { IClosedTradeRepository } from "../../domain/interfaces/infrastructure/repositories/closedTradeRepository";
import { IOrderRepository } from "../../domain/interfaces/infrastructure/repositories/orderRepository";
import { IPositionRepository } from "../../domain/interfaces/infrastructure/repositories/positionRepository";
import { IStrategyRepository } from "../../domain/interfaces/infrastructure/repositories/strategyRepository";
import { IUserRepository } from "../../domain/interfaces/infrastructure/repositories/userRepository";
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_INITIAL_CAPITAL,
  DEMO_EMAIL,
  DEMO_NAME,
  DEMO_PASSWORD,
} from "../../shared/constants/platformRates";
import { hashPassword } from "../../shared/utils/crypto";
import { formatIstDate, formatIstTimestamp } from "../../shared/utils/time";
import {
  buildCanonicalContractSymbol,
  computeIndianFnoCharges,
} from "../../shared/utils/tradingMath";

export class DatabaseSeeder {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly strategyRepo: IStrategyRepository,
    private readonly orderRepo: IOrderRepository,
    private readonly positionRepo: IPositionRepository,
    private readonly closedTradeRepo: IClosedTradeRepository,
    private readonly deskMessageRepo: IDeskMessageRepository,
    private readonly feedService: IMarketFeedService,
    private readonly logger: ILoggerService
  ) {}

  async seed(): Promise<void> {
    const nowDt = new Date();
    const nowStr = formatIstTimestamp(nowDt);

    const adminEmail = process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;

    const existingAdmin = await this.userRepo.findByEmail(adminEmail);
    if (existingAdmin === null) {
      await this.userRepo.create(
        User.create({
          email: adminEmail,
          name: "Platform Admin",
          passwordHash: hashPassword(adminPassword),
          role: UserRole.ADMIN,
          createdAtIst: nowStr,
        })
      );
      this.logger.info("Seeded Platform Admin account");
    }

    const existingDemo = await this.userRepo.findByEmail(DEMO_EMAIL);
    if (existingDemo !== null) {
      return;
    }

    const demoUser = await this.userRepo.create(
      User.create({
        email: DEMO_EMAIL,
        name: DEMO_NAME,
        passwordHash: hashPassword(DEMO_PASSWORD),
        role: UserRole.TRADER,
        createdAtIst: nowStr,
      })
    );

    const strategy = await this.strategyRepo.create(
      Strategy.create({
        userId: demoUser.id,
        name: "First strategy",
        slug: "demo-first-strategy",
        productMode: ProductMode.POSITIONAL,
        initialCapital: DEFAULT_INITIAL_CAPITAL,
        createdAtIst: nowStr,
      })
    );

    const snap = this.feedService.getChain(UnderlyingSymbol.NIFTY);
    const exp = snap.selected_expiry;
    const step = snap.strike_step;
    const atm = Math.round(snap.spot / step) * step;

    const seedOpenLegs: Array<[number, OptionType, number, number]> = [
      [atm - 2 * step, OptionType.PE, -130, 0.96],
      [atm - 5 * step, OptionType.PE, 130, 1.04],
      [atm + 2 * step, OptionType.CE, -130, 0.95],
      [atm + 5 * step, OptionType.CE, 130, 1.05],
    ];

    for (const [strike, opt, netQty, entryMult] of seedOpenLegs) {
      const quote = this.feedService.getQuote(UnderlyingSymbol.NIFTY, exp, strike, opt);
      const entryP = Math.round(Math.max(1.0, quote.ltp * entryMult) * 100) / 100;
      const side = netQty > 0 ? OrderSide.BUY : OrderSide.SELL;
      const charges = computeIndianFnoCharges(side, opt, Math.abs(netQty), entryP);
      const sym = buildCanonicalContractSymbol(UnderlyingSymbol.NIFTY, exp, strike, opt);

      await this.orderRepo.create(
        Order.create({
          strategyId: strategy.id,
          userId: demoUser.id,
          symbol: sym,
          underlying: UnderlyingSymbol.NIFTY,
          expiry: exp,
          strike,
          optionType: opt,
          side,
          qty: Math.abs(netQty),
          lots: Math.floor(Math.abs(netQty) / snap.lot_size),
          orderType: OrderType.MARKET,
          limitPrice: null,
          restUntilFilled: true,
          slPrice: null,
          targetPrice: null,
          ocoGroupId: null,
          ocoRole: null,
          parentOrderId: null,
          fillPrice: entryP,
          chargesJson: charges,
          totalCharges: charges.total,
          status: OrderStatus.FILLED,
          rejectReason: "",
          placedAtIst: nowStr,
        })
      );

      await this.positionRepo.create(
        Position.create({
          strategyId: strategy.id,
          symbol: sym,
          underlying: UnderlyingSymbol.NIFTY,
          expiry: exp,
          strike,
          optionType: opt,
          netQty,
          avgPrice: entryP,
          accruedCharges: charges.total,
          updatedAtIst: nowStr,
        })
      );
    }

    const sampleDays: Array<[number, number, OptionType, number, number, number]> = [
      [14, atm, OptionType.CE, 260, 142.5, 98.2],
      [11, atm - 100, OptionType.PE, 195, 118.4, 74.1],
      [9, atm + 100, OptionType.CE, 130, 88.0, 114.5],
      [6, atm, OptionType.PE, 260, 155.8, 102.3],
      [3, atm + 150, OptionType.CE, 325, 92.6, 51.4],
      [1, atm - 150, OptionType.PE, 195, 108.9, 62.75],
    ];

    for (const [daysAgo, strike, opt, qty, entryP, exitP] of sampleDays) {
      let dt = new Date(nowDt.getTime() - daysAgo * 86_400_000);
      const dayOfWeek = dt.getUTCDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        dt = new Date(dt.getTime() - 2 * 86_400_000);
      }
      const dStr = formatIstDate(dt);
      const openTs = formatIstTimestamp(dt);
      const closeTs = formatIstTimestamp(new Date(dt.getTime() + 4 * 3600_000));
      const sym = buildCanonicalContractSymbol(UnderlyingSymbol.NIFTY, dStr, strike, opt);

      const cOpen = computeIndianFnoCharges(OrderSide.SELL, opt, qty, entryP);
      const cClose = computeIndianFnoCharges(OrderSide.BUY, opt, qty, exitP);
      const totalC = Math.round((cOpen.total + cClose.total) * 100) / 100;
      const gross = Math.round((entryP - exitP) * qty * 100) / 100;
      const net = Math.round((gross - totalC) * 100) / 100;

      await this.orderRepo.create(
        Order.create({
          strategyId: strategy.id,
          userId: demoUser.id,
          symbol: sym,
          underlying: UnderlyingSymbol.NIFTY,
          expiry: dStr,
          strike,
          optionType: opt,
          side: OrderSide.SELL,
          qty,
          lots: Math.floor(qty / 65),
          orderType: OrderType.MARKET,
          limitPrice: null,
          restUntilFilled: true,
          slPrice: null,
          targetPrice: null,
          ocoGroupId: null,
          ocoRole: null,
          parentOrderId: null,
          fillPrice: entryP,
          chargesJson: cOpen,
          totalCharges: cOpen.total,
          status: OrderStatus.FILLED,
          rejectReason: "",
          placedAtIst: openTs,
        })
      );

      await this.orderRepo.create(
        Order.create({
          strategyId: strategy.id,
          userId: demoUser.id,
          symbol: sym,
          underlying: UnderlyingSymbol.NIFTY,
          expiry: dStr,
          strike,
          optionType: opt,
          side: OrderSide.BUY,
          qty,
          lots: Math.floor(qty / 65),
          orderType: OrderType.MARKET,
          limitPrice: null,
          restUntilFilled: true,
          slPrice: null,
          targetPrice: null,
          ocoGroupId: null,
          ocoRole: null,
          parentOrderId: null,
          fillPrice: exitP,
          chargesJson: cClose,
          totalCharges: cClose.total,
          status: OrderStatus.FILLED,
          rejectReason: "",
          placedAtIst: closeTs,
        })
      );

      await this.closedTradeRepo.create(
        ClosedTrade.create({
          strategyId: strategy.id,
          userId: demoUser.id,
          symbol: sym,
          underlying: UnderlyingSymbol.NIFTY,
          expiry: dStr,
          strike,
          optionType: opt,
          qty,
          entryPrice: entryP,
          exitPrice: exitP,
          grossPnl: gross,
          charges: totalC,
          netPnl: net,
          closedDateIst: dStr,
          closedAtIst: closeTs,
        })
      );
    }

    await this.deskMessageRepo.create(
      DeskMessage.create({
        userId: demoUser.id,
        sender: DeskMessageSender.DESK,
        title: "Welcome to TradeDesk Paper",
        body: "Your ₹10,00,000 practice book is ready. Toggle 24/7 Practice Mode in the header to test strategies anytime, or trade live 30-second NSE option chain ticks during 09:15–15:30 IST.",
        createdAtIst: nowStr,
        isRead: false,
      })
    );

    this.logger.info("Seeded Demo Trader account with sample book");
  }
}

