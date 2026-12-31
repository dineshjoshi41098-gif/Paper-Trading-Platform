from __future__ import annotations

from dataclasses import dataclass

from app.engines.black_scholes import black_scholes_price_greeks


@dataclass(frozen=True)
class MarginPosition:
    underlying: str
    option_type: str  # CE | PE | FUT
    strike: float
    net_qty: int      # + for long, - for short
    avg_price: float
    spot: float
    dte_days: float
    iv_pct: float


@dataclass(frozen=True)
class MarginSummary:
    span_margin: float
    exposure_margin: float
    long_premium_used: float
    total_margin_required: float


def estimate_portfolio_margin(positions: list[MarginPosition]) -> MarginSummary:
    """
    Estimate realistic exchange margin per underlying:
    - Option buys: full option premium paid (avg_price * qty)
    - Option sells & Futures: ±6.5% SPAN stress scan across portfolio (long hedges relieve SPAN!)
      plus 2% notional Exposure Margin on sold options / futures.
    """
    if not positions:
        return MarginSummary(0.0, 0.0, 0.0, 0.0)

    by_underlying: dict[str, list[MarginPosition]] = {}
    for pos in positions:
        if pos.net_qty != 0:
            by_underlying.setdefault(pos.underlying, []).append(pos)

    total_span = 0.0
    total_exposure = 0.0
    total_long_premium = 0.0

    stress_pcts = [-0.065 + i * (0.13 / 12.0) for i in range(13)]

    for legs in by_underlying.values():
        spot = legs[0].spot
        has_short_or_fut = any(p.net_qty < 0 or p.option_type.upper() == "FUT" for p in legs)

        # Long option premium outlay
        for p in legs:
            if p.net_qty > 0 and p.option_type.upper() != "FUT":
                total_long_premium += p.avg_price * p.net_qty

        if not has_short_or_fut:
            continue

        # Current mark-to-market value of all legs at current spot
        current_value = 0.0
        for p in legs:
            res = black_scholes_price_greeks(
                spot=spot,
                strike=p.strike,
                dte_days=p.dte_days,
                iv_pct=max(p.iv_pct, 12.0),
                option_type=p.option_type,
            )
            current_value += res.price * p.net_qty

        # Worst-case portfolio value drop across ±6.5% spot scan
        worst_loss = 0.0
        for pct in stress_pcts:
            stressed_spot = max(1.0, spot * (1.0 + pct))
            stressed_value = 0.0
            for p in legs:
                res = black_scholes_price_greeks(
                    spot=stressed_spot,
                    strike=p.strike,
                    dte_days=max(0.0, p.dte_days),
                    iv_pct=max(p.iv_pct, 12.0),
                    option_type=p.option_type,
                )
                stressed_value += res.price * p.net_qty
            loss = current_value - stressed_value
            if loss > worst_loss:
                worst_loss = loss

        # Exposure margin: 2% of notional on every sold option & future leg
        exposure = 0.0
        for p in legs:
            if p.option_type.upper() == "FUT":
                exposure += 0.02 * spot * abs(p.net_qty)
            elif p.net_qty < 0:
                exposure += 0.02 * spot * abs(p.net_qty)

        # Minimum SPAN floor for naked/spreads so risk isn't underpriced near expiry
        span = max(worst_loss, 0.015 * spot * sum(abs(p.net_qty) for p in legs if p.net_qty < 0) * 0.25)
        total_span += span
        total_exposure += exposure

    total_required = round(total_span + total_exposure + total_long_premium, 2)
    return MarginSummary(
        span_margin=round(total_span, 2),
        exposure_margin=round(total_exposure, 2),
        long_premium_used=round(total_long_premium, 2),
        total_margin_required=total_required,
    )
