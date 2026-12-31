import {
  FLAT_BROKERAGE_INR,
  FUT_EXCHANGE_TXN_RATE,
  FUT_IPFT_RATE,
  FUT_STAMP_BUY_RATE,
  FUT_STT_SELL_RATE,
  GST_RATE,
  OPT_EXCHANGE_TXN_RATE,
  OPT_IPFT_RATE,
  OPT_STAMP_BUY_RATE,
  OPT_STT_SELL_RATE,
  SEBI_TURNOVER_RATE,
} from "../constants/platformRates";

export interface FnoChargeBreakdown {
  brokerage: number;
  stt: number;
  exchange_txn: number;
  sebi: number;
  ipft: number;
  stamp_duty: number;
  gst: number;
  total: number;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function computeIndianFnoCharges(
  side: string,
  optionType: string,
  qty: number,
  price: number
): FnoChargeBreakdown {
  const turnover = Math.abs(qty) * Math.max(price, 0.0);
  const isSell = side.toUpperCase() === "SELL";
  const isBuy = side.toUpperCase() === "BUY";
  const isFut = optionType.toUpperCase() === "FUT";

  const brokerage = FLAT_BROKERAGE_INR;
  const stt = isFut
    ? isSell
      ? turnover * FUT_STT_SELL_RATE
      : 0.0
    : isSell
      ? turnover * OPT_STT_SELL_RATE
      : 0.0;
  const exchangeTxn = isFut
    ? turnover * FUT_EXCHANGE_TXN_RATE
    : turnover * OPT_EXCHANGE_TXN_RATE;
  const ipft = isFut ? turnover * FUT_IPFT_RATE : turnover * OPT_IPFT_RATE;
  const stampDuty = isFut
    ? isBuy
      ? turnover * FUT_STAMP_BUY_RATE
      : 0.0
    : isBuy
      ? turnover * OPT_STAMP_BUY_RATE
      : 0.0;
  const sebi = turnover * SEBI_TURNOVER_RATE;
  const gst = GST_RATE * (brokerage + exchangeTxn + sebi + ipft);

  const b = round2(brokerage);
  const s = round2(stt);
  const ex = round2(exchangeTxn);
  const sb = round2(sebi);
  const ip = round2(ipft);
  const sd = round2(stampDuty);
  const gs = round2(gst);
  const total = round2(b + s + ex + sb + ip + sd + gs);

  return {
    brokerage: b,
    stt: s,
    exchange_txn: ex,
    sebi: sb,
    ipft: ip,
    stamp_duty: sd,
    gst: gs,
    total,
  };
}

export function buildCanonicalContractSymbol(
  underlying: string,
  expiry: string,
  strike: number,
  optionType: string
): string {
  const opt = optionType.toUpperCase();
  const compactExp = expiry.replace(/-/g, "").slice(2);
  if (opt === "FUT") {
    return `${underlying.toUpperCase()}${compactExp}FUT`;
  }
  const strikeStr = Number.isInteger(strike) ? String(strike) : String(strike);
  return `${underlying.toUpperCase()}${compactExp}${strikeStr}${opt}`;
}

