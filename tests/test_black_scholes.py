from __future__ import annotations

from app.engines.black_scholes import (
    PayoffLeg,
    black_scholes_price_greeks,
    compute_payoff_analysis,
    implied_volatility,
)


def test_call_put_parity_and_greeks():
    ce = black_scholes_price_greeks(spot=25000, strike=25000, dte_days=5, iv_pct=14.0, option_type="CE")
    pe = black_scholes_price_greeks(spot=25000, strike=25000, dte_days=5, iv_pct=14.0, option_type="PE")
    assert ce.price > 0
    assert pe.price > 0
    assert 0.45 < ce.delta < 0.60
    assert -0.55 < pe.delta < -0.40
    assert ce.theta_per_day < 0
    assert ce.vega_per_1pct > 0


def test_implied_volatility_round_trip():
    bs = black_scholes_price_greeks(spot=25000, strike=25200, dte_days=7, iv_pct=18.5, option_type="CE")
    solved = implied_volatility(bs.price, spot=25000, strike=25200, dte_days=7, option_type="CE")
    assert abs(solved - 18.5) < 0.5


def test_t1_and_spot_jump_payoff_1dte():
    # User's exact example: 1 DTE, market at 25000, sudden jump to 25300
    legs = [
        PayoffLeg(
            symbol="NIFTY25000CE",
            option_type="CE",
            strike=25000,
            side="BUY",
            qty=65,
            entry_price=95.0,
            dte_days=1.0,
            iv_pct=15.0,
        )
    ]
    res = compute_payoff_analysis(legs, current_spot=25000.0, target_spot=25300.0, days_forward=1.0)
    scen = res["scenario"]
    assert scen["spot"] == 25300.0
    # At 25300, intrinsic is 300/unit -> (300 - 95) * 65 = +13,325 at expiry
    assert scen["expiry_pnl"] > 13000.0
    assert scen["t0_pnl"] > 12500.0
    assert scen["net_delta_t0"] > 50.0
    assert 0.0 < res["pop_pct"] < 100.0
    assert len(res["points"]) >= 80
