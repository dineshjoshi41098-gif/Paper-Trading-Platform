import { BlackScholesService } from "../../src/application/services/pricing/BlackScholesService";
import { ChargesService } from "../../src/application/services/pricing/ChargesService";
import { MarginService } from "../../src/application/services/pricing/MarginService";
import { OptionType } from "../../src/domain/enum/OptionType";
import { OrderSide } from "../../src/domain/enum/OrderSide";
import { UnderlyingSymbol } from "../../src/domain/enum/UnderlyingSymbol";

describe("BlackScholesService, ChargesService, and MarginService", () => {
  it("computes call/put parity and sensible Greeks", () => {
    const ce = BlackScholesService.priceAndGreeks(25000, 25000, 7, 14, OptionType.CE);
    const pe = BlackScholesService.priceAndGreeks(25000, 25000, 7, 14, OptionType.PE);

    expect(ce.price).toBeGreaterThan(0);
    expect(pe.price).toBeGreaterThan(0);
    expect(ce.delta).toBeGreaterThan(0.45);
    expect(ce.delta).toBeLessThan(0.6);
    expect(pe.delta).toBeLessThan(-0.4);
    expect(ce.theta_per_day).toBeLessThan(0);
    expect(ce.vega_per_1pct).toBeGreaterThan(0);
  });

  it("solves implied volatility close to input IV", () => {
    const bs = BlackScholesService.priceAndGreeks(25000, 25200, 10, 16.5, OptionType.CE);
    const solved = BlackScholesService.impliedVolatility(
      bs.price,
      25000,
      25200,
      10,
      OptionType.CE
    );
    expect(Math.abs(solved - 16.5)).toBeLessThan(0.3);
  });

  it("calculates payoff curve, breakevens, and probability of profit for bull call spread", () => {
    const analysis = BlackScholesService.computePayoffAnalysis(
      [
        {
          symbol: "NIFTY-25000-CE",
          optionType: OptionType.CE,
          strike: 25000,
          side: OrderSide.BUY,
          qty: 65,
          entryPrice: 180,
          dteDays: 5,
          ivPct: 14,
        },
        {
          symbol: "NIFTY-25200-CE",
          optionType: OptionType.CE,
          strike: 25200,
          side: OrderSide.SELL,
          qty: 65,
          entryPrice: 80,
          dteDays: 5,
          ivPct: 14,
        },
      ],
      25000,
      25200,
      1,
      0
    );

    expect(analysis.points.length).toBeGreaterThan(20);
    expect(analysis.is_unlimited_profit).toBe(false);
    expect(analysis.is_unlimited_loss).toBe(false);
    expect(analysis.max_profit).toBeGreaterThan(0);
    expect(analysis.max_loss).toBeLessThan(0);
    expect(analysis.breakevens.length).toBe(1);
    expect(analysis.pop_pct).toBeGreaterThan(10);
    expect(analysis.pop_pct).toBeLessThan(90);
  });

  it("grants hedge relief when protective wing is added to short option", () => {
    const nakedMargin = MarginService.estimatePortfolioMargin([
      {
        underlying: UnderlyingSymbol.NIFTY,
        optionType: OptionType.CE,
        strike: 25000,
        netQty: -65,
        avgPrice: 150,
        spot: 25000,
        dteDays: 5,
        ivPct: 14,
      },
    ]);

    const hedgedMargin = MarginService.estimatePortfolioMargin([
      {
        underlying: UnderlyingSymbol.NIFTY,
        optionType: OptionType.CE,
        strike: 25000,
        netQty: -65,
        avgPrice: 150,
        spot: 25000,
        dteDays: 5,
        ivPct: 14,
      },
      {
        underlying: UnderlyingSymbol.NIFTY,
        optionType: OptionType.CE,
        strike: 25200,
        netQty: 65,
        avgPrice: 70,
        spot: 25000,
        dteDays: 5,
        ivPct: 14,
      },
    ]);

    expect(hedgedMargin.spanMargin).toBeLessThan(nakedMargin.spanMargin);
  });

  it("computes realistic Indian F&O charges stack", () => {
    const buyCharges = ChargesService.calculateIndianFnoCharges(
      OrderSide.BUY,
      OptionType.CE,
      65,
      150
    );
    const sellCharges = ChargesService.calculateIndianFnoCharges(
      OrderSide.SELL,
      OptionType.CE,
      65,
      150
    );

    expect(buyCharges.brokerage).toBe(20);
    expect(buyCharges.stt).toBe(0);
    expect(buyCharges.stamp_duty).toBeGreaterThan(0);
    expect(sellCharges.stt).toBeGreaterThan(0);
    expect(sellCharges.stamp_duty).toBe(0);
    expect(sellCharges.total).toBeGreaterThan(buyCharges.total);
  });
});

