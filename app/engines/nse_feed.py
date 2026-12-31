from __future__ import annotations

import logging
import math
import random
from dataclasses import dataclass
from datetime import date, datetime, timedelta

import httpx

from app.config import INDEX_SPECS, IST, format_ist, is_market_open, now_ist
from app.engines.black_scholes import black_scholes_price_greeks, implied_volatility

logger = logging.getLogger(__name__)


@dataclass
class OptionStrikeRow:
    strike: float
    call_ltp: float
    call_oi: int
    call_iv: float
    call_delta: float
    call_gamma: float
    call_theta: float
    call_vega: float
    put_ltp: float
    put_oi: int
    put_iv: float
    put_delta: float
    put_gamma: float
    put_theta: float
    put_vega: float

    def to_dict(self) -> dict[str, float | int]:
        return {
            "strike": self.strike,
            "call_ltp": self.call_ltp,
            "call_oi": self.call_oi,
            "call_iv": self.call_iv,
            "call_delta": self.call_delta,
            "call_gamma": self.call_gamma,
            "call_theta": self.call_theta,
            "call_vega": self.call_vega,
            "put_ltp": self.put_ltp,
            "put_oi": self.put_oi,
            "put_iv": self.put_iv,
            "put_delta": self.put_delta,
            "put_gamma": self.put_gamma,
            "put_theta": self.put_theta,
            "put_vega": self.put_vega,
        }


@dataclass
class ChainSnapshot:
    underlying: str
    spot: float
    change_pct: float
    lot_size: int
    strike_step: int
    expiries: list[str]
    selected_expiry: str
    dte_days: float
    futures_ltp: float
    rows: list[OptionStrikeRow]
    pcr: float
    max_pain: float
    source: str  # "NSE_LIVE" | "SIMULATED"
    updated_at: datetime
    updated_at_ist: str

    def age_seconds(self) -> int:
        return max(0, int((now_ist() - self.updated_at).total_seconds()))

    def to_dict(self) -> dict[str, object]:
        return {
            "underlying": self.underlying,
            "spot": round(self.spot, 2),
            "change_pct": round(self.change_pct, 2),
            "lot_size": self.lot_size,
            "strike_step": self.strike_step,
            "expiries": self.expiries,
            "selected_expiry": self.selected_expiry,
            "dte_days": round(self.dte_days, 2),
            "futures_ltp": round(self.futures_ltp, 2),
            "rows": [r.to_dict() for r in self.rows],
            "pcr": round(self.pcr, 2),
            "max_pain": self.max_pain,
            "source": self.source,
            "updated_at_ist": self.updated_at_ist,
            "age_seconds": self.age_seconds(),
        }


def upcoming_thursday_expiries(ref_date: date | None = None, count: int = 5) -> list[str]:
    base = ref_date or now_ist().date()
    expiries: list[str] = []
    # Find upcoming Tuesday/Thursday expiries (generate weekly dates every 7 days starting next Thu or Tue)
    days_ahead = (3 - base.weekday()) % 7  # Thursday = 3
    if days_ahead == 0:
        days_ahead = 0
    first = base + timedelta(days=days_ahead)
    for i in range(count):
        d = first + timedelta(days=7 * i)
        expiries.append(d.strftime("%Y-%m-%d"))
    return expiries


def compute_dte_days(expiry_str: str, ref_dt: datetime | None = None) -> float:
    now_dt = ref_dt or now_ist()
    try:
        exp_date = datetime.strptime(expiry_str, "%Y-%m-%d").date()
    except ValueError:
        try:
            exp_date = datetime.strptime(expiry_str, "%d-%b-%Y").date()
        except ValueError:
            return 2.0
    exp_close = datetime(exp_date.year, exp_date.month, exp_date.day, 15, 30, tzinfo=IST)
    diff_hours = (exp_close - now_dt).total_seconds() / 3600.0
    return max(0.05, diff_hours / 24.0)


def compute_max_pain(rows: list[OptionStrikeRow]) -> float:
    if not rows:
        return 0.0
    best_strike = rows[len(rows) // 2].strike
    min_pain = float("inf")
    for cand in rows:
        s = cand.strike
        pain = 0.0
        for r in rows:
            if s > r.strike:
                pain += (s - r.strike) * r.call_oi
            elif s < r.strike:
                pain += (r.strike - s) * r.put_oi
        if pain < min_pain:
            min_pain = pain
            best_strike = s
    return best_strike


class MarketFeedManager:
    """Manages 30-second NSE option chain + Greeks polling with clean simulated fallback."""

    def __init__(self) -> None:
        self._chains: dict[tuple[str, str], ChainSnapshot] = {}
        self._spots: dict[str, float] = {sym: spec.base_spot for sym, spec in INDEX_SPECS.items()}
        self._changes: dict[str, float] = {sym: 0.42 for sym in INDEX_SPECS}
        self._last_nse_attempt: datetime | None = None
        self._last_nse_status: str = "Simulated Practice Feed Ready"
        self._expiries_by_sym: dict[str, list[str]] = {
            sym: upcoming_thursday_expiries(count=5) for sym in INDEX_SPECS
        }
        self._init_simulated_chains()

    def _init_simulated_chains(self) -> None:
        for sym in INDEX_SPECS:
            for exp in self._expiries_by_sym[sym]:
                self._chains[(sym, exp)] = self._build_simulated_snapshot(sym, exp)

    def _build_simulated_snapshot(self, underlying: str, expiry: str) -> ChainSnapshot:
        spec = INDEX_SPECS[underlying]
        spot = self._spots[underlying]
        step = spec.strike_step
        atm = round(spot / step) * step
        dte = compute_dte_days(expiry)
        strikes = [float(atm + i * step) for i in range(-20, 21)]

        rows: list[OptionStrikeRow] = []
        total_ce_oi = 0
        total_pe_oi = 0

        rng = random.Random(int(spot) + hash(expiry) % 1000)

        for k in strikes:
            moneyness = (k - spot) / spot
            # Realistic volatility smile (higher IV on OTM puts)
            skew_iv = spec.base_iv + max(-1.5, -moneyness * 32.0) + (moneyness * moneyness) * 140.0
            call_iv = round(max(8.5, skew_iv - 0.3), 2)
            put_iv = round(max(8.5, skew_iv + 0.4), 2)

            ce = black_scholes_price_greeks(spot, k, dte, call_iv, "CE")
            pe = black_scholes_price_greeks(spot, k, dte, put_iv, "PE")

            dist_steps = abs(k - atm) / step
            oi_scale = math.exp(-0.08 * dist_steps)
            round_boost = 1.6 if int(k) % (step * 5) == 0 else 1.0
            call_oi = int((450_000 + rng.randint(20_000, 350_000)) * oi_scale * round_boost * (1.2 if k >= atm else 0.5))
            put_oi = int((450_000 + rng.randint(20_000, 350_000)) * oi_scale * round_boost * (1.2 if k <= atm else 0.5))

            total_ce_oi += call_oi
            total_pe_oi += put_oi

            rows.append(
                OptionStrikeRow(
                    strike=k,
                    call_ltp=ce.price,
                    call_oi=call_oi,
                    call_iv=call_iv,
                    call_delta=ce.delta,
                    call_gamma=ce.gamma,
                    call_theta=ce.theta_per_day,
                    call_vega=ce.vega_per_1pct,
                    put_ltp=pe.price,
                    put_oi=put_oi,
                    put_iv=put_iv,
                    put_delta=pe.delta,
                    put_gamma=pe.gamma,
                    put_theta=pe.theta_per_day,
                    put_vega=pe.vega_per_1pct,
                )
            )

        fut = black_scholes_price_greeks(spot, spot, dte, spec.base_iv, "FUT")
        pcr = round(total_pe_oi / max(total_ce_oi, 1), 2)
        max_pain = compute_max_pain(rows)
        now_dt = now_ist()

        return ChainSnapshot(
            underlying=underlying,
            spot=round(spot, 2),
            change_pct=self._changes[underlying],
            lot_size=spec.lot_size,
            strike_step=step,
            expiries=self._expiries_by_sym[underlying],
            selected_expiry=expiry,
            dte_days=dte,
            futures_ltp=fut.price,
            rows=rows,
            pcr=pcr,
            max_pain=max_pain,
            source="SIMULATED",
            updated_at=now_dt,
            updated_at_ist=format_ist(now_dt),
        )

    def tick_simulated(self) -> None:
        """Advance simulated spots slightly so Practice Mode stays lively."""
        for sym, spec in INDEX_SPECS.items():
            drift = random.gauss(0.0, spec.base_spot * 0.00045)
            new_spot = max(spec.base_spot * 0.85, min(spec.base_spot * 1.15, self._spots[sym] + drift))
            self._spots[sym] = round(new_spot, 2)
            self._changes[sym] = round(((new_spot - spec.base_spot) / spec.base_spot) * 100.0, 2)
            for exp in self._expiries_by_sym[sym]:
                existing = self._chains.get((sym, exp))
                if existing and existing.source == "NSE_LIVE" and existing.age_seconds() < 90:
                    continue
                self._chains[(sym, exp)] = self._build_simulated_snapshot(sym, exp)

    async def poll_nse_once(self) -> bool:
        """Attempt to fetch live Option Chain + Greeks from NSE India for all supported indices."""
        self._last_nse_attempt = now_ist()
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            ),
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "en-US,en;q=0.9",
            "Referer": "https://www.nseindia.com/option-chain",
        }
        bases = ["https://www.nseindia.com", "https://www.nseindia.in"]

        async with httpx.AsyncClient(timeout=8.0, follow_redirects=True, headers=headers) as client:
            working_base: str | None = None
            for base in bases:
                try:
                    r = await client.get(f"{base}/option-chain")
                    if r.status_code == 200:
                        working_base = base
                        break
                except httpx.HTTPError:
                    continue

            if not working_base:
                self._last_nse_status = "NSE unreachable; using simulated feed"
                return False

            updated_any = False
            for sym in INDEX_SPECS:
                try:
                    oc_resp = await client.get(
                        f"{working_base}/api/option-chain-indices?symbol={sym}",
                        headers={"Referer": f"{working_base}/option-chain"},
                    )
                    if oc_resp.status_code != 200:
                        continue
                    oc_json = oc_resp.json()

                    # Fetch NSE Option Greeks endpoint when available
                    greeks_map: dict[tuple[str, float, str], dict[str, float]] = {}
                    try:
                        gr_resp = await client.get(
                            f"{working_base}/api/option-greek?symbol={sym}",
                            headers={"Referer": f"{working_base}/market-data/option-greek"},
                        )
                        if gr_resp.status_code == 200:
                            gr_json = gr_resp.json()
                            for item in gr_json.get("data", []):
                                exp_raw = str(item.get("expiryDate", ""))
                                k = float(item.get("strikePrice", 0) or 0)
                                opt = str(item.get("optionType", "")).upper()
                                if exp_raw and k and opt in ("CE", "PE"):
                                    greeks_map[(exp_raw, k, opt)] = {
                                        "iv": float(item.get("impliedVolatility", 0) or 0),
                                        "delta": float(item.get("delta", 0) or 0),
                                        "gamma": float(item.get("gamma", 0) or 0),
                                        "theta": float(item.get("theta", 0) or 0),
                                        "vega": float(item.get("vega", 0) or 0),
                                    }
                    except (httpx.HTTPError, ValueError, TypeError):
                        pass

                    if self._ingest_nse_payload(sym, oc_json, greeks_map):
                        updated_any = True
                except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
                    logger.debug("NSE poll failed for %s: %s", sym, exc)
                    continue

            self._last_nse_status = (
                f"NSE Live updated at {format_ist()}" if updated_any else "NSE rate-limited; using simulated feed"
            )
            return updated_any

    def _ingest_nse_payload(
        self,
        underlying: str,
        payload: dict[str, object],
        greeks_map: dict[tuple[str, float, str], dict[str, float]],
    ) -> bool:
        records = payload.get("records")
        if not isinstance(records, dict):
            return False
        spot = float(records.get("underlyingValue", 0) or 0)
        raw_expiries = records.get("expiryDates", [])
        raw_data = records.get("data", [])
        if spot <= 0 or not isinstance(raw_expiries, list) or not isinstance(raw_data, list):
            return False

        spec = INDEX_SPECS[underlying]
        self._spots[underlying] = round(spot, 2)
        self._changes[underlying] = round(((spot - spec.base_spot) / spec.base_spot) * 100.0, 2)

        parsed_expiries = [str(e) for e in raw_expiries[:5]]
        self._expiries_by_sym[underlying] = parsed_expiries

        atm = round(spot / spec.strike_step) * spec.strike_step
        min_k = atm - 20 * spec.strike_step
        max_k = atm + 20 * spec.strike_step
        now_dt = now_ist()

        for exp in parsed_expiries:
            dte = compute_dte_days(exp, now_dt)
            rows: list[OptionStrikeRow] = []
            total_ce_oi = 0
            total_pe_oi = 0

            for entry in raw_data:
                if not isinstance(entry, dict) or str(entry.get("expiryDate")) != exp:
                    continue
                k = float(entry.get("strikePrice", 0) or 0)
                if k < min_k or k > max_k:
                    continue

                raw_ce = entry.get("CE")
                ce_raw = raw_ce if isinstance(raw_ce, dict) else {}
                raw_pe = entry.get("PE")
                pe_raw = raw_pe if isinstance(raw_pe, dict) else {}

                ce_ltp = float(ce_raw.get("lastPrice", 0) or 0)
                pe_ltp = float(pe_raw.get("lastPrice", 0) or 0)
                ce_oi = int(ce_raw.get("openInterest", 0) or 0)
                pe_oi = int(pe_raw.get("openInterest", 0) or 0)
                total_ce_oi += ce_oi
                total_pe_oi += pe_oi

                ce_g = greeks_map.get((exp, k, "CE"), {})
                pe_g = greeks_map.get((exp, k, "PE"), {})

                ce_iv = float(ce_g.get("iv") or ce_raw.get("impliedVolatility") or 0)
                if ce_iv <= 0:
                    ce_iv = implied_volatility(ce_ltp, spot, k, dte, "CE", default_iv_pct=spec.base_iv)
                pe_iv = float(pe_g.get("iv") or pe_raw.get("impliedVolatility") or 0)
                if pe_iv <= 0:
                    pe_iv = implied_volatility(pe_ltp, spot, k, dte, "PE", default_iv_pct=spec.base_iv)

                ce_bs = black_scholes_price_greeks(spot, k, dte, ce_iv, "CE")
                pe_bs = black_scholes_price_greeks(spot, k, dte, pe_iv, "PE")

                rows.append(
                    OptionStrikeRow(
                        strike=k,
                        call_ltp=round(ce_ltp if ce_ltp > 0 else ce_bs.price, 2),
                        call_oi=ce_oi,
                        call_iv=round(ce_iv, 2),
                        call_delta=float(ce_g.get("delta") or ce_bs.delta),
                        call_gamma=float(ce_g.get("gamma") or ce_bs.gamma),
                        call_theta=float(ce_g.get("theta") or ce_bs.theta_per_day),
                        call_vega=float(ce_g.get("vega") or ce_bs.vega_per_1pct),
                        put_ltp=round(pe_ltp if pe_ltp > 0 else pe_bs.price, 2),
                        put_oi=pe_oi,
                        put_iv=round(pe_iv, 2),
                        put_delta=float(pe_g.get("delta") or pe_bs.delta),
                        put_gamma=float(pe_g.get("gamma") or pe_bs.gamma),
                        put_theta=float(pe_g.get("theta") or pe_bs.theta_per_day),
                        put_vega=float(pe_g.get("vega") or pe_bs.vega_per_1pct),
                    )
                )

            if rows:
                rows.sort(key=lambda r: r.strike)
                fut = black_scholes_price_greeks(spot, spot, dte, spec.base_iv, "FUT")
                self._chains[(underlying, exp)] = ChainSnapshot(
                    underlying=underlying,
                    spot=round(spot, 2),
                    change_pct=self._changes[underlying],
                    lot_size=spec.lot_size,
                    strike_step=spec.strike_step,
                    expiries=parsed_expiries,
                    selected_expiry=exp,
                    dte_days=dte,
                    futures_ltp=fut.price,
                    rows=rows,
                    pcr=round(total_pe_oi / max(total_ce_oi, 1), 2),
                    max_pain=compute_max_pain(rows),
                    source="NSE_LIVE",
                    updated_at=now_dt,
                    updated_at_ist=format_ist(now_dt),
                )
        return True

    def get_tickers(self) -> list[dict[str, object]]:
        return [
            {
                "symbol": sym,
                "spot": round(self._spots[sym], 2),
                "change_pct": self._changes[sym],
                "lot_size": INDEX_SPECS[sym].lot_size,
                "strike_step": INDEX_SPECS[sym].strike_step,
                "expiries": self._expiries_by_sym[sym],
            }
            for sym in INDEX_SPECS
        ]

    def get_chain(self, underlying: str, expiry: str | None = None) -> ChainSnapshot:
        sym = underlying.upper() if underlying.upper() in INDEX_SPECS else "NIFTY"
        expiries = self._expiries_by_sym[sym]
        target_exp = expiry if (expiry and expiry in expiries) else expiries[0]
        snap = self._chains.get((sym, target_exp))
        if snap is None:
            snap = self._build_simulated_snapshot(sym, target_exp)
            self._chains[(sym, target_exp)] = snap
        return snap

    def get_quote(
        self,
        underlying: str,
        expiry: str,
        strike: float,
        option_type: str,
    ) -> tuple[float, float, float, float, int]:
        """Return (ltp, iv, dte_days, spot, age_seconds) for any contract."""
        sym = underlying.upper() if underlying.upper() in INDEX_SPECS else "NIFTY"
        snap = self.get_chain(sym, expiry)
        opt = option_type.upper()
        if opt == "FUT":
            return snap.futures_ltp, INDEX_SPECS[sym].base_iv, snap.dte_days, snap.spot, snap.age_seconds()

        for row in snap.rows:
            if abs(row.strike - strike) < 0.01:
                if opt == "CE":
                    return row.call_ltp, row.call_iv, snap.dte_days, snap.spot, snap.age_seconds()
                return row.put_ltp, row.put_iv, snap.dte_days, snap.spot, snap.age_seconds()

        # Strike outside ATM ± 20 -> fallback to Black-Scholes at base IV
        dte = compute_dte_days(expiry)
        iv = INDEX_SPECS[sym].base_iv
        bs = black_scholes_price_greeks(snap.spot, strike, dte, iv, opt)
        return bs.price, iv, dte, snap.spot, snap.age_seconds()

    def status_summary(self) -> dict[str, object]:
        return {
            "market_open_ist": is_market_open(),
            "last_nse_status": self._last_nse_status,
            "server_time_ist": format_ist(),
        }


feed_manager = MarketFeedManager()
