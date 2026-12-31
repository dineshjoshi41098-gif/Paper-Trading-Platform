from __future__ import annotations

import json
import sqlite3
import uuid
from dataclasses import dataclass
from typing import Any

from app.config import INDEX_SPECS, QUOTE_STALENESS_SECONDS, format_ist, is_market_open, now_ist
from app.engines.charges import calculate_indian_fno_charges
from app.engines.margin import MarginPosition, estimate_portfolio_margin
from app.engines.nse_feed import MarketFeedManager


@dataclass
class OrderInput:
    underlying: str
    expiry: str
    strike: float
    option_type: str  # CE | PE | FUT
    side: str         # BUY | SELL
    lots: int
    order_type: str = "MARKET"  # MARKET | LIMIT
    limit_price: float | None = None
    rest_until_filled: bool = True
    sl_price: float | None = None
    target_price: float | None = None


def format_canonical_symbol(underlying: str, expiry: str, strike: float, option_type: str) -> str:
    opt = option_type.upper()
    compact_exp = expiry.replace("-", "")[2:]  # e.g. 261229
    if opt == "FUT":
        return f"{underlying.upper()}{compact_exp}FUT"
    strike_str = str(int(strike)) if float(strike).is_integer() else str(strike)
    return f"{underlying.upper()}{compact_exp}{strike_str}{opt}"


def is_practice_mode(conn: sqlite3.Connection) -> bool:
    row = conn.execute("SELECT value FROM app_settings WHERE key = 'practice_mode'").fetchone()
    return (row["value"] if row else "on") == "on"


def compute_strategy_summary(
    conn: sqlite3.Connection,
    strategy_row: sqlite3.Row,
    feed: MarketFeedManager,
) -> dict[str, Any]:
    sid = int(strategy_row["id"])
    initial_cap = float(strategy_row["initial_capital"])

    closed_row = conn.execute(
        "SELECT COALESCE(SUM(net_pnl), 0) AS booked_all, COALESCE(SUM(charges), 0) AS closed_charges FROM closed_trades WHERE strategy_id = ?",
        (sid,),
    ).fetchone()
    booked_all = float(closed_row["booked_all"])

    today_str = now_ist().strftime("%Y-%m-%d")
    today_closed_row = conn.execute(
        "SELECT COALESCE(SUM(net_pnl), 0) AS booked_today FROM closed_trades WHERE strategy_id = ? AND closed_date_ist = ?",
        (sid, today_str),
    ).fetchone()
    booked_today = float(today_closed_row["booked_today"])

    pos_rows = conn.execute(
        "SELECT * FROM positions WHERE strategy_id = ? AND net_qty != 0 ORDER BY id ASC",
        (sid,),
    ).fetchall()

    open_pnl = 0.0
    net_premium = 0.0
    margin_inputs: list[MarginPosition] = []
    enriched_positions: list[dict[str, object]] = []

    for p in pos_rows:
        ltp, iv, dte, spot, _ = feed.get_quote(
            p["underlying"], p["expiry"], float(p["strike"]), p["option_type"]
        )
        net_qty = int(p["net_qty"])
        avg_price = float(p["avg_price"])
        pnl = round((ltp - avg_price) * net_qty, 2)
        open_pnl += pnl
        # Net credit (+) if sold, debit (-) if bought
        net_premium += (-avg_price * net_qty)
        margin_inputs.append(
            MarginPosition(
                underlying=p["underlying"],
                option_type=p["option_type"],
                strike=float(p["strike"]),
                net_qty=net_qty,
                avg_price=avg_price,
                spot=spot,
                dte_days=dte,
                iv_pct=iv,
            )
        )
        enriched_positions.append(
            {
                "id": p["id"],
                "strategy_id": sid,
                "symbol": p["symbol"],
                "underlying": p["underlying"],
                "expiry": p["expiry"],
                "strike": float(p["strike"]),
                "option_type": p["option_type"],
                "net_qty": net_qty,
                "avg_price": round(avg_price, 2),
                "ltp": round(ltp, 2),
                "open_pnl": pnl,
                "accrued_charges": round(float(p["accrued_charges"]), 2),
                "iv": round(iv, 2),
                "dte_days": round(dte, 2),
            }
        )

    margin_summary = estimate_portfolio_margin(margin_inputs)
    equity = round(initial_cap + booked_all, 2)
    margin_used = margin_summary.total_margin_required
    free_margin = round(equity - margin_used, 2)
    margin_pct = round((margin_used / max(equity, 1.0)) * 100.0, 1)

    working_cnt = conn.execute(
        "SELECT COUNT(*) AS cnt FROM orders WHERE strategy_id = ? AND status = 'WORKING'",
        (sid,),
    ).fetchone()["cnt"]

    last_order = conn.execute(
        "SELECT placed_at_ist FROM orders WHERE strategy_id = ? ORDER BY id DESC LIMIT 1",
        (sid,),
    ).fetchone()

    return {
        "id": sid,
        "name": strategy_row["name"],
        "slug": strategy_row["slug"],
        "product_mode": strategy_row["product_mode"],
        "initial_capital": initial_cap,
        "balance": equity,
        "booked_pnl": round(booked_all, 2),
        "open_pnl": round(open_pnl, 2),
        "net_pnl": round(booked_all + open_pnl, 2),
        "day_pnl": round(booked_today + open_pnl, 2),
        "return_pct": round(((booked_all + open_pnl) / max(initial_cap, 1.0)) * 100.0, 2),
        "open_legs_count": len(enriched_positions),
        "working_orders_count": int(working_cnt),
        "net_premium": round(net_premium, 2),
        "margin_used": margin_used,
        "span_margin": margin_summary.span_margin,
        "exposure_margin": margin_summary.exposure_margin,
        "free_margin": free_margin,
        "margin_pct": margin_pct,
        "last_trade_at": last_order["placed_at_ist"] if last_order else "No trades yet",
        "positions": enriched_positions,
    }


def _record_rejected_order(
    conn: sqlite3.Connection,
    strategy_id: int,
    user_id: int,
    item: OrderInput,
    lot_size: int,
    reason: str,
) -> int:
    symbol = format_canonical_symbol(item.underlying, item.expiry, item.strike, item.option_type)
    cur = conn.execute(
        """
        INSERT INTO orders (
            strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
            side, qty, lots, order_type, limit_price, rest_until_filled,
            sl_price, target_price, status, reject_reason, placed_at_ist
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'REJECTED', ?, ?)
        """,
        (
            strategy_id,
            user_id,
            symbol,
            item.underlying.upper(),
            item.expiry,
            item.strike,
            item.option_type.upper(),
            item.side.upper(),
            item.lots * lot_size,
            item.lots,
            item.order_type.upper(),
            item.limit_price,
            1 if item.rest_until_filled else 0,
            item.sl_price,
            item.target_price,
            reason,
            format_ist(),
        ),
    )
    return int(cur.lastrowid or 0)


def _apply_fill_to_positions(
    conn: sqlite3.Connection,
    strategy_id: int,
    user_id: int,
    symbol: str,
    underlying: str,
    expiry: str,
    strike: float,
    option_type: str,
    side: str,
    qty: int,
    fill_price: float,
    order_charges: float,
    ts_ist: str,
) -> None:
    signed_fill = qty if side.upper() == "BUY" else -qty
    existing = conn.execute(
        "SELECT * FROM positions WHERE strategy_id = ? AND symbol = ?",
        (strategy_id, symbol),
    ).fetchone()

    if existing is None or int(existing["net_qty"]) == 0:
        if existing is None:
            conn.execute(
                """
                INSERT INTO positions (
                    strategy_id, symbol, underlying, expiry, strike, option_type,
                    net_qty, avg_price, accrued_charges, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    strategy_id,
                    symbol,
                    underlying,
                    expiry,
                    strike,
                    option_type,
                    signed_fill,
                    fill_price,
                    order_charges,
                    ts_ist,
                ),
            )
        else:
            conn.execute(
                """
                UPDATE positions
                SET net_qty = ?, avg_price = ?, accrued_charges = ?, updated_at = ?
                WHERE id = ?
                """,
                (signed_fill, fill_price, order_charges, ts_ist, existing["id"]),
            )
        return

    cur_qty = int(existing["net_qty"])
    cur_avg = float(existing["avg_price"])
    cur_accrued = float(existing["accrued_charges"])

    # Same direction -> scale average price & accumulate charges
    if (cur_qty > 0 and signed_fill > 0) or (cur_qty < 0 and signed_fill < 0):
        new_qty = cur_qty + signed_fill
        new_avg = ((abs(cur_qty) * cur_avg) + (abs(signed_fill) * fill_price)) / abs(new_qty)
        conn.execute(
            "UPDATE positions SET net_qty = ?, avg_price = ?, accrued_charges = ?, updated_at = ? WHERE id = ?",
            (new_qty, round(new_avg, 4), round(cur_accrued + order_charges, 2), ts_ist, existing["id"]),
        )
        return

    # Opposite direction -> close part or all (and flip if oversized)
    closed_abs = min(abs(cur_qty), abs(signed_fill))
    direction_sign = 1 if cur_qty > 0 else -1
    gross_pnl = (fill_price - cur_avg) * closed_abs * direction_sign

    entry_charge_share = cur_accrued * (closed_abs / abs(cur_qty))
    exit_charge_share = order_charges * (closed_abs / abs(signed_fill))
    trip_charges = round(entry_charge_share + exit_charge_share, 2)
    net_pnl = round(gross_pnl - trip_charges, 2)

    closed_date = now_ist().strftime("%Y-%m-%d")
    conn.execute(
        """
        INSERT INTO closed_trades (
            strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
            qty, entry_price, exit_price, gross_pnl, charges, net_pnl, closed_date_ist, closed_at_ist
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            strategy_id,
            user_id,
            symbol,
            underlying,
            expiry,
            strike,
            option_type,
            closed_abs,
            round(cur_avg, 2),
            round(fill_price, 2),
            round(gross_pnl, 2),
            trip_charges,
            net_pnl,
            closed_date,
            ts_ist,
        ),
    )

    new_qty = cur_qty + signed_fill
    if new_qty == 0:
        conn.execute("DELETE FROM positions WHERE id = ?", (existing["id"],))
    elif (cur_qty > 0 and new_qty > 0) or (cur_qty < 0 and new_qty < 0):
        rem_accrued = max(0.0, cur_accrued - entry_charge_share)
        conn.execute(
            "UPDATE positions SET net_qty = ?, accrued_charges = ?, updated_at = ? WHERE id = ?",
            (new_qty, round(rem_accrued, 2), ts_ist, existing["id"]),
        )
    else:
        # Position flipped sign
        rem_exit_charges = max(0.0, order_charges - exit_charge_share)
        conn.execute(
            "UPDATE positions SET net_qty = ?, avg_price = ?, accrued_charges = ?, updated_at = ? WHERE id = ?",
            (new_qty, fill_price, round(rem_exit_charges, 2), ts_ist, existing["id"]),
        )


def execute_orders_basket(
    conn: sqlite3.Connection,
    strategy_row: sqlite3.Row,
    user_id: int,
    items: list[OrderInput],
    feed: MarketFeedManager,
) -> dict[str, object]:
    """Execute a single order or multi-leg basket atomically with realistic margin & charges."""
    if not items:
        return {"ok": False, "error": "Basket is empty", "orders": []}

    strategy_id = int(strategy_row["id"])
    practice = is_practice_mode(conn)
    ts_ist = format_ist()

    # 1. Market hours gate (when Practice Mode is OFF)
    if not practice and not is_market_open():
        rejected_ids = []
        for item in items:
            spec = INDEX_SPECS.get(item.underlying.upper())
            lot_size = spec.lot_size if spec else 65
            rejected_ids.append(
                _record_rejected_order(
                    conn,
                    strategy_id,
                    user_id,
                    item,
                    lot_size,
                    "Market closed (09:15–15:30 IST). Enable 24/7 Practice Mode to test anytime.",
                )
            )
        return {
            "ok": False,
            "error": "Market is closed (09:15–15:30 IST). Enable 24/7 Practice Mode in the header to practice after hours.",
            "rejected_ids": rejected_ids,
        }

    # 2. Validate lots & fetch quotes
    resolved_legs: list[tuple[OrderInput, str, int, float, float, float, float]] = []
    for item in items:
        sym_u = item.underlying.upper()
        if sym_u not in INDEX_SPECS:
            return {"ok": False, "error": f"Unsupported underlying {item.underlying}"}
        spec = INDEX_SPECS[sym_u]
        if item.lots <= 0 or item.lots > 500:
            return {"ok": False, "error": "Lots must be between 1 and 500."}
        if item.side.upper() not in ("BUY", "SELL"):
            return {"ok": False, "error": "Side must be BUY or SELL."}
        if item.option_type.upper() not in ("CE", "PE", "FUT"):
            return {"ok": False, "error": "Option type must be CE, PE, or FUT."}

        ltp, iv, dte, spot, age_sec = feed.get_quote(sym_u, item.expiry, item.strike, item.option_type)
        if not practice and age_sec > QUOTE_STALENESS_SECONDS:
            _record_rejected_order(
                conn,
                strategy_id,
                user_id,
                item,
                spec.lot_size,
                f"Quote stale ({age_sec}s > {QUOTE_STALENESS_SECONDS}s limit).",
            )
            return {"ok": False, "error": f"Quote stale ({age_sec}s). Waiting for fresh NSE tick."}

        canonical = format_canonical_symbol(sym_u, item.expiry, item.strike, item.option_type)
        qty = item.lots * spec.lot_size
        resolved_legs.append((item, canonical, qty, ltp, iv, dte, spot))

    # 3. Simulate post-trade portfolio margin (with hedge relief across all basket legs!)
    summary_before = compute_strategy_summary(conn, strategy_row, feed)
    equity = float(summary_before["balance"])
    margin_before = float(summary_before["margin_used"])

    simulated_pos: dict[str, MarginPosition] = {}
    for pos in summary_before["positions"]:
        simulated_pos[pos["symbol"]] = MarginPosition(
            underlying=pos["underlying"],
            option_type=pos["option_type"],
            strike=float(pos["strike"]),
            net_qty=int(pos["net_qty"]),
            avg_price=float(pos["avg_price"]),
            spot=feed.get_quote(pos["underlying"], pos["expiry"], float(pos["strike"]), pos["option_type"])[3],
            dte_days=float(pos["dte_days"]),
            iv_pct=float(pos["iv"]),
        )

    for item, canonical, qty, ltp, iv, dte, spot in resolved_legs:
        delta_qty = qty if item.side.upper() == "BUY" else -qty
        existing = simulated_pos.get(canonical)
        if existing:
            new_qty = existing.net_qty + delta_qty
            if new_qty == 0:
                simulated_pos.pop(canonical, None)
            else:
                simulated_pos[canonical] = MarginPosition(
                    underlying=existing.underlying,
                    option_type=existing.option_type,
                    strike=existing.strike,
                    net_qty=new_qty,
                    avg_price=ltp,
                    spot=spot,
                    dte_days=dte,
                    iv_pct=iv,
                )
        else:
            simulated_pos[canonical] = MarginPosition(
                underlying=item.underlying.upper(),
                option_type=item.option_type.upper(),
                strike=item.strike,
                net_qty=delta_qty,
                avg_price=ltp,
                spot=spot,
                dte_days=dte,
                iv_pct=iv,
            )

    projected_margin = estimate_portfolio_margin(list(simulated_pos.values())).total_margin_required
    # Only block if order INCREASES margin beyond available equity
    if projected_margin > margin_before and projected_margin > equity:
        for item, _, _, _, _, _, _ in resolved_legs:
            spec = INDEX_SPECS[item.underlying.upper()]
            _record_rejected_order(
                conn,
                strategy_id,
                user_id,
                item,
                spec.lot_size,
                f"Insufficient margin: requires ₹{projected_margin:,.0f}, equity ₹{equity:,.0f}",
            )
        return {
            "ok": False,
            "error": (
                f"Insufficient margin! Strategy requires ₹{projected_margin:,.0f} "
                f"but virtual equity is ₹{equity:,.0f}."
            ),
        }

    # 4. Execute or rest each leg
    results: list[dict[str, object]] = []
    for item, canonical, qty, ltp, _, _, _ in resolved_legs:
        otype = item.order_type.upper()
        side = item.side.upper()
        opt_type = item.option_type.upper()
        limit_p = item.limit_price

        should_fill_now = True
        fill_price = ltp

        if otype == "LIMIT":
            if limit_p is None or limit_p <= 0:
                return {"ok": False, "error": f"Valid limit price required for {canonical}"}
            if side == "BUY" and ltp <= limit_p:
                fill_price = ltp
            elif side == "SELL" and ltp >= limit_p:
                fill_price = ltp
            else:
                should_fill_now = False

        if should_fill_now:
            charges = calculate_indian_fno_charges(side, opt_type, qty, fill_price)
            cur = conn.execute(
                """
                INSERT INTO orders (
                    strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
                    side, qty, lots, order_type, limit_price, rest_until_filled,
                    sl_price, target_price, fill_price, charges_json, total_charges,
                    status, placed_at_ist
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'FILLED', ?)
                """,
                (
                    strategy_id,
                    user_id,
                    canonical,
                    item.underlying.upper(),
                    item.expiry,
                    item.strike,
                    opt_type,
                    side,
                    qty,
                    item.lots,
                    otype,
                    limit_p,
                    1 if item.rest_until_filled else 0,
                    item.sl_price,
                    item.target_price,
                    fill_price,
                    json.dumps(charges.to_dict()),
                    charges.total,
                    ts_ist,
                ),
            )
            order_id = int(cur.lastrowid or 0)
            _apply_fill_to_positions(
                conn,
                strategy_id,
                user_id,
                canonical,
                item.underlying.upper(),
                item.expiry,
                item.strike,
                opt_type,
                side,
                qty,
                fill_price,
                charges.total,
                ts_ist,
            )

            # Spawn OCO Stop-Loss and/or Target exit orders
            if (item.sl_price and item.sl_price > 0) or (item.target_price and item.target_price > 0):
                oco_group = f"oco_{uuid.uuid4().hex[:10]}"
                exit_side = "SELL" if side == "BUY" else "BUY"
                if item.sl_price and item.sl_price > 0:
                    conn.execute(
                        """
                        INSERT INTO orders (
                            strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
                            side, qty, lots, order_type, limit_price, rest_until_filled,
                            oco_group_id, oco_role, parent_order_id, status, placed_at_ist
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'LIMIT', ?, 1, ?, 'SL', ?, 'WORKING', ?)
                        """,
                        (
                            strategy_id,
                            user_id,
                            canonical,
                            item.underlying.upper(),
                            item.expiry,
                            item.strike,
                            opt_type,
                            exit_side,
                            qty,
                            item.lots,
                            item.sl_price,
                            oco_group,
                            order_id,
                            ts_ist,
                        ),
                    )
                if item.target_price and item.target_price > 0:
                    conn.execute(
                        """
                        INSERT INTO orders (
                            strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
                            side, qty, lots, order_type, limit_price, rest_until_filled,
                            oco_group_id, oco_role, parent_order_id, status, placed_at_ist
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'LIMIT', ?, 1, ?, 'TARGET', ?, 'WORKING', ?)
                        """,
                        (
                            strategy_id,
                            user_id,
                            canonical,
                            item.underlying.upper(),
                            item.expiry,
                            item.strike,
                            opt_type,
                            exit_side,
                            qty,
                            item.lots,
                            item.target_price,
                            oco_group,
                            order_id,
                            ts_ist,
                        ),
                    )

            results.append({"id": order_id, "symbol": canonical, "status": "FILLED", "fill_price": fill_price, "charges": charges.total})
        else:
            if not item.rest_until_filled:
                oid = _record_rejected_order(
                    conn,
                    strategy_id,
                    user_id,
                    item,
                    qty // item.lots,
                    f"Limit price ₹{limit_p} not matched (LTP ₹{ltp}) and resting disabled.",
                )
                results.append({"id": oid, "symbol": canonical, "status": "REJECTED", "fill_price": None})
            else:
                cur = conn.execute(
                    """
                    INSERT INTO orders (
                        strategy_id, user_id, symbol, underlying, expiry, strike, option_type,
                        side, qty, lots, order_type, limit_price, rest_until_filled,
                        sl_price, target_price, status, placed_at_ist
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'LIMIT', ?, 1, ?, ?, 'WORKING', ?)
                    """,
                    (
                        strategy_id,
                        user_id,
                        canonical,
                        item.underlying.upper(),
                        item.expiry,
                        item.strike,
                        opt_type,
                        side,
                        qty,
                        item.lots,
                        limit_p,
                        item.sl_price,
                        item.target_price,
                        ts_ist,
                    ),
                )
                results.append({"id": int(cur.lastrowid or 0), "symbol": canonical, "status": "WORKING", "limit_price": limit_p})

    return {"ok": True, "orders": results}


def process_working_orders(conn: sqlite3.Connection, feed: MarketFeedManager) -> int:
    """Check all WORKING limit & OCO SL/Target orders against live prices; returns fill count."""
    working = conn.execute("SELECT * FROM orders WHERE status = 'WORKING' ORDER BY id ASC").fetchall()
    filled_count = 0
    ts_ist = format_ist()

    for ord_row in working:
        # Skip if already cancelled earlier in this loop via OCO
        fresh = conn.execute("SELECT status FROM orders WHERE id = ?", (ord_row["id"],)).fetchone()
        if not fresh or fresh["status"] != "WORKING":
            continue

        ltp, _, _, _, _ = feed.get_quote(
            ord_row["underlying"], ord_row["expiry"], float(ord_row["strike"]), ord_row["option_type"]
        )
        limit_p = float(ord_row["limit_price"] or 0)
        if limit_p <= 0:
            continue

        side = ord_row["side"].upper()
        oco_role = ord_row["oco_role"]
        triggered = False

        if oco_role == "SL":
            # SL triggers when price moves against the position
            # If exit_side is SELL (we are LONG): SL triggers when ltp <= sl_price
            # If exit_side is BUY (we are SHORT): SL triggers when ltp >= sl_price
            if (side == "SELL" and ltp <= limit_p) or (side == "BUY" and ltp >= limit_p):
                triggered = True
        else:
            # Normal resting LIMIT or TARGET
            if (side == "BUY" and ltp <= limit_p) or (side == "SELL" and ltp >= limit_p):
                triggered = True

        if not triggered:
            continue

        qty = int(ord_row["qty"])
        charges = calculate_indian_fno_charges(side, ord_row["option_type"], qty, ltp)
        conn.execute(
            """
            UPDATE orders
            SET status = 'FILLED', fill_price = ?, charges_json = ?, total_charges = ?, placed_at_ist = ?
            WHERE id = ?
            """,
            (ltp, json.dumps(charges.to_dict()), charges.total, ts_ist, ord_row["id"]),
        )
        _apply_fill_to_positions(
            conn,
            int(ord_row["strategy_id"]),
            int(ord_row["user_id"]),
            ord_row["symbol"],
            ord_row["underlying"],
            ord_row["expiry"],
            float(ord_row["strike"]),
            ord_row["option_type"],
            side,
            qty,
            ltp,
            charges.total,
            ts_ist,
        )

        # Cancel OCO sibling if present
        if ord_row["oco_group_id"]:
            conn.execute(
                """
                UPDATE orders
                SET status = 'CANCELLED', reject_reason = 'Cancelled by OCO sibling fill'
                WHERE oco_group_id = ? AND id != ? AND status = 'WORKING'
                """,
                (ord_row["oco_group_id"], ord_row["id"]),
            )
        filled_count += 1

    return filled_count
