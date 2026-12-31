from __future__ import annotations


def test_signup_strategies_basket_payoff_and_positions(client):
    # 1. Signup fresh user -> ₹10L capital
    r = client.post(
        "/api/auth/signup",
        json={"name": "Tester One", "email": "tester1@example.com", "password": "secret123", "visitor_id": "v_test_1"},
    )
    assert r.status_code == 200
    assert r.json()["user"]["role"] == "trader"

    # 2. Fetch strategies
    s_res = client.get("/api/strategies")
    assert s_res.status_code == 200
    strats = s_res.json()["strategies"]
    assert len(strats) == 1
    assert strats[0]["initial_capital"] == 1_000_000.0
    assert strats[0]["open_legs_count"] == 0
    sid = strats[0]["id"]

    # Confirm fresh signup starts at 0 trades
    tl0 = client.get(f"/api/trade-log?strategy_id={sid}")
    assert tl0.status_code == 200
    assert tl0.json()["kpis"]["closed_trips"] == 0
    assert len(tl0.json()["orders"]) == 0

    # 3. Fetch option chain (ATM ± 20 -> 41 strikes)
    ch = client.get("/api/market/chain?underlying=NIFTY")
    assert ch.status_code == 200
    chain = ch.json()
    assert len(chain["rows"]) == 41
    exp = chain["selected_expiry"]
    atm_strike = chain["rows"][20]["strike"]

    # 4. Compute projected payoff with T+0 & T+1 + PoP
    po = client.post(
        "/api/market/payoff",
        json={
            "underlying": "NIFTY",
            "strategy_id": sid,
            "target_spot": chain["spot"] + 300,
            "days_forward": 1.0,
            "legs": [
                {"underlying": "NIFTY", "expiry": exp, "strike": atm_strike, "option_type": "CE", "side": "BUY", "lots": 1}
            ],
        },
    )
    assert po.status_code == 200
    assert "t1_pnl" in po.json()["scenario"]
    assert "pop_pct" in po.json()

    # 5. Execute Bull Call Spread basket
    order_res = client.post(
        f"/api/strategies/{sid}/orders",
        json={
            "legs": [
                {"underlying": "NIFTY", "expiry": exp, "strike": atm_strike, "option_type": "CE", "side": "BUY", "lots": 1, "order_type": "MARKET"},
                {"underlying": "NIFTY", "expiry": exp, "strike": atm_strike + 150, "option_type": "CE", "side": "SELL", "lots": 1, "order_type": "MARKET"},
            ]
        },
    )
    assert order_res.status_code == 200
    assert len(order_res.json()["orders"]) == 2
    assert order_res.json()["strategy"]["open_legs_count"] == 2

    # 6. Square off entire strategy book
    sq = client.post("/api/positions/square-off", json={"strategy_id": sid})
    assert sq.status_code == 200
    assert sq.json()["strategy"]["open_legs_count"] == 0

    # 7. Trade log & CSV export
    tl = client.get(f"/api/trade-log?strategy_id={sid}")
    assert tl.status_code == 200
    assert tl.json()["kpis"]["closed_trips"] == 2
    assert tl.json()["charges_breakdown"]["filled_count"] == 4

    csv_r = client.get(f"/api/trade-log/csv?strategy_id={sid}")
    assert csv_r.status_code == 200
    assert "text/csv" in csv_r.headers["content-type"]
