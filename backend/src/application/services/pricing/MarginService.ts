import { OptionType } from "../../../domain/enum/OptionType";
import { MarginPositionInput, MarginSummaryResult } from "../../../domain/types/application/market";
import {
  EXPOSURE_MARGIN_RATE,
  MIN_MARGIN_IV_PCT,
  MIN_SPAN_FLOOR_MULTIPLIER,
  MIN_SPAN_FLOOR_RATE,
  SPAN_STRESS_MAX_PCT,
  SPAN_STRESS_MIN_PCT,
  SPAN_STRESS_STEPS,
} from "../../../shared/constants/platformRates";
import { BlackScholesService } from "./BlackScholesService";

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export class MarginService {
  static estimatePortfolioMargin(positions: MarginPositionInput[]): MarginSummaryResult {
    if (positions.length === 0) {
      return {
        spanMargin: 0.0,
        exposureMargin: 0.0,
        longPremiumUsed: 0.0,
        totalMarginRequired: 0.0,
      };
    }

    const byUnderlying = new Map<string, MarginPositionInput[]>();
    for (const pos of positions) {
      if (pos.netQty === 0) continue;
      const list = byUnderlying.get(pos.underlying) ?? [];
      list.push(pos);
      byUnderlying.set(pos.underlying, list);
    }

    let totalSpan = 0.0;
    let totalExposure = 0.0;
    let totalLongPremium = 0.0;

    const stressPcts: number[] = [];
    const spanWidth = SPAN_STRESS_MAX_PCT - SPAN_STRESS_MIN_PCT;
    for (let i = 0; i <= SPAN_STRESS_STEPS; i += 1) {
      stressPcts.push(SPAN_STRESS_MIN_PCT + (i * spanWidth) / SPAN_STRESS_STEPS);
    }

    for (const legs of byUnderlying.values()) {
      const spot = legs[0].spot;
      const hasShortOrFut = legs.some(
        (p) => p.netQty < 0 || p.optionType === OptionType.FUT
      );

      for (const p of legs) {
        if (p.netQty > 0 && p.optionType !== OptionType.FUT) {
          totalLongPremium += p.avgPrice * p.netQty;
        }
      }

      if (!hasShortOrFut) {
        continue;
      }

      let currentValue = 0.0;
      for (const p of legs) {
        const res = BlackScholesService.priceAndGreeks(
          spot,
          p.strike,
          p.dteDays,
          Math.max(p.ivPct, MIN_MARGIN_IV_PCT),
          p.optionType
        );
        currentValue += res.price * p.netQty;
      }

      let worstLoss = 0.0;
      for (const pct of stressPcts) {
        const stressedSpot = Math.max(1.0, spot * (1.0 + pct));
        let stressedValue = 0.0;
        for (const p of legs) {
          const res = BlackScholesService.priceAndGreeks(
            stressedSpot,
            p.strike,
            Math.max(0.0, p.dteDays),
            Math.max(p.ivPct, MIN_MARGIN_IV_PCT),
            p.optionType
          );
          stressedValue += res.price * p.netQty;
        }
        const loss = currentValue - stressedValue;
        if (loss > worstLoss) {
          worstLoss = loss;
        }
      }

      let exposure = 0.0;
      let shortQtySum = 0;
      for (const p of legs) {
        if (p.optionType === OptionType.FUT || p.netQty < 0) {
          exposure += EXPOSURE_MARGIN_RATE * spot * Math.abs(p.netQty);
        }
        if (p.netQty < 0) {
          shortQtySum += Math.abs(p.netQty);
        }
      }

      const spanFloor =
        MIN_SPAN_FLOOR_RATE * spot * shortQtySum * MIN_SPAN_FLOOR_MULTIPLIER;
      const span = Math.max(worstLoss, spanFloor);
      totalSpan += span;
      totalExposure += exposure;
    }

    const totalMarginRequired = round2(totalSpan + totalExposure + totalLongPremium);
    return {
      spanMargin: round2(totalSpan),
      exposureMargin: round2(totalExposure),
      longPremiumUsed: round2(totalLongPremium),
      totalMarginRequired,
    };
  }
}

