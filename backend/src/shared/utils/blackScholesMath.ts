import {
  DEFAULT_IV_PCT,
  MAX_IV_PCT,
  MIN_IV_PCT,
  MIN_OPTION_PRICE,
  MIN_SIGMA,
  RISK_FREE_RATE,
} from "../constants/platformRates";

const SQRT_2PI = Math.sqrt(2.0 * Math.PI);

export interface BsOptionPriceResult {
  price: number;
  delta: number;
  gamma: number;
  theta_per_day: number;
  vega_per_1pct: number;
  iv: number;
}

function erfApprox(x: number): number {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1.0 / (1.0 + p * ax);
  const y = 1.0 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
  return sign * y;
}

export function normalCdf(x: number): number {
  return 0.5 * (1.0 + erfApprox(x / Math.SQRT2));
}

export function normalPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / SQRT_2PI;
}

function roundTo(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export function computeBlackScholesGreeks(
  spot: number,
  strike: number,
  dteDays: number,
  ivPct: number,
  optionType: string,
  rate: number = RISK_FREE_RATE
): BsOptionPriceResult {
  const opt = optionType.toUpperCase();
  if (opt === "FUT") {
    const t = Math.max(dteDays, 0.0) / 365.0;
    const futPrice = t > 0 ? spot * Math.exp(rate * t) : spot;
    return {
      price: roundTo(futPrice, 2),
      delta: 1.0,
      gamma: 0.0,
      theta_per_day: 0.0,
      vega_per_1pct: 0.0,
      iv: 0.0,
    };
  }

  const sigma = Math.max(ivPct / 100.0, MIN_SIGMA);
  const t = Math.max(dteDays, 0.0) / 365.0;

  if (t <= 1e-6 || spot <= 0 || strike <= 0) {
    const intrinsic = opt === "CE" ? Math.max(spot - strike, 0.0) : Math.max(strike - spot, 0.0);
    let delta = 0.0;
    if (opt === "CE") {
      delta = spot > strike ? 1.0 : spot === strike ? 0.5 : 0.0;
    } else {
      delta = spot < strike ? -1.0 : spot === strike ? -0.5 : 0.0;
    }
    return {
      price: roundTo(intrinsic, 2),
      delta,
      gamma: 0.0,
      theta_per_day: 0.0,
      vega_per_1pct: 0.0,
      iv: ivPct,
    };
  }

  const sqrtT = Math.sqrt(t);
  const d1 = (Math.log(spot / strike) + (rate + 0.5 * sigma * sigma) * t) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const disc = Math.exp(-rate * t);
  const pdfD1 = normalPdf(d1);

  let price = 0;
  let delta = 0;
  let thetaAnnual = 0;

  if (opt === "CE") {
    price = spot * normalCdf(d1) - strike * disc * normalCdf(d2);
    delta = normalCdf(d1);
    thetaAnnual =
      -(spot * pdfD1 * sigma) / (2.0 * sqrtT) - rate * strike * disc * normalCdf(d2);
  } else {
    price = strike * disc * normalCdf(-d2) - spot * normalCdf(-d1);
    delta = normalCdf(d1) - 1.0;
    thetaAnnual =
      -(spot * pdfD1 * sigma) / (2.0 * sqrtT) + rate * strike * disc * normalCdf(-d2);
  }

  const gamma = pdfD1 / (spot * sigma * sqrtT);
  const vegaPer1Pct = (spot * pdfD1 * sqrtT) / 100.0;
  const thetaPerDay = thetaAnnual / 365.0;

  return {
    price: Math.max(MIN_OPTION_PRICE, roundTo(price, 2)),
    delta: roundTo(delta, 4),
    gamma: roundTo(gamma, 6),
    theta_per_day: roundTo(thetaPerDay, 2),
    vega_per_1pct: roundTo(vegaPer1Pct, 2),
    iv: roundTo(ivPct, 2),
  };
}

export function solveImpliedVolatility(
  marketPrice: number,
  spot: number,
  strike: number,
  dteDays: number,
  optionType: string,
  rate: number = RISK_FREE_RATE,
  defaultIvPct: number = DEFAULT_IV_PCT
): number {
  const opt = optionType.toUpperCase();
  if (opt === "FUT" || marketPrice <= 0 || dteDays <= 0.01 || spot <= 0 || strike <= 0) {
    return defaultIvPct;
  }

  const t = dteDays / 365.0;
  const disc = Math.exp(-rate * t);
  const intrinsic =
    opt === "CE" ? Math.max(spot - strike * disc, 0.0) : Math.max(strike * disc - spot, 0.0);
  if (marketPrice <= intrinsic + 0.05) {
    return defaultIvPct;
  }

  let low = MIN_IV_PCT;
  let high = MAX_IV_PCT;
  for (let i = 0; i < 32; i += 1) {
    const mid = 0.5 * (low + high);
    const val = computeBlackScholesGreeks(spot, strike, dteDays, mid, opt, rate).price;
    if (Math.abs(val - marketPrice) < 0.02) {
      return roundTo(mid, 2);
    }
    if (val < marketPrice) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return roundTo(0.5 * (low + high), 2);
}

