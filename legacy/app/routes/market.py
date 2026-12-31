from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.config import INDEX_SPECS
from app.engines.black_scholes import PayoffLeg, compute_payoff_analysis
from app.engines.execution import is_practice_mode
from app.engines.margin import MarginPosition, estimate_portfolio_margin
from app.engines.nse_feed import compute_dte_days, feed_manager
from app.routes.auth import get_current_user, get_db

router = APIRouter(prefix="/api/market", tags=["market"])


class PayoffLegInput(BaseModel):
    underlying: str = "NIFTY"
    expiry: str
    strike: float
    option_type: str
    side: str
    lots: int = Field(ge=1, le=500)
    entry_price: float | None = None


class PayoffRequest(BaseModel):
    underlying: str = "NIFTY"
    legs: list[PayoffLegInput] = Field(default_factory=list)
    strategy_id: int | None = None
    include_open_positions: bool = True
    target_spot: float | None = None
    days_forward: float = Field(default=1.0, ge=0.0, le=60.0)
    iv_shift_pct: float = Field(default=0.0, ge=-30.0, le=50.0)


class PracticeModeRequest(BaseModel):
    enabled: bool


@router.get("/tickers")
def get_tickers(conn: sqlite3.Connection = Depends(get_db)) -> dict[str, object]:
    status = feed_manager.status_summary()
    return {
        "tickers": feed_manager.get_tickers(),
        "practice_mode": is_practice_mode(conn),
        **status,
    }


@router.get("/chain")
def get_option_chain(
    underlying: str = "NIFTY",
    expiry: str | None = None,
) -> dict[str, object]:
    snap = feed_manager.get_chain(underlying, expiry)
    return snap.to_dict()


@router.post("/payoff")
def calculate_payoff(
    body: PayoffRequest,
    user: dict[str, object] = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    sym = body.underlying.upper()
    if sym not in INDEX_SPECS:
        raise HTTPException(status_code=400, detail=f"Unsupported underlying {body.underlying}")

    snap = feed_manager.get_chain(sym)
    lot_size = snap.lot_size
    payoff_legs: list[PayoffLeg] = []
    margin_positions: list[MarginPosition] = []

    # 1. Include existing open positions in the active strategy for this underlying (if requested)
    if body.include_open_positions and body.strategy_id is not None:
        strat = conn.execute(
            "SELECT id FROM strategies WHERE id = ? AND user_id = ?",
            (body.strategy_id, user["id"]),
        ).fetchone()
        if strat is not None:
            pos_rows = conn.execute(
                "SELECT * FROM positions WHERE strategy_id = ? AND underlying = ? AND net_qty != 0",
                (body.strategy_id, sym),
            ).fetchall()
            for p in pos_rows:
                net_qty = int(p["net_qty"])
                _, iv, dte, spot, _ = feed_manager.get_quote(
                    sym, p["expiry"], float(p["strike"]), p["option_type"]
                )
                payoff_legs.append(
                    PayoffLeg(
                        symbol=p["symbol"],
                        option_type=p["option_type"],
                        strike=float(p["strike"]),
                        side="BUY" if net_qty > 0 else "SELL",
                        qty=abs(net_qty),
                        entry_price=float(p["avg_price"]),
                        dte_days=dte,
                        iv_pct=iv,
                    )
                )
                margin_positions.append(
                    MarginPosition(
                        underlying=sym,
                        option_type=p["option_type"],
                        strike=float(p["strike"]),
                        net_qty=net_qty,
                        avg_price=float(p["avg_price"]),
                        spot=spot,
                        dte_days=dte,
                        iv_pct=iv,
                    )
                )

    # 2. Add custom / basket legs
    for leg in body.legs:
        leg_sym = leg.underlying.upper()
        leg_spec = INDEX_SPECS.get(leg_sym, INDEX_SPECS[sym])
        ltp, iv, dte, spot, _ = feed_manager.get_quote(leg_sym, leg.expiry, leg.strike, leg.option_type)
        entry_p = leg.entry_price if (leg.entry_price is not None and leg.entry_price > 0) else ltp
        qty = leg.lots * leg_spec.lot_size
        sqty = qty if leg.side.upper() == "BUY" else -qty

        payoff_legs.append(
            PayoffLeg(
                symbol=f"{leg_sym}-{leg.strike}-{leg.option_type}",
                option_type=leg.option_type.upper(),
                strike=leg.strike,
                side=leg.side.upper(),
                qty=qty,
                entry_price=entry_p,
                dte_days=dte if dte > 0 else compute_dte_days(leg.expiry),
                iv_pct=iv,
            )
        )
        margin_positions.append(
            MarginPosition(
                underlying=leg_sym,
                option_type=leg.option_type.upper(),
                strike=leg.strike,
                net_qty=sqty,
                avg_price=entry_p,
                spot=spot,
                dte_days=dte,
                iv_pct=iv,
            )
        )

    analysis = compute_payoff_analysis(
        legs=payoff_legs,
        current_spot=snap.spot,
        target_spot=body.target_spot,
        days_forward=body.days_forward,
        iv_shift_pct=body.iv_shift_pct,
    )
    margin = estimate_portfolio_margin(margin_positions)
    analysis["margin_required"] = margin.total_margin_required
    analysis["span_margin"] = margin.span_margin
    analysis["exposure_margin"] = margin.exposure_margin
    analysis["lot_size"] = lot_size
    return analysis


@router.post("/practice-mode")
def set_practice_mode(
    body: PracticeModeRequest,
    _: dict[str, object] = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    val = "on" if body.enabled else "off"
    conn.execute(
        "INSERT INTO app_settings (key, value) VALUES ('practice_mode', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (val,),
    )
    if body.enabled:
        feed_manager.tick_simulated()
    return {"practice_mode": body.enabled}


@router.post("/poll-now")
async def poll_now(_: dict[str, object] = Depends(get_current_user)) -> dict[str, object]:
    ok = await feed_manager.poll_nse_once()
    return {"nse_live": ok, **feed_manager.status_summary()}
