from __future__ import annotations

import json
import sqlite3
from datetime import timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.config import now_ist
from app.routes.auth import UserInfo, get_db, get_optional_user, require_admin

router = APIRouter(prefix="/api", tags=["analytics"])


class TrackEventRequest(BaseModel):
    visitor_id: str = Field(min_length=4, max_length=80)
    event_name: str = Field(min_length=2, max_length=60)
    page: str = Field(default="app", max_length=60)
    meta: dict[str, object] = Field(default_factory=dict)


@router.post("/track")
def track_event(
    body: TrackEventRequest,
    user: UserInfo | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    uid = user["id"] if user else None
    conn.execute(
        """
        INSERT INTO analytics_events (visitor_id, user_id, event_name, page, meta_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            body.visitor_id.strip(),
            uid,
            body.event_name.strip(),
            body.page.strip(),
            json.dumps(body.meta),
            now_ist().isoformat(),
        ),
    )
    return {"ok": True}


@router.get("/admin/analytics")
def admin_analytics(
    _: UserInfo = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    total_visitors = int(
        conn.execute("SELECT COUNT(DISTINCT visitor_id) AS c FROM analytics_events").fetchone()["c"]
    )
    total_events = int(conn.execute("SELECT COUNT(*) AS c FROM analytics_events").fetchone()["c"])
    total_signups = int(
        conn.execute("SELECT COUNT(*) AS c FROM users WHERE role = 'trader'").fetchone()["c"]
    )

    since_24h = (now_ist() - timedelta(hours=24)).isoformat()
    active_24h = int(
        conn.execute(
            "SELECT COUNT(DISTINCT visitor_id) AS c FROM analytics_events WHERE created_at >= ?",
            (since_24h,),
        ).fetchone()["c"]
    )

    def visitors_with_events(events: tuple[str, ...]) -> int:
        placeholders = ",".join("?" for _ in events)
        row = conn.execute(
            f"SELECT COUNT(DISTINCT visitor_id) AS c FROM analytics_events WHERE event_name IN ({placeholders})",
            events,
        ).fetchone()
        return int(row["c"])

    funnel = [
        {"stage": "Opened Link", "count": total_visitors},
        {"stage": "Signed Up / Demo Login", "count": visitors_with_events(("signup_completed", "demo_login", "login_success"))},
        {"stage": "Opened Terminal", "count": visitors_with_events(("view_terminal",))},
        {"stage": "Built / Simulated Payoff", "count": visitors_with_events(("leg_added", "preset_applied", "payoff_simulated", "chain_quick_bs"))},
        {"stage": "Placed Order / Basket", "count": visitors_with_events(("order_placed", "basket_executed", "test_trade_run"))},
    ]

    top_events = [
        dict(r)
        for r in conn.execute(
            """
            SELECT event_name, COUNT(*) AS clicks, COUNT(DISTINCT visitor_id) AS unique_users
            FROM analytics_events
            GROUP BY event_name
            ORDER BY clicks DESC
            LIMIT 20
            """
        ).fetchall()
    ]

    page_views = [
        dict(r)
        for r in conn.execute(
            """
            SELECT page, COUNT(*) AS views, COUNT(DISTINCT visitor_id) AS unique_visitors
            FROM analytics_events
            GROUP BY page
            ORDER BY views DESC
            """
        ).fetchall()
    ]

    daily_activity = [
        dict(r)
        for r in conn.execute(
            """
            SELECT substr(created_at, 1, 10) AS day,
                   COUNT(DISTINCT visitor_id) AS visitors,
                   COUNT(*) AS events
            FROM analytics_events
            GROUP BY substr(created_at, 1, 10)
            ORDER BY day DESC
            LIMIT 14
            """
        ).fetchall()
    ]

    registered_traders = [
        dict(r)
        for r in conn.execute(
            """
            SELECT u.id, u.name, u.email, u.created_at,
                   (SELECT COUNT(*) FROM strategies s WHERE s.user_id = u.id) AS strategies_count,
                   (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count
            FROM users u
            WHERE u.role = 'trader'
            ORDER BY u.id DESC
            LIMIT 50
            """
        ).fetchall()
    ]

    recent_events = [
        dict(r)
        for r in conn.execute(
            """
            SELECT e.id, e.visitor_id, e.event_name, e.page, e.meta_json, e.created_at, u.name AS user_name
            FROM analytics_events e
            LEFT JOIN users u ON u.id = e.user_id
            ORDER BY e.id DESC
            LIMIT 40
            """
        ).fetchall()
    ]

    return {
        "summary": {
            "total_visitors": total_visitors,
            "active_24h": active_24h,
            "total_signups": total_signups,
            "total_events": total_events,
        },
        "funnel": funnel,
        "top_events": top_events,
        "page_views": page_views,
        "daily_activity": list(reversed(daily_activity)),
        "registered_traders": registered_traders,
        "recent_events": recent_events,
    }
