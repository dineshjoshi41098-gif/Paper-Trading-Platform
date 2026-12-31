from __future__ import annotations

from app.engines.charges import calculate_indian_fno_charges
from app.engines.margin import MarginPosition, estimate_portfolio_margin


def test_indian_fno_charges_buy_vs_sell():
    buy_c = calculate_indian_fno_charges("BUY", "CE", 65, 100.0)
    sell_c = calculate_indian_fno_charges("SELL", "CE", 65, 100.0)

    assert buy_c.brokerage == 20.0
    assert buy_c.stt == 0.0
    assert buy_c.stamp_duty > 0.0
    assert sell_c.stt > 0.0
    assert sell_c.stamp_duty == 0.0
    assert sell_c.total > buy_c.total


def test_hedge_relief_reduces_margin():
    naked_sell = [
        MarginPosition("NIFTY", "CE", 25500, -130, 120.0, 25450.0, 4.0, 14.0),
    ]
    hedged_spread = [
        MarginPosition("NIFTY", "CE", 25500, -130, 120.0, 25450.0, 4.0, 14.0),
        MarginPosition("NIFTY", "CE", 25700, 130, 45.0, 25450.0, 4.0, 14.0),
    ]
    m_naked = estimate_portfolio_margin(naked_sell)
    m_hedged = estimate_portfolio_margin(hedged_spread)
    assert m_hedged.total_margin_required < m_naked.total_margin_required
    assert m_hedged.span_margin < m_naked.span_margin
