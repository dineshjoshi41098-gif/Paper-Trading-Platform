from __future__ import annotations

import json
import sqlite3
from datetime import timedelta

from app.config import (
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    DEFAULT_CAPITAL,
    DEMO_EMAIL,
    DEMO_NAME,
    DEMO_PASSWORD,
    now_ist,
)
from app.db import hash_password
from app.engines.charges import calculate_indian_fno_charges
from app.engines.execution import format_canonical_symbol
from app.engines.nse_feed import feed_manager


def seed_initial_data(conn: sqlite3.Connection) -> None:
    """Create Admin account, Demo Trader (with rich sample history), and desk messages if missing."""
    now_dt = now_ist()
    now_str = now_dt.strftime("%d-%b-%Y %H:%M:%S IST")

    # 1. Admin account
    admin_row = conn.execute("SELECT id FROM users WHERE email = ?", (ADMIN_EMAIL,)).fetchone()
    if admin_row is None:
        conn.execute(
            "INSERT INTO users (email, name, password_hash, role, created_at) VALUES (?, ?, ?, 'admin', ?)",
            (ADMIN_EMAIL, "Platform Admin", hash_password(ADMIN_PASSWORD), now_str),
        )

    # 2. Demo Trader account
    demo_row = conn.execute("SELECT id FROM users WHERE email = ?", (DEMO_EMAIL,)).fetchone()
    if demo_row is not None:
        return

    cur = conn.execute(
        "INSERT INTO users (email, name, password_hash, role, created_at) VALUES (?, ?, ?, 'trader', ?)",
        (DEMO_EMAIL, DEMO_NAME, hash_password(DEMO_PASSWORD), now_str),
    )
    demo_user_id = int(cur.lastrowid or 0)

    strat_cur = conn.execute(
        """
        INSERT INTO strategies (user_id, name, slug, product_mode, initial_capital, created_at)
        VALUES (?, 'First strategy', 'demo-first-strategy', 'POSITIONAL', ?, ?)
        """,
        (demo_user_id, DEFAULT_CAPITAL, now_str),
    )
    strat_id = int(strat_cur.lastrowid or 0)

    # Seed realistic open Iron Condor / Credit Spread on current NIFTY expiry
    snap = feed_manager.get_chain("NIFTY")
    exp = snap.selected_expiry
    step = snap.strike_step
    atm = round(snap.spot / step) * step

    seed_open_legs = [
        (atm - 2 * step, "PE", -130, 0.96),  # Sell 2 lots ATM-100 PE
        (atm - 5 * step, "PE", 130, 1.04),   # Buy 2 lots ATM-250 PE hedge
        (atm + 2 * step, "CE", -130, 0.95),  # Sell 2 lots ATM+100 CE
        (atm + 5 * step, "CE", 130, 1.05),   # Buy 2 lots ATM+250 CE hedge
    ]

    for strike, opt, net_qty, entry_mult in seed_open_legs:
        ltp, _, _, _, _ = feed_manager.get_quote("NIFTY", exp, float(strike), opt)
        entry_p = round(max(1.0, ltp * entry_mult), 2)
        side = "BUY" if net_qty > 0 else "SELL"
        charges = calculate_indian_fno_charges(side, opt, abs(net_qty), entry_p)
        sym = format_canonical_symbol("NIFTY", exp, float(strike), opt)

        conn.execute(
            """
            INSERT INTO orders (
                strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
                side, qty, lots, order_type, fill_price, charges_json, total_charges, status, placed_at_ist
            ) VALUES (?, ?, ?, 'NIFTY', ?, ?, ?, ?, ?, ?, 'MARKET', ?, ?, ?, 'FILLED', ?)
            """,
            (
                strat_id,
                demo_user_id,
                sym,
                exp,
                float(strike),
                opt,
                side,
                abs(net_qty),
                abs(net_qty) // snap.lot_size,
                entry_p,
                json.dumps(charges.to_dict()),
                charges.total,
                now_str,
            ),
        )
        conn.execute(
            """
            INSERT INTO positions (
                strategy_id, symbol, underlying, expiry, strike, option_type,
                net_qty, avg_price, accrued_charges, updated_at
            ) VALUES (?, ?, 'NIFTY', ?, ?, ?, ?, ?, ?, ?)
            """,
            (strat_id, sym, exp, float(strike), opt, net_qty, entry_p, charges.total, now_str),
        )

    # Seed 6 days of closed history so Trade Log, Cumulative P&L & Calendar look rich right away
    sample_days = [
        (14, atm, "CE", 260, 142.50, 98.20),
        (11, atm - 100, "PE", 195, 118.40, 74.10),
        (9, atm + 100, "CE", 130, 88.00, 114.50),  # 1 losing day for realism
        (6, atm, "PE", 260, 155.80, 102.30),
        (3, atm + 150, "CE", 325, 92.60, 51.40),
        (1, atm - 150, "PE", 195, 108.90, 62.75),
    ]
    for days_ago, strike, opt, qty, entry_p, exit_p in sample_days:
        dt = now_dt - timedelta(days=days_ago)
        if dt.weekday() >= 5:
            dt = dt - timedelta(days=2)
        d_str = dt.strftime("%Y-%m-%d")
        ts = dt.strftime("%d-%b-%Y 14:42:10 IST")
        exp_hist = dt.strftime("%Y-%m-%d")
        sym = format_canonical_symbol("NIFTY", exp_hist, float(strike), opt)

        c_open = calculate_indian_fno_charges("SELL", opt, qty, entry_p)
        c_close = calculate_indian_fno_charges("BUY", opt, qty, exit_p)
        total_c = round(c_open.total + c_close.total, 2)
        gross = round((entry_p - exit_p) * qty, 2)  # Short option profit when price drops
        net = round(gross - total_c, 2)

        conn.execute(
            """
            INSERT INTO orders (
                strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
                side, qty, lots, order_type, fill_price, charges_json, total_charges, status, placed_at_ist
            ) VALUES (?, ?, ?, 'NIFTY', ?, ?, ?, 'SELL', ?, ?, 'MARKET', ?, ?, ?, 'FILLED', ?)
            """,
            (
                strat_id, demo_user_id, sym, exp_hist, float(strike), opt,
                qty, qty // 65, entry_p, json.dumps(c_open.to_dict()), c_open.total,
                dt.strftime("%d-%b-%Y 09:45:12 IST"),
            ),
        )
        conn.execute(
            """
            INSERT INTO orders (
                strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
                side, qty, lots, order_type, fill_price, charges_json, total_charges, status, placed_at_ist
            ) VALUES (?, ?, ?, 'NIFTY', ?, ?, ?, 'BUY', ?, ?, 'MARKET', ?, ?, ?, 'FILLED', ?)
            """,
            (
                strat_id, demo_user_id, sym, exp_hist, float(strike), opt,
                qty, qty // 65, exit_p, json.dumps(c_close.to_dict()), c_close.total, ts,
            ),
        )
        conn.execute(
            """
            INSERT INTO closed_trades (
                strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
                qty, entry_price, exit_price, gross_pnl, charges, net_pnl, closed_date_ist, closed_at_ist
            ) VALUES (?, ?, ?, 'NIFTY', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                strat_id, demo_user_id, sym, exp_hist, float(strike), opt,
                qty, entry_p, exit_p, gross, total_c, net, d_str, ts,
            ),
        )

    conn.execute(
        """
        INSERT INTO desk_messages (user_id, sender, title, body, created_at_ist, is_read)
        VALUES (?, 'DESK', 'Welcome to TradeDesk Paper', ?, ?, 0)
        """,
        (
            demo_user_id,
            "Your ₹10,00,000 practice book is ready. Toggle 24/7 Practice Mode in the header to test strategies anytime, or trade live 30-second NSE option chain ticks during 09:15–15:30 IST.",
            now_str,
        ),
    )
