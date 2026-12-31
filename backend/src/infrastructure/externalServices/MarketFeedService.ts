import { FeedSource } from "../../domain/enum/FeedSource";
import { OptionType } from "../../domain/enum/OptionType";
import { UnderlyingSymbol } from "../../domain/enum/UnderlyingSymbol";
import { ILoggerService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IMarketFeedService } from "../../domain/interfaces/infrastructure/externalServices/IMarketFeedService";
import {
  ChainSnapshot,
  FeedStatusSummary,
  MarketQuote,
  OptionStrikeRow,
  TickerItem,
} from "../../domain/types/application/market";
import {
  INDEX_SPECS,
  NSE_HTTP_TIMEOUT_MS,
} from "../../shared/constants/platformRates";
import {
  computeBlackScholesGreeks,
  solveImpliedVolatility,
} from "../../shared/utils/blackScholesMath";
import {
  computeExpiryDteDays,
  formatIstTimestamp,
  isMarketOpenIst,
  upcomingThursdayExpiries,
} from "../../shared/utils/time";

interface GreekEntry {
  iv: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function seededNoise(seedInput: number): number {
  const x = Math.sin(seedInput) * 10000;
  return x - Math.floor(x);
}

function computeMaxPain(rows: OptionStrikeRow[]): number {
  if (rows.length === 0) return 0;
  let bestStrike = rows[Math.floor(rows.length / 2)].strike;
  let minPain = Number.POSITIVE_INFINITY;
  for (const cand of rows) {
    const s = cand.strike;
    let pain = 0;
    for (const r of rows) {
      if (s > r.strike) {
        pain += (s - r.strike) * r.call_oi;
      } else if (s < r.strike) {
        pain += (r.strike - s) * r.put_oi;
      }
    }
    if (pain < minPain) {
      minPain = pain;
      bestStrike = s;
    }
  }
  return bestStrike;
}

export class MarketFeedService implements IMarketFeedService {
  private readonly chains = new Map<string, ChainSnapshot>();
  private readonly spots: Record<UnderlyingSymbol, number>;
  private readonly changes: Record<UnderlyingSymbol, number>;
  private readonly expiriesBySym: Record<UnderlyingSymbol, string[]>;
  private lastNseStatus = "Simulated Practice Feed Ready";

  constructor(private readonly logger: ILoggerService) {
    this.spots = {
      [UnderlyingSymbol.NIFTY]: INDEX_SPECS.NIFTY.baseSpot,
      [UnderlyingSymbol.BANKNIFTY]: INDEX_SPECS.BANKNIFTY.baseSpot,
      [UnderlyingSymbol.FINNIFTY]: INDEX_SPECS.FINNIFTY.baseSpot,
      [UnderlyingSymbol.MIDCPNIFTY]: INDEX_SPECS.MIDCPNIFTY.baseSpot,
    };
    this.changes = {
      [UnderlyingSymbol.NIFTY]: 0.42,
      [UnderlyingSymbol.BANKNIFTY]: 0.42,
      [UnderlyingSymbol.FINNIFTY]: 0.42,
      [UnderlyingSymbol.MIDCPNIFTY]: 0.42,
    };
    const expiries = upcomingThursdayExpiries(new Date(), 5);
    this.expiriesBySym = {
      [UnderlyingSymbol.NIFTY]: [...expiries],
      [UnderlyingSymbol.BANKNIFTY]: [...expiries],
      [UnderlyingSymbol.FINNIFTY]: [...expiries],
      [UnderlyingSymbol.MIDCPNIFTY]: [...expiries],
    };
    this.initSimulatedChains();
  }

  private chainKey(underlying: UnderlyingSymbol, expiry: string): string {
    return `${underlying}::${expiry}`;
  }

  private initSimulatedChains(): void {
    const syms = Object.values(UnderlyingSymbol);
    for (const sym of syms) {
      for (const exp of this.expiriesBySym[sym]) {
        this.chains.set(this.chainKey(sym, exp), this.buildSimulatedSnapshot(sym, exp));
      }
    }
  }

  private buildSimulatedSnapshot(underlying: UnderlyingSymbol, expiry: string): ChainSnapshot {
    const spec = INDEX_SPECS[underlying];
    const spot = this.spots[underlying];
    const step = spec.strikeStep;
    const atm = Math.round(spot / step) * step;
    const dte = computeExpiryDteDays(expiry);
    const strikes: number[] = [];
    for (let i = -20; i <= 20; i += 1) {
      strikes.push(atm + i * step);
    }

    const rows: OptionStrikeRow[] = [];
    let totalCeOi = 0;
    let totalPeOi = 0;
    const seedBase = Math.floor(spot) + expiry.split("").reduce((a, c) => a + c.charCodeAt(0), 0);

    strikes.forEach((k, idx) => {
      const moneyness = (k - spot) / spot;
      const skewIv =
        spec.baseIv + Math.max(-1.5, -moneyness * 32.0) + moneyness * moneyness * 140.0;
      const callIv = round2(Math.max(8.5, skewIv - 0.3));
      const putIv = round2(Math.max(8.5, skewIv + 0.4));

      const ce = computeBlackScholesGreeks(spot, k, dte, callIv, OptionType.CE);
      const pe = computeBlackScholesGreeks(spot, k, dte, putIv, OptionType.PE);

      const distSteps = Math.abs(k - atm) / step;
      const oiScale = Math.exp(-0.08 * distSteps);
      const roundBoost = Math.round(k) % (step * 5) === 0 ? 1.6 : 1.0;
      const callRand = 20_000 + Math.floor(seededNoise(seedBase + idx * 7) * 330_000);
      const putRand = 20_000 + Math.floor(seededNoise(seedBase + idx * 13) * 330_000);
      const callOi = Math.floor(
        (450_000 + callRand) * oiScale * roundBoost * (k >= atm ? 1.2 : 0.5)
      );
      const putOi = Math.floor(
        (450_000 + putRand) * oiScale * roundBoost * (k <= atm ? 1.2 : 0.5)
      );

      totalCeOi += callOi;
      totalPeOi += putOi;

      rows.push({
        strike: k,
        call_ltp: ce.price,
        call_oi: callOi,
        call_iv: callIv,
        call_delta: ce.delta,
        call_gamma: ce.gamma,
        call_theta: ce.theta_per_day,
        call_vega: ce.vega_per_1pct,
        put_ltp: pe.price,
        put_oi: putOi,
        put_iv: putIv,
        put_delta: pe.delta,
        put_gamma: pe.gamma,
        put_theta: pe.theta_per_day,
        put_vega: pe.vega_per_1pct,
      });
    });

    const fut = computeBlackScholesGreeks(spot, spot, dte, spec.baseIv, OptionType.FUT);
    const pcr = round2(totalPeOi / Math.max(totalCeOi, 1));
    const maxPain = computeMaxPain(rows);
    const nowDt = new Date();

    return {
      underlying,
      spot: round2(spot),
      change_pct: this.changes[underlying],
      lot_size: spec.lotSize,
      strike_step: step,
      expiries: this.expiriesBySym[underlying],
      selected_expiry: expiry,
      dte_days: round2(dte),
      futures_ltp: fut.price,
      rows,
      pcr,
      max_pain: maxPain,
      source: FeedSource.SIMULATED,
      updated_at: nowDt,
      updated_at_ist: formatIstTimestamp(nowDt),
    };
  }

  tickSimulated(): void {
    const syms = Object.values(UnderlyingSymbol);
    for (const sym of syms) {
      const spec = INDEX_SPECS[sym];
      const u1 = Math.max(1e-6, Math.random());
      const u2 = Math.random();
      const gauss = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
      const drift = gauss * (spec.baseSpot * 0.00045);
      const newSpot = Math.max(
        spec.baseSpot * 0.85,
        Math.min(spec.baseSpot * 1.15, this.spots[sym] + drift)
      );
      this.spots[sym] = round2(newSpot);
      this.changes[sym] = round2(((newSpot - spec.baseSpot) / spec.baseSpot) * 100.0);

      for (const exp of this.expiriesBySym[sym]) {
        const existing = this.chains.get(this.chainKey(sym, exp));
        const ageSec = existing
          ? Math.floor((Date.now() - existing.updated_at.getTime()) / 1000)
          : 999;
        if (existing && existing.source === FeedSource.NSE_LIVE && ageSec < 90) {
          continue;
        }
        this.chains.set(this.chainKey(sym, exp), this.buildSimulatedSnapshot(sym, exp));
      }
    }
  }

  async pollNseOnce(): Promise<boolean> {
    const headers: Record<string, string> = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9",
      Referer: "https://www.nseindia.com/option-chain",
    };

    const bases = ["https://www.nseindia.com", "https://www.nseindia.in"];
    let workingBase: string | null = null;
    for (const base of bases) {
      try {
        const resp = await fetch(`${base}/option-chain`, {
          headers,
          signal: AbortSignal.timeout(NSE_HTTP_TIMEOUT_MS),
        });
        if (resp.ok) {
          workingBase = base;
          break;
        }
      } catch {
        continue;
      }
    }

    if (!workingBase) {
      this.lastNseStatus = "NSE unreachable; using simulated feed";
      return false;
    }

    let updatedAny = false;
    for (const sym of Object.values(UnderlyingSymbol)) {
      try {
        const ocResp = await fetch(
          `${workingBase}/api/option-chain-indices?symbol=${encodeURIComponent(sym)}`,
          {
            headers: { ...headers, Referer: `${workingBase}/option-chain` },
            signal: AbortSignal.timeout(NSE_HTTP_TIMEOUT_MS),
          }
        );
        if (!ocResp.ok) continue;
        const ocJson = (await ocResp.json()) as Record<string, unknown>;

        const greeksMap = new Map<string, GreekEntry>();
        try {
          const grResp = await fetch(
            `${workingBase}/api/option-greek?symbol=${encodeURIComponent(sym)}`,
            {
              headers: { ...headers, Referer: `${workingBase}/market-data/option-greek` },
              signal: AbortSignal.timeout(NSE_HTTP_TIMEOUT_MS),
            }
          );
          if (grResp.ok) {
            const grJson = (await grResp.json()) as { data?: Array<Record<string, unknown>> };
            for (const item of grJson.data ?? []) {
              const expRaw = String(item.expiryDate ?? "");
              const k = Number(item.strikePrice ?? 0);
              const opt = String(item.optionType ?? "").toUpperCase();
              if (expRaw && k && (opt === "CE" || opt === "PE")) {
                greeksMap.set(`${expRaw}::${k}::${opt}`, {
                  iv: Number(item.impliedVolatility ?? 0),
                  delta: Number(item.delta ?? 0),
                  gamma: Number(item.gamma ?? 0),
                  theta: Number(item.theta ?? 0),
                  vega: Number(item.vega ?? 0),
                });
              }
            }
          }
        } catch {
          // Greeks endpoint optional
        }

        if (this.ingestNsePayload(sym, ocJson, greeksMap)) {
          updatedAny = true;
        }
      } catch (err: unknown) {
        this.logger.debug(`NSE poll failed for ${sym}`, {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    this.lastNseStatus = updatedAny
      ? `NSE Live updated at ${formatIstTimestamp()}`
      : "NSE rate-limited; using simulated feed";
    return updatedAny;
  }

  private ingestNsePayload(
    underlying: UnderlyingSymbol,
    payload: Record<string, unknown>,
    greeksMap: Map<string, GreekEntry>
  ): boolean {
    const records = payload.records as Record<string, unknown> | undefined;
    if (!records || typeof records !== "object") return false;

    const spot = Number(records.underlyingValue ?? 0);
    const rawExpiries = records.expiryDates;
    const rawData = records.data;
    if (spot <= 0 || !Array.isArray(rawExpiries) || !Array.isArray(rawData)) {
      return false;
    }

    const spec = INDEX_SPECS[underlying];
    this.spots[underlying] = round2(spot);
    this.changes[underlying] = round2(((spot - spec.baseSpot) / spec.baseSpot) * 100.0);

    const parsedExpiries = rawExpiries.slice(0, 5).map((e) => String(e));
    this.expiriesBySym[underlying] = parsedExpiries;

    const atm = Math.round(spot / spec.strikeStep) * spec.strikeStep;
    const minK = atm - 20 * spec.strikeStep;
    const maxK = atm + 20 * spec.strikeStep;
    const nowDt = new Date();

    for (const exp of parsedExpiries) {
      const dte = computeExpiryDteDays(exp, nowDt);
      const rows: OptionStrikeRow[] = [];
      let totalCeOi = 0;
      let totalPeOi = 0;

      for (const rawEntry of rawData) {
        if (!rawEntry || typeof rawEntry !== "object") continue;
        const entry = rawEntry as Record<string, unknown>;
        if (String(entry.expiryDate ?? "") !== exp) continue;

        const k = Number(entry.strikePrice ?? 0);
        if (k < minK || k > maxK) continue;

        const ceRaw = (entry.CE && typeof entry.CE === "object" ? entry.CE : {}) as Record<
          string,
          unknown
        >;
        const peRaw = (entry.PE && typeof entry.PE === "object" ? entry.PE : {}) as Record<
          string,
          unknown
        >;

        const ceLtp = Number(ceRaw.lastPrice ?? 0);
        const peLtp = Number(peRaw.lastPrice ?? 0);
        const ceOi = Math.floor(Number(ceRaw.openInterest ?? 0));
        const peOi = Math.floor(Number(peRaw.openInterest ?? 0));
        totalCeOi += ceOi;
        totalPeOi += peOi;

        const ceG = greeksMap.get(`${exp}::${k}::CE`);
        const peG = greeksMap.get(`${exp}::${k}::PE`);

        let ceIv = Number(ceG?.iv || ceRaw.impliedVolatility || 0);
        if (ceIv <= 0) {
          ceIv = solveImpliedVolatility(ceLtp, spot, k, dte, OptionType.CE, undefined, spec.baseIv);
        }
        let peIv = Number(peG?.iv || peRaw.impliedVolatility || 0);
        if (peIv <= 0) {
          peIv = solveImpliedVolatility(peLtp, spot, k, dte, OptionType.PE, undefined, spec.baseIv);
        }

        const ceBs = computeBlackScholesGreeks(spot, k, dte, ceIv, OptionType.CE);
        const peBs = computeBlackScholesGreeks(spot, k, dte, peIv, OptionType.PE);

        rows.push({
          strike: k,
          call_ltp: round2(ceLtp > 0 ? ceLtp : ceBs.price),
          call_oi: ceOi,
          call_iv: round2(ceIv),
          call_delta: ceG?.delta || ceBs.delta,
          call_gamma: ceG?.gamma || ceBs.gamma,
          call_theta: ceG?.theta || ceBs.theta_per_day,
          call_vega: ceG?.vega || ceBs.vega_per_1pct,
          put_ltp: round2(peLtp > 0 ? peLtp : peBs.price),
          put_oi: peOi,
          put_iv: round2(peIv),
          put_delta: peG?.delta || peBs.delta,
          put_gamma: peG?.gamma || peBs.gamma,
          put_theta: peG?.theta || peBs.theta_per_day,
          put_vega: peG?.vega || peBs.vega_per_1pct,
        });
      }

      if (rows.length > 0) {
        rows.sort((a, b) => a.strike - b.strike);
        const fut = computeBlackScholesGreeks(spot, spot, dte, spec.baseIv, OptionType.FUT);
        this.chains.set(this.chainKey(underlying, exp), {
          underlying,
          spot: round2(spot),
          change_pct: this.changes[underlying],
          lot_size: spec.lotSize,
          strike_step: spec.strikeStep,
          expiries: parsedExpiries,
          selected_expiry: exp,
          dte_days: round2(dte),
          futures_ltp: fut.price,
          rows,
          pcr: round2(totalPeOi / Math.max(totalCeOi, 1)),
          max_pain: computeMaxPain(rows),
          source: FeedSource.NSE_LIVE,
          updated_at: nowDt,
          updated_at_ist: formatIstTimestamp(nowDt),
        });
      }
    }

    return true;
  }

  getTickers(): TickerItem[] {
    return Object.values(UnderlyingSymbol).map((sym) => ({
      symbol: sym,
      spot: round2(this.spots[sym]),
      change_pct: this.changes[sym],
      lot_size: INDEX_SPECS[sym].lotSize,
      strike_step: INDEX_SPECS[sym].strikeStep,
      expiries: this.expiriesBySym[sym],
    }));
  }

  getChain(underlying: UnderlyingSymbol, expiry?: string): ChainSnapshot {
    const expiries = this.expiriesBySym[underlying];
    const targetExp = expiry && expiries.includes(expiry) ? expiry : expiries[0];
    const key = this.chainKey(underlying, targetExp);
    let snap = this.chains.get(key);
    if (!snap) {
      snap = this.buildSimulatedSnapshot(underlying, targetExp);
      this.chains.set(key, snap);
    }
    return snap;
  }

  getQuote(
    underlying: UnderlyingSymbol,
    expiry: string,
    strike: number,
    optionType: string
  ): MarketQuote {
    const snap = this.getChain(underlying, expiry);
    const opt = optionType.toUpperCase();
    const ageSeconds = Math.max(0, Math.floor((Date.now() - snap.updated_at.getTime()) / 1000));

    if (opt === OptionType.FUT) {
      return {
        ltp: snap.futures_ltp,
        iv: INDEX_SPECS[underlying].baseIv,
        dteDays: snap.dte_days,
        spot: snap.spot,
        ageSeconds,
      };
    }

    const row = snap.rows.find((r) => Math.abs(r.strike - strike) < 0.01);
    if (row) {
      return {
        ltp: opt === OptionType.CE ? row.call_ltp : row.put_ltp,
        iv: opt === OptionType.CE ? row.call_iv : row.put_iv,
        dteDays: snap.dte_days,
        spot: snap.spot,
        ageSeconds,
      };
    }

    const dte = computeExpiryDteDays(expiry);
    const iv = INDEX_SPECS[underlying].baseIv;
    const bs = computeBlackScholesGreeks(snap.spot, strike, dte, iv, opt);
    return {
      ltp: bs.price,
      iv,
      dteDays: dte,
      spot: snap.spot,
      ageSeconds,
    };
  }

  statusSummary(): FeedStatusSummary {
    return {
      market_open_ist: isMarketOpenIst(),
      last_nse_status: this.lastNseStatus,
      server_time_ist: formatIstTimestamp(),
    };
  }
}

