import { OptionType } from "../../../domain/enum/OptionType";
import { OrderSide } from "../../../domain/enum/OrderSide";
import { PayoffLegInputDomain } from "../../../domain/types/application/market";
import {
  DEFAULT_IV_PCT,
  MIN_IV_PCT,
  RISK_FREE_RATE,
} from "../../../shared/constants/platformRates";
import {
  BsOptionPriceResult,
  computeBlackScholesGreeks,
  normalCdf,
  solveImpliedVolatility,
} from "../../../shared/utils/blackScholesMath";

export type BsGreeksResult = BsOptionPriceResult;

export interface PayoffCurvePoint {
  spot: number;
  expiry_pnl: number;
  t0_pnl: number;
  t1_pnl: number;
}

export interface PayoffScenarioSummary {
  spot: number;
  expiry_pnl: number;
  t0_pnl: number;
  t1_pnl: number;
  target_pnl?: number;
  net_delta?: number;
  net_gamma?: number;
  net_theta?: number;
  net_vega?: number;
  net_delta_t0?: number;
  net_gamma_t0?: number;
  net_theta_t0?: number;
  net_vega_t0?: number;
  net_delta_t1?: number;
  net_gamma_t1?: number;
  net_theta_t1?: number;
  net_vega_t1?: number;
}

export interface PayoffAnalysisResult {
  current_spot: number;
  target_spot: number;
  days_forward: number;
  iv_shift_pct: number;
  points: PayoffCurvePoint[];
  max_profit: number;
  max_loss: number;
  is_unlimited_profit: boolean;
  is_unlimited_loss: boolean;
  breakevens: number[];
  net_premium: number;
  pnl_at_spot: number;
  pop_pct: number;
  risk_reward: number | null;
  scenario: PayoffScenarioSummary;
}

interface PortfolioEvalSummary {
  totalPnl: number;
  netDelta: number;
  netGamma: number;
  netTheta: number;
  netVega: number;
}

function roundTo(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export class BlackScholesService {
  static priceAndGreeks(
    spot: number,
    strike: number,
    dteDays: number,
    ivPct: number,
    optionType: OptionType,
    rate: number = RISK_FREE_RATE
  ): BsGreeksResult {
    return computeBlackScholesGreeks(spot, strike, dteDays, ivPct, optionType, rate);
  }

  static impliedVolatility(
    marketPrice: number,
    spot: number,
    strike: number,
    dteDays: number,
    optionType: OptionType,
    rate: number = RISK_FREE_RATE,
    defaultIvPct: number = DEFAULT_IV_PCT
  ): number {
    return solveImpliedVolatility(
      marketPrice,
      spot,
      strike,
      dteDays,
      optionType,
      rate,
      defaultIvPct
    );
  }

  static computePayoffAnalysis(
    legs: PayoffLegInputDomain[],
    currentSpotInput: number,
    targetSpotInput: number | null,
    daysForward: number,
    ivShiftPct: number
  ): PayoffAnalysisResult {
    const currentSpot = currentSpotInput > 0 ? currentSpotInput : 25000.0;
    const simSpot = targetSpotInput && targetSpotInput > 0 ? targetSpotInput : currentSpot;

    if (legs.length === 0) {
      return {
        current_spot: roundTo(currentSpot, 2),
        target_spot: roundTo(simSpot, 2),
        days_forward: daysForward,
        iv_shift_pct: ivShiftPct,
        points: [],
        max_profit: 0.0,
        max_loss: 0.0,
        is_unlimited_profit: false,
        is_unlimited_loss: false,
        breakevens: [],
        net_premium: 0.0,
        pnl_at_spot: 0.0,
        pop_pct: 0.0,
        risk_reward: null,
        scenario: {
          spot: roundTo(simSpot, 2),
          expiry_pnl: 0.0,
          t0_pnl: 0.0,
          t1_pnl: 0.0,
          target_pnl: 0.0,
          net_delta: 0.0,
          net_gamma: 0.0,
          net_theta: 0.0,
          net_vega: 0.0,
        },
      };
    }

    const strikes = legs.map((l) => l.strike).filter((k) => k > 0);
    const minK = strikes.length > 0 ? Math.min(...strikes) : currentSpot;
    const maxK = strikes.length > 0 ? Math.max(...strikes) : currentSpot;
    const lowBound = Math.min(currentSpot * 0.92, minK * 0.95, simSpot * 0.97);
    const highBound = Math.max(currentSpot * 1.08, maxK * 1.05, simSpot * 1.03);
    const steps = 80;
    const stepSize = (highBound - lowBound) / steps;

    const gridSet = new Set<number>();
    for (let i = 0; i <= steps; i += 1) {
      gridSet.add(roundTo(lowBound + i * stepSize, 2));
    }
    gridSet.add(roundTo(currentSpot, 2));
    gridSet.add(roundTo(simSpot, 2));
    const gridSpots = Array.from(gridSet).sort((a, b) => a - b);

    const evalPortfolio = (
      spotScenario: number,
      dayOffset: number | null,
      ivDelta: number
    ): PortfolioEvalSummary => {
      let totalPnl = 0;
      let netDelta = 0;
      let netGamma = 0;
      let netTheta = 0;
      let netVega = 0;

      for (const leg of legs) {
        const sqty = leg.side === OrderSide.BUY ? leg.qty : -leg.qty;
        const remDte = dayOffset === null ? 0.0 : Math.max(0.0, leg.dteDays - dayOffset);
        const iv = Math.max(MIN_IV_PCT, (leg.ivPct > 0 ? leg.ivPct : DEFAULT_IV_PCT) + ivDelta);
        const res = BlackScholesService.priceAndGreeks(
          spotScenario,
          leg.strike,
          remDte,
          iv,
          leg.optionType
        );
        totalPnl += (res.price - leg.entryPrice) * sqty;
        netDelta += res.delta * sqty;
        netGamma += res.gamma * sqty;
        netTheta += res.theta_per_day * sqty;
        netVega += res.vega_per_1pct * sqty;
      }

      return {
        totalPnl: roundTo(totalPnl, 2),
        netDelta: roundTo(netDelta, 2),
        netGamma: roundTo(netGamma, 4),
        netTheta: roundTo(netTheta, 2),
        netVega: roundTo(netVega, 2),
      };
    };

    const points: PayoffCurvePoint[] = [];
    const breakevensSet = new Set<number>();
    let prevSpot: number | null = null;
    let prevExpPnl: number | null = null;

    for (const spotVal of gridSpots) {
      const exp = evalPortfolio(spotVal, null, 0.0);
      const t0 = evalPortfolio(spotVal, 0.0, ivShiftPct);
      const t1 = evalPortfolio(spotVal, daysForward, ivShiftPct);
      points.push({
        spot: spotVal,
        expiry_pnl: exp.totalPnl,
        t0_pnl: t0.totalPnl,
        t1_pnl: t1.totalPnl,
      });

      if (prevSpot !== null && prevExpPnl !== null) {
        if ((prevExpPnl < 0 && exp.totalPnl >= 0) || (prevExpPnl > 0 && exp.totalPnl <= 0)) {
          const denom = Math.abs(exp.totalPnl - prevExpPnl);
          const be =
            denom < 1e-9
              ? prevSpot
              : prevSpot + (spotVal - prevSpot) * (Math.abs(prevExpPnl) / denom);
          breakevensSet.add(roundTo(be, 1));
        }
      }
      prevSpot = spotVal;
      prevExpPnl = exp.totalPnl;
    }

    const expValues = points.map((p) => p.expiry_pnl);
    const maxProfit = Math.max(...expValues);
    const maxLoss = Math.min(...expValues);

    const farLow = evalPortfolio(Math.max(1.0, lowBound * 0.5), null, 0.0).totalPnl;
    const farHigh = evalPortfolio(highBound * 1.5, null, 0.0).totalPnl;
    const isUnlimitedProfit = farHigh > maxProfit + 1000 || farLow > maxProfit + 1000;
    const isUnlimitedLoss = farHigh < maxLoss - 1000 || farLow < maxLoss - 1000;

    const avgIv =
      legs.reduce((acc, l) => acc + (l.ivPct > 0 ? l.ivPct : DEFAULT_IV_PCT), 0) / legs.length;
    const minDte = Math.max(0.05, Math.min(...legs.map((l) => l.dteDays)));
    const sigmaT = Math.max(0.005, (avgIv / 100.0) * Math.sqrt(minDte / 365.0));

    const cdfSpot = (sVal: number): number => {
      if (sVal <= 0) return 0.0;
      const z = (Math.log(sVal / currentSpot) + 0.5 * sigmaT * sigmaT) / sigmaT;
      return normalCdf(z);
    };

    let popProb = 0.0;
    if (farLow > 0) {
      popProb += cdfSpot(gridSpots[0]);
    }
    for (let idx = 0; idx < points.length - 1; idx += 1) {
      const p0 = points[idx];
      const p1 = points[idx + 1];
      if (p0.expiry_pnl > 0 || p1.expiry_pnl > 0) {
        const segProb = Math.max(0.0, cdfSpot(p1.spot) - cdfSpot(p0.spot));
        popProb += p0.expiry_pnl > 0 && p1.expiry_pnl > 0 ? segProb : 0.5 * segProb;
      }
    }
    if (farHigh > 0) {
      popProb += Math.max(0.0, 1.0 - cdfSpot(gridSpots[gridSpots.length - 1]));
    }
    const popPct = roundTo(Math.max(0.0, Math.min(100.0, popProb * 100.0)), 1);

    let riskReward: number | null = null;
    if (!isUnlimitedProfit && !isUnlimitedLoss && maxLoss < -0.01 && maxProfit > 0) {
      riskReward = roundTo(maxProfit / Math.abs(maxLoss), 2);
    }

    const netPremium = roundTo(
      legs.reduce((acc, l) => {
        const sqty = l.side === OrderSide.BUY ? l.qty : -l.qty;
        return acc + -l.entryPrice * sqty;
      }, 0),
      2
    );

    const pnlAtSpot = evalPortfolio(currentSpot, 0.0, 0.0).totalPnl;
    const scenExp = evalPortfolio(simSpot, null, 0.0);
    const scenT0 = evalPortfolio(simSpot, 0.0, ivShiftPct);
    const scenT1 = evalPortfolio(simSpot, daysForward, ivShiftPct);

    return {
      current_spot: roundTo(currentSpot, 2),
      target_spot: roundTo(simSpot, 2),
      days_forward: daysForward,
      iv_shift_pct: ivShiftPct,
      points,
      max_profit: roundTo(maxProfit, 2),
      max_loss: roundTo(maxLoss, 2),
      is_unlimited_profit: isUnlimitedProfit,
      is_unlimited_loss: isUnlimitedLoss,
      breakevens: Array.from(breakevensSet).sort((a, b) => a - b),
      net_premium: netPremium,
      pnl_at_spot: pnlAtSpot,
      pop_pct: popPct,
      risk_reward: riskReward,
      scenario: {
        spot: roundTo(simSpot, 2),
        expiry_pnl: scenExp.totalPnl,
        t0_pnl: scenT0.totalPnl,
        t1_pnl: scenT1.totalPnl,
        net_delta_t0: scenT0.netDelta,
        net_gamma_t0: scenT0.netGamma,
        net_theta_t0: scenT0.netTheta,
        net_vega_t0: scenT0.netVega,
        net_delta_t1: scenT1.netDelta,
        net_gamma_t1: scenT1.netGamma,
        net_theta_t1: scenT1.netTheta,
        net_vega_t1: scenT1.netVega,
      },
    };
  }
}
