from __future__ import annotations

import math
from dataclasses import dataclass

RISK_FREE_RATE = 0.065  # 6.5% annualized MIBOR/T-bill proxy
SQRT_2PI = math.sqrt(2.0 * math.pi)


def norm_cdf(x: float) -> float:
    return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))


def norm_pdf(x: float) -> float:
    return math.exp(-0.5 * x * x) / SQRT_2PI


@dataclass(frozen=True)
class BSResult:
    price: float
    delta: float
    gamma: float
    theta_per_day: float
    vega_per_1pct: float
    iv: float


def black_scholes_price_greeks(
    spot: float,
    strike: float,
    dte_days: float,
    iv_pct: float,
    option_type: str,
    rate: float = RISK_FREE_RATE,
) -> BSResult:
    """Compute option theoretical price and Greeks (theta per calendar day, vega per 1% IV)."""
    opt = option_type.upper()
    if opt == "FUT":
        t = max(dte_days, 0.0) / 365.0
        fut_price = spot * math.exp(rate * t) if t > 0 else spot
        return BSResult(
            price=round(fut_price, 2),
            delta=1.0,
            gamma=0.0,
            theta_per_day=0.0,
            vega_per_1pct=0.0,
            iv=0.0,
        )

    sigma = max(iv_pct / 100.0, 0.01)
    t = max(dte_days, 0.0) / 365.0

    if t <= 1e-6 or spot <= 0 or strike <= 0:
        intrinsic = max(spot - strike, 0.0) if opt == "CE" else max(strike - spot, 0.0)
        if opt == "CE":
            delta = 1.0 if spot > strike else (0.5 if spot == strike else 0.0)
        else:
            delta = -1.0 if spot < strike else (-0.5 if spot == strike else 0.0)
        return BSResult(
            price=round(intrinsic, 2),
            delta=delta,
            gamma=0.0,
            theta_per_day=0.0,
            vega_per_1pct=0.0,
            iv=iv_pct,
        )

    sqrt_t = math.sqrt(t)
    d1 = (math.log(spot / strike) + (rate + 0.5 * sigma * sigma) * t) / (sigma * sqrt_t)
    d2 = d1 - sigma * sqrt_t
    disc = math.exp(-rate * t)
    pdf_d1 = norm_pdf(d1)

    if opt == "CE":
        price = spot * norm_cdf(d1) - strike * disc * norm_cdf(d2)
        delta = norm_cdf(d1)
        theta_annual = -(spot * pdf_d1 * sigma) / (2.0 * sqrt_t) - rate * strike * disc * norm_cdf(d2)
    else:
        price = strike * disc * norm_cdf(-d2) - spot * norm_cdf(-d1)
        delta = norm_cdf(d1) - 1.0
        theta_annual = -(spot * pdf_d1 * sigma) / (2.0 * sqrt_t) + rate * strike * disc * norm_cdf(-d2)

    gamma = pdf_d1 / (spot * sigma * sqrt_t)
    vega_per_1pct = (spot * pdf_d1 * sqrt_t) / 100.0
    theta_per_day = theta_annual / 365.0

    return BSResult(
        price=max(0.05, round(price, 2)),
        delta=round(delta, 4),
        gamma=round(gamma, 6),
        theta_per_day=round(theta_per_day, 2),
        vega_per_1pct=round(vega_per_1pct, 2),
        iv=round(iv_pct, 2),
    )


def implied_volatility(
    market_price: float,
    spot: float,
    strike: float,
    dte_days: float,
    option_type: str,
    rate: float = RISK_FREE_RATE,
    default_iv_pct: float = 14.5,
) -> float:
    """Solve implied volatility (%) from market LTP using bisection."""
    opt = option_type.upper()
    if opt == "FUT" or market_price <= 0 or dte_days <= 0.01 or spot <= 0 or strike <= 0:
        return default_iv_pct

    t = dte_days / 365.0
    disc = math.exp(-rate * t)
    intrinsic = max(spot - strike * disc, 0.0) if opt == "CE" else max(strike * disc - spot, 0.0)
    if market_price <= intrinsic + 0.05:
        return default_iv_pct

    low, high = 2.0, 150.0
    for _ in range(32):
        mid = 0.5 * (low + high)
        val = black_scholes_price_greeks(spot, strike, dte_days, mid, opt, rate).price
        if abs(val - market_price) < 0.02:
            return round(mid, 2)
        if val < market_price:
            low = mid
        else:
            high = mid
    return round(0.5 * (low + high), 2)


@dataclass(frozen=True)
class PayoffLeg:
    symbol: str
    option_type: str   # CE | PE | FUT
    strike: float
    side: str          # BUY | SELL
    qty: int           # positive integer units
    entry_price: float
    dte_days: float
    iv_pct: float


def leg_signed_qty(leg: PayoffLeg) -> int:
    return leg.qty if leg.side.upper() == "BUY" else -leg.qty


def price_leg_at_scenario(
    leg: PayoffLeg,
    scenario_spot: float,
    dte_remaining: float,
    iv_shift_pct: float = 0.0,
) -> BSResult:
    iv = max(2.0, (leg.iv_pct if leg.iv_pct > 0 else 14.5) + iv_shift_pct)
    return black_scholes_price_greeks(
        spot=scenario_spot,
        strike=leg.strike,
        dte_days=max(0.0, dte_remaining),
        iv_pct=iv,
        option_type=leg.option_type,
    )


def compute_payoff_analysis(
    legs: list[PayoffLeg],
    current_spot: float,
    target_spot: float | None = None,
    days_forward: float = 1.0,
    iv_shift_pct: float = 0.0,
) -> dict[str, object]:
    """Compute Expiry, T+0 (Today), and T+N (default T+1) payoff curves & scenario Greeks."""
    if current_spot <= 0:
        current_spot = 25000.0
    sim_spot = target_spot if (target_spot is not None and target_spot > 0) else current_spot

    if not legs:
        return {
            "current_spot": round(current_spot, 2),
            "target_spot": round(sim_spot, 2),
            "days_forward": days_forward,
            "iv_shift_pct": iv_shift_pct,
            "points": [],
            "max_profit": 0.0,
            "max_loss": 0.0,
            "is_unlimited_profit": False,
            "is_unlimited_loss": False,
            "breakevens": [],
            "net_premium": 0.0,
            "pnl_at_spot": 0.0,
            "pop_pct": 0.0,
            "risk_reward": None,
            "scenario": {
                "spot": round(sim_spot, 2),
                "expiry_pnl": 0.0,
                "t0_pnl": 0.0,
                "t1_pnl": 0.0,
                "target_pnl": 0.0,
                "net_delta": 0.0,
                "net_gamma": 0.0,
                "net_theta": 0.0,
                "net_vega": 0.0,
            },
        }

    strikes = [leg.strike for leg in legs if leg.strike > 0]
    min_k = min(strikes) if strikes else current_spot
    max_k = max(strikes) if strikes else current_spot
    low_bound = min(current_spot * 0.92, min_k * 0.95, sim_spot * 0.97)
    high_bound = max(current_spot * 1.08, max_k * 1.05, sim_spot * 1.03)
    steps = 80
    step_size = (high_bound - low_bound) / steps

    grid_spots = [round(low_bound + i * step_size, 2) for i in range(steps + 1)]
    for anchor in (round(current_spot, 2), round(sim_spot, 2)):
        if anchor not in grid_spots:
            grid_spots.append(anchor)
    grid_spots.sort()

    def eval_portfolio(s: float, day_offset: float | None, iv_delta: float) -> tuple[float, float, float, float, float]:
        total_pnl = 0.0
        net_delta = 0.0
        net_gamma = 0.0
        net_theta = 0.0
        net_vega = 0.0
        for leg in legs:
            sqty = leg_signed_qty(leg)
            if day_offset is None:
                rem_dte = 0.0
            else:
                rem_dte = max(0.0, leg.dte_days - day_offset)
            res = price_leg_at_scenario(leg, s, rem_dte, iv_delta)
            total_pnl += (res.price - leg.entry_price) * sqty
            net_delta += res.delta * sqty
            net_gamma += res.gamma * sqty
            net_theta += res.theta_per_day * sqty
            net_vega += res.vega_per_1pct * sqty
        return (
            round(total_pnl, 2),
            round(net_delta, 2),
            round(net_gamma, 4),
            round(net_theta, 2),
            round(net_vega, 2),
        )

    points: list[dict[str, float]] = []
    breakevens: list[float] = []
    prev_s: float | None = None
    prev_exp: float | None = None

    for s in grid_spots:
        exp_pnl, _, _, _, _ = eval_portfolio(s, None, 0.0)
        t0_pnl, _, _, _, _ = eval_portfolio(s, 0.0, iv_shift_pct)
        t1_pnl, _, _, _, _ = eval_portfolio(s, days_forward, iv_shift_pct)
        points.append({
            "spot": s,
            "expiry_pnl": exp_pnl,
            "t0_pnl": t0_pnl,
            "t1_pnl": t1_pnl,
        })
        if prev_s is not None and prev_exp is not None:
            if (prev_exp < 0 <= exp_pnl) or (prev_exp > 0 >= exp_pnl):
                denom = abs(exp_pnl - prev_exp)
                be = prev_s if denom < 1e-9 else prev_s + (s - prev_s) * (abs(prev_exp) / denom)
                breakevens.append(round(be, 1))
        prev_s = s
        prev_exp = exp_pnl

    exp_values = [p["expiry_pnl"] for p in points]
    max_profit = max(exp_values)
    max_loss = min(exp_values)

    # Check tail slopes for unlimited profit / unlimited loss
    far_low, _, _, _, _ = eval_portfolio(max(1.0, low_bound * 0.5), None, 0.0)
    far_high, _, _, _, _ = eval_portfolio(high_bound * 1.5, None, 0.0)
    is_unlimited_profit = (far_high > max_profit + 1000) or (far_low > max_profit + 1000)
    is_unlimited_loss = (far_high < max_loss - 1000) or (far_low < max_loss - 1000)

    # Probability of Profit (PoP) via log-normal distribution over expiry grid + tails
    avg_iv = sum((leg.iv_pct if leg.iv_pct > 0 else 14.5) for leg in legs) / len(legs)
    avg_dte = max(0.05, min(leg.dte_days for leg in legs))
    sigma_t = max(0.005, (avg_iv / 100.0) * math.sqrt(avg_dte / 365.0))

    def cdf_spot(s_val: float) -> float:
        if s_val <= 0:
            return 0.0
        z = (math.log(s_val / current_spot) + 0.5 * sigma_t * sigma_t) / sigma_t
        return norm_cdf(z)

    pop_prob = 0.0
    if far_low > 0:
        pop_prob += cdf_spot(grid_spots[0])
    for idx in range(len(points) - 1):
        p0, p1 = points[idx], points[idx + 1]
        if p0["expiry_pnl"] > 0 or p1["expiry_pnl"] > 0:
            seg_prob = max(0.0, cdf_spot(p1["spot"]) - cdf_spot(p0["spot"]))
            if p0["expiry_pnl"] > 0 and p1["expiry_pnl"] > 0:
                pop_prob += seg_prob
            else:
                pop_prob += 0.5 * seg_prob
    if far_high > 0:
        pop_prob += max(0.0, 1.0 - cdf_spot(grid_spots[-1]))
    pop_pct = round(max(0.0, min(100.0, pop_prob * 100.0)), 1)

    risk_reward: float | None = None
    if not is_unlimited_profit and not is_unlimited_loss and max_loss < -0.01 and max_profit > 0:
        risk_reward = round(max_profit / abs(max_loss), 2)

    # Net premium (+credit if positive, -debit if negative)
    net_premium = round(sum((-leg.entry_price * leg_signed_qty(leg)) for leg in legs), 2)

    pnl_at_spot, _, _, _, _ = eval_portfolio(current_spot, 0.0, 0.0)
    scen_exp, _, _, _, _ = eval_portfolio(sim_spot, None, 0.0)
    scen_t0, d0, g0, th0, v0 = eval_portfolio(sim_spot, 0.0, iv_shift_pct)
    scen_t1, d1, g1, th1, v1 = eval_portfolio(sim_spot, days_forward, iv_shift_pct)

    return {
        "current_spot": round(current_spot, 2),
        "target_spot": round(sim_spot, 2),
        "days_forward": days_forward,
        "iv_shift_pct": iv_shift_pct,
        "points": points,
        "max_profit": round(max_profit, 2),
        "max_loss": round(max_loss, 2),
        "is_unlimited_profit": is_unlimited_profit,
        "is_unlimited_loss": is_unlimited_loss,
        "breakevens": sorted(set(breakevens)),
        "net_premium": net_premium,
        "pnl_at_spot": pnl_at_spot,
        "pop_pct": pop_pct,
        "risk_reward": risk_reward,
        "scenario": {
            "spot": round(sim_spot, 2),
            "expiry_pnl": scen_exp,
            "t0_pnl": scen_t0,
            "t1_pnl": scen_t1,
            "net_delta_t0": d0,
            "net_gamma_t0": g0,
            "net_theta_t0": th0,
            "net_vega_t0": v0,
            "net_delta_t1": d1,
            "net_gamma_t1": g1,
            "net_theta_t1": th1,
            "net_vega_t1": v1,
        },
    }
