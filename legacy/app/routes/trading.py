from __future__ import annotations

import csv
import io
import json
import secrets
import sqlite3
from typing import Any, cast

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field

from app.config import DEFAULT_CAPITAL, format_ist, now_ist
from app.engines.execution import (
    OrderInput,
    compute_strategy_summary,
    execute_orders_basket,
)
from app.engines.nse_feed import feed_manager
from app.routes.auth import UserInfo, get_current_user, get_db

router = APIRouter(prefix="/api", tags=["trading"])


class CreateStrategyRequest(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    product_mode: str = Field(default="POSITIONAL")


class OrderItemRequest(BaseModel):
    underlying: str = "NIFTY"
    expiry: str
    strike: float
    option_type: str
    side: str
    lots: int = Field(ge=1, le=500)
    order_type: str = "MARKET"
    limit_price: float | None = None
    rest_until_filled: bool = True
    sl_price: float | None = None
    target_price: float | None = None


class PlaceBasketRequest(BaseModel):
    legs: list[OrderItemRequest] = Field(min_length=1, max_length=20)


class SquareOffRequest(BaseModel):
    strategy_id: int
    symbol: str | None = None  # None = square off entire strategy


class DeskMessageRequest(BaseModel):
    body: str = Field(min_length=1, max_length=1000)


def _get_owned_strategy(conn: sqlite3.Connection, strategy_id: int, user_id: int) -> sqlite3.Row:
    row = conn.execute(
        "SELECT * FROM strategies WHERE id = ? AND user_id = ?",
        (strategy_id, user_id),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Strategy not found")
    return cast(sqlite3.Row, row)


@router.get("/strategies")
def list_strategies(
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    rows = conn.execute(
        "SELECT * FROM strategies WHERE user_id = ? ORDER BY id ASC",
        (user["id"],),
    ).fetchall()
    summaries = [compute_strategy_summary(conn, r, feed_manager) for r in rows]
    return {"strategies": summaries}


@router.post("/strategies")
def create_strategy(
    body: CreateStrategyRequest,
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    mode = body.product_mode.upper()
    if mode not in ("POSITIONAL", "INTRADAY"):
        mode = "POSITIONAL"
    clean_name = body.name.strip()
    slug = f"u{user['id']}-{clean_name.lower().replace(' ', '-')[:20]}-{secrets.token_hex(3)}"
    cur = conn.execute(
        """
        INSERT INTO strategies (user_id, name, slug, product_mode, initial_capital, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (user["id"], clean_name, slug, mode, DEFAULT_CAPITAL, format_ist()),
    )
    row = conn.execute("SELECT * FROM strategies WHERE id = ?", (cur.lastrowid,)).fetchone()
    return {"strategy": compute_strategy_summary(conn, row, feed_manager)}


@router.post("/strategies/{strategy_id}/test-trade")
def try_test_trade(
    strategy_id: int,
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    strat = _get_owned_strategy(conn, strategy_id, user["id"])
    snap = feed_manager.get_chain("NIFTY")
    atm = round(snap.spot / snap.strike_step) * snap.strike_step
    buy_res = execute_orders_basket(
        conn,
        strat,
        user["id"],
        [OrderInput("NIFTY", snap.selected_expiry, float(atm), "CE", "BUY", 1, "MARKET")],
        feed_manager,
    )
    if not buy_res.get("ok"):
        return buy_res
    sell_res = execute_orders_basket(
        conn,
        strat,
        user["id"],
        [OrderInput("NIFTY", snap.selected_expiry, float(atm), "CE", "SELL", 1, "MARKET")],
        feed_manager,
    )
    return {"ok": True, "buy": buy_res, "sell": sell_res, "symbol": f"NIFTY {int(atm)} CE"}


@router.post("/strategies/{strategy_id}/reset")
def reset_strategy(
    strategy_id: int,
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    strat = _get_owned_strategy(conn, strategy_id, user["id"])
    conn.execute("DELETE FROM positions WHERE strategy_id = ?", (strat["id"],))
    conn.execute("DELETE FROM orders WHERE strategy_id = ?", (strat["id"],))
    conn.execute("DELETE FROM closed_trades WHERE strategy_id = ?", (strat["id"],))
    return {"ok": True, "strategy": compute_strategy_summary(conn, strat, feed_manager)}


@router.post("/strategies/{strategy_id}/orders")
def place_orders(
    strategy_id: int,
    body: PlaceBasketRequest,
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    strat = _get_owned_strategy(conn, strategy_id, user["id"])
    items = [
        OrderInput(
            underlying=leg.underlying,
            expiry=leg.expiry,
            strike=leg.strike,
            option_type=leg.option_type,
            side=leg.side,
            lots=leg.lots,
            order_type=leg.order_type,
            limit_price=leg.limit_price,
            rest_until_filled=leg.rest_until_filled,
            sl_price=leg.sl_price,
            target_price=leg.target_price,
        )
        for leg in body.legs
    ]
    res = execute_orders_basket(conn, strat, user["id"], items, feed_manager)
    if not res.get("ok"):
        raise HTTPException(status_code=400, detail=str(res.get("error", "Order rejected")))
    return {
        **res,
        "strategy": compute_strategy_summary(conn, strat, feed_manager),
    }


@router.delete("/orders/{order_id}")
def cancel_order(
    order_id: int,
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    row = conn.execute(
        "SELECT id, status FROM orders WHERE id = ? AND user_id = ?",
        (order_id, user["id"]),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Order not found")
    if row["status"] != "WORKING":
        raise HTTPException(status_code=400, detail="Only working orders can be cancelled")
    conn.execute(
        "UPDATE orders SET status = 'CANCELLED', reject_reason = 'Cancelled by trader' WHERE id = ?",
        (order_id,),
    )
    return {"ok": True}


@router.get("/positions")
def list_positions(
    strategy_id: int | None = None,
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    if strategy_id is not None:
        strat_rows = [_get_owned_strategy(conn, strategy_id, user["id"])]
    else:
        strat_rows = conn.execute(
            "SELECT * FROM strategies WHERE user_id = ? ORDER BY id ASC",
            (user["id"],),
        ).fetchall()

    books = [compute_strategy_summary(conn, s, feed_manager) for s in strat_rows]
    total_open_pnl = round(sum(float(b["open_pnl"]) for b in books), 2)
    total_booked_today = round(sum(float(b["day_pnl"]) - float(b["open_pnl"]) for b in books), 2)
    total_open_legs = sum(int(b["open_legs_count"]) for b in books)

    working_query = """
        SELECT o.*, s.name AS strategy_name
        FROM orders o
        JOIN strategies s ON s.id = o.strategy_id
        WHERE o.user_id = ? AND o.status = 'WORKING'
    """
    params: list[object] = [user["id"]]
    if strategy_id is not None:
        working_query += " AND o.strategy_id = ?"
        params.append(strategy_id)
    working_query += " ORDER BY o.id DESC"
    pending_orders = [dict(r) for r in conn.execute(working_query, params).fetchall()]

    recent_orders_query = """
        SELECT o.*, s.name AS strategy_name
        FROM orders o
        JOIN strategies s ON s.id = o.strategy_id
        WHERE o.user_id = ?
    """
    rparams: list[object] = [user["id"]]
    if strategy_id is not None:
        recent_orders_query += " AND o.strategy_id = ?"
        rparams.append(strategy_id)
    recent_orders_query += " ORDER BY o.id DESC LIMIT 50"
    recent_orders = [dict(r) for r in conn.execute(recent_orders_query, rparams).fetchall()]

    return {
        "summary": {
            "open_pnl": total_open_pnl,
            "booked_today": total_booked_today,
            "open_legs": total_open_legs,
            "pending_orders": len(pending_orders),
        },
        "books": books,
        "pending_orders": pending_orders,
        "recent_orders": recent_orders,
    }


@router.post("/positions/square-off")
def square_off(
    body: SquareOffRequest,
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    strat = _get_owned_strategy(conn, body.strategy_id, user["id"])
    if body.symbol:
        rows = conn.execute(
            "SELECT * FROM positions WHERE strategy_id = ? AND symbol = ? AND net_qty != 0",
            (strat["id"], body.symbol),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM positions WHERE strategy_id = ? AND net_qty != 0",
            (strat["id"],),
        ).fetchall()

    if not rows:
        raise HTTPException(status_code=404, detail="No matching open position to close")

    exit_items: list[OrderInput] = []
    for p in rows:
        net_qty = int(p["net_qty"])
        snap = feed_manager.get_chain(p["underlying"], p["expiry"])
        lots = max(1, abs(net_qty) // snap.lot_size)
        exit_items.append(
            OrderInput(
                underlying=p["underlying"],
                expiry=p["expiry"],
                strike=float(p["strike"]),
                option_type=p["option_type"],
                side="SELL" if net_qty > 0 else "BUY",
                lots=lots,
                order_type="MARKET",
            )
        )

    res = execute_orders_basket(conn, strat, user["id"], exit_items, feed_manager)
    if not res.get("ok"):
        raise HTTPException(status_code=400, detail=str(res.get("error", "Square-off failed")))
    return {"ok": True, "strategy": compute_strategy_summary(conn, strat, feed_manager)}


@router.get("/trade-log")
def get_trade_log(
    strategy_id: int | None = None,
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    uid = user["id"]
    where_strat = "AND strategy_id = ?" if strategy_id is not None else ""
    params: tuple[object, ...] = (uid, strategy_id) if strategy_id is not None else (uid,)

    closed_rows = conn.execute(
        f"SELECT * FROM closed_trades WHERE user_id = ? {where_strat} ORDER BY closed_date_ist ASC, id ASC",
        params,
    ).fetchall()

    order_rows = conn.execute(
        f"""
        SELECT o.*, s.name AS strategy_name
        FROM orders o
        JOIN strategies s ON s.id = o.strategy_id
        WHERE o.user_id = ? {where_strat.replace('strategy_id', 'o.strategy_id')}
        ORDER BY o.id DESC LIMIT 200
        """,
        params,
    ).fetchall()

    pos_rows = conn.execute(
        f"""
        SELECT p.accrued_charges
        FROM positions p
        JOIN strategies s ON s.id = p.strategy_id
        WHERE s.user_id = ? {where_strat.replace('strategy_id', 'p.strategy_id')}
        """,
        params,
    ).fetchall()

    # Daily P&L aggregation
    daily_map: dict[str, dict[str, Any]] = {}
    for c in closed_rows:
        d = c["closed_date_ist"]
        entry = daily_map.setdefault(
            d,
            {"day": d, "gross_pnl": 0.0, "charges": 0.0, "net_pnl": 0.0, "closes": 0, "trades": []},
        )
        entry["gross_pnl"] = round(float(entry["gross_pnl"]) + float(c["gross_pnl"]), 2)
        entry["charges"] = round(float(entry["charges"]) + float(c["charges"]), 2)
        entry["net_pnl"] = round(float(entry["net_pnl"]) + float(c["net_pnl"]), 2)
        entry["closes"] = int(entry["closes"]) + 1
        entry["trades"].append(dict(c))

    daily_list = sorted(daily_map.values(), key=lambda x: str(x["day"]), reverse=True)

    # Cumulative P&L curve
    cum = 0.0
    cum_points: list[dict[str, object]] = []
    for d_row in sorted(daily_map.values(), key=lambda x: str(x["day"])):
        cum = round(cum + float(d_row["net_pnl"]), 2)
        cum_points.append({"day": d_row["day"], "cumulative_pnl": cum, "day_pnl": d_row["net_pnl"]})

    all_time_net = round(sum(float(c["net_pnl"]) for c in closed_rows), 2)
    closed_charges = round(sum(float(c["charges"]) for c in closed_rows), 2)
    open_accrued_charges = round(sum(float(p["accrued_charges"]) for p in pos_rows), 2)

    up_days = sum(1 for d in daily_list if float(d["net_pnl"]) > 0)
    down_days = sum(1 for d in daily_list if float(d["net_pnl"]) < 0)
    total_days = len(daily_list)
    win_days_pct = round((up_days / total_days) * 100.0, 1) if total_days > 0 else 0.0
    best_day = max(daily_list, key=lambda d: float(d["net_pnl"])) if daily_list else None
    worst_day = min(daily_list, key=lambda d: float(d["net_pnl"])) if daily_list else None
    avg_day = round(all_time_net / total_days, 2) if total_days > 0 else 0.0

    # Aggregate charge stack from FILLED orders
    stack = {
        "brokerage": 0.0,
        "stt": 0.0,
        "exchange_txn": 0.0,
        "sebi": 0.0,
        "ipft": 0.0,
        "stamp_duty": 0.0,
        "gst": 0.0,
        "total": 0.0,
    }
    filled_count = 0
    for o in order_rows:
        if o["status"] == "FILLED":
            filled_count += 1
            try:
                cj = json.loads(o["charges_json"] or "{}")
                for k in stack:
                    stack[k] = round(stack[k] + float(cj.get(k, 0.0)), 2)
            except (ValueError, TypeError):
                pass

    return {
        "kpis": {
            "all_time_net_pnl": all_time_net,
            "closed_trips": len(closed_rows),
            "winning_days_pct": win_days_pct,
            "up_days": up_days,
            "down_days": down_days,
            "total_days": total_days,
            "best_day": {"day": best_day["day"], "net_pnl": best_day["net_pnl"]} if best_day else None,
            "worst_day": {"day": worst_day["day"], "net_pnl": worst_day["net_pnl"]} if worst_day else None,
            "avg_per_day": avg_day,
            "closed_charges": closed_charges,
        },
        "orders": [dict(o) for o in order_rows],
        "daily_pnl": daily_list,
        "cumulative_pnl": cum_points,
        "charges_breakdown": {
            **stack,
            "filled_count": filled_count,
            "closed_deducted": closed_charges,
            "open_accrued": open_accrued_charges,
        },
        "current_month": now_ist().strftime("%Y-%m"),
    }


@router.get("/trade-log/csv")
def export_trade_log_csv(
    strategy_id: int | None = None,
    user: UserInfo = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> Response:
    uid = user["id"]
    where_strat = "AND o.strategy_id = ?" if strategy_id is not None else ""
    params: tuple[object, ...] = (uid, strategy_id) if strategy_id is not None else (uid,)
    rows = conn.execute(
        f"""
        SELECT o.placed_at_ist, s.name AS strategy, o.symbol, o.side, o.qty, o.order_type, o.fill_price, o.total_charges, o.status, o.reject_reason
        FROM orders o
        JOIN strategies s ON s.id = o.strategy_id
        WHERE o.user_id = ? {where_strat}
        ORDER BY o.id DESC
        """,
        params,
    ).fetchall()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Time (IST)", "Strategy", "Symbol", "Side", "Qty", "Order Type", "Fill Price", "Charges", "Status", "Note"])
    for r in rows:
        writer.writerow([r["placed_at_ist"], r["strategy"], r["symbol"], r["side"], r["qty"], r["order_type"], r["fill_price"], r["total_charges"], r["status"], r["reject_reason"]])

    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=tradedesk_orders.csv"},
    )


@router.get("/messages")
def get_messages(
    user: dict[str, object] = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    rows = conn.execute(
        "SELECT * FROM desk_messages WHERE user_id = ? ORDER BY id DESC LIMIT 30",
        (user["id"],),
    ).fetchall()
    conn.execute("UPDATE desk_messages SET is_read = 1 WHERE user_id = ?", (user["id"],))
    return {"messages": [dict(r) for r in rows]}


@router.post("/messages")
def post_message(
    body: DeskMessageRequest,
    user: dict[str, object] = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    ts = format_ist()
    conn.execute(
        "INSERT INTO desk_messages (user_id, sender, title, body, created_at_ist, is_read) VALUES (?, 'TRADER', 'Message from trader', ?, ?, 1)",
        (user["id"], body.body.strip(), ts),
    )
    conn.execute(
        "INSERT INTO desk_messages (user_id, sender, title, body, created_at_ist, is_read) VALUES (?, 'DESK', 'Received', ?, ?, 0)",
        (user["id"], "Thanks! Your note has been logged for the TradeDesk team.", ts),
    )
    return {"ok": True}
