from __future__ import annotations

import secrets
import sqlite3
from datetime import timedelta
from typing import TypedDict

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Response
from pydantic import BaseModel, Field

from app.config import (
    BRAND_NAME,
    DEFAULT_CAPITAL,
    DEMO_EMAIL,
    DEMO_PASSWORD,
    GA4_MEASUREMENT_ID,
    format_ist,
    now_ist,
)
from app.db import db_session, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


class UserInfo(TypedDict):
    id: int
    email: str
    name: str
    role: str


class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    email: str = Field(min_length=4, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    visitor_id: str | None = None


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=128)
    visitor_id: str | None = None


class DemoLoginRequest(BaseModel):
    visitor_id: str | None = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=6, max_length=128)


def get_db():
    with db_session() as conn:
        yield conn


def _extract_token(
    authorization: str | None = Header(default=None),
    td_session: str | None = Cookie(default=None),
) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization.split(" ", 1)[1].strip()
    return td_session


def get_optional_user(
    token: str | None = Depends(_extract_token),
    conn: sqlite3.Connection = Depends(get_db),
) -> UserInfo | None:
    if not token:
        return None
    row = conn.execute(
        """
        SELECT u.id, u.email, u.name, u.role, s.expires_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ?
        """,
        (token,),
    ).fetchone()
    if row is None:
        return None
    return {
        "id": int(row["id"]),
        "email": str(row["email"]),
        "name": str(row["name"]),
        "role": str(row["role"]),
    }


def get_current_user(
    user: UserInfo | None = Depends(get_optional_user),
) -> UserInfo:
    if user is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user


def require_admin(user: UserInfo = Depends(get_current_user)) -> UserInfo:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


def _issue_session(conn: sqlite3.Connection, user_id: int, response: Response) -> str:
    token = secrets.token_urlsafe(32)
    now_dt = now_ist()
    exp_dt = now_dt + timedelta(days=14)
    conn.execute(
        "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (token, user_id, now_dt.isoformat(), exp_dt.isoformat()),
    )
    response.set_cookie(
        key="td_session",
        value=token,
        httponly=True,
        samesite="lax",
        max_age=14 * 86400,
    )
    return token


@router.post("/signup")
def signup(body: SignupRequest, response: Response, conn: sqlite3.Connection = Depends(get_db)) -> dict[str, object]:
    email_clean = body.email.strip().lower()
    if "@" not in email_clean or "." not in email_clean.split("@")[-1]:
        raise HTTPException(status_code=422, detail="Please enter a valid email address")

    existing = conn.execute("SELECT id FROM users WHERE email = ?", (email_clean,)).fetchone()
    if existing is not None:
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    now_str = format_ist()
    cur = conn.execute(
        "INSERT INTO users (email, name, password_hash, role, created_at) VALUES (?, ?, ?, 'trader', ?)",
        (email_clean, body.name.strip(), hash_password(body.password), now_str),
    )
    user_id = int(cur.lastrowid or 0)

    slug = f"u{user_id}-first-strategy-{secrets.token_hex(3)}"
    conn.execute(
        """
        INSERT INTO strategies (user_id, name, slug, product_mode, initial_capital, created_at)
        VALUES (?, 'First strategy', ?, 'POSITIONAL', ?, ?)
        """,
        (user_id, slug, DEFAULT_CAPITAL, now_str),
    )
    conn.execute(
        """
        INSERT INTO desk_messages (user_id, sender, title, body, created_at_ist, is_read)
        VALUES (?, 'DESK', 'Welcome to TradeDesk Paper', ?, ?, 0)
        """,
        (
            user_id,
            "Your ₹10,00,000 paper trading book is ready. Pick strikes from the Option Chain or build multi-leg spreads with live T+0 & T+1 payoff curves.",
            now_str,
        ),
    )

    if body.visitor_id:
        conn.execute(
            "INSERT INTO analytics_events (visitor_id, user_id, event_name, page, meta_json, created_at) VALUES (?, ?, 'signup_completed', 'login', '{}', ?)",
            (body.visitor_id, user_id, now_ist().isoformat()),
        )

    token = _issue_session(conn, user_id, response)
    return {
        "token": token,
        "user": {"id": user_id, "email": email_clean, "name": body.name.strip(), "role": "trader"},
    }


@router.post("/login")
def login(body: LoginRequest, response: Response, conn: sqlite3.Connection = Depends(get_db)) -> dict[str, object]:
    email_clean = body.email.strip().lower()
    row = conn.execute("SELECT * FROM users WHERE email = ?", (email_clean,)).fetchone()
    if row is None or not verify_password(body.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    user_id = int(row["id"])
    if body.visitor_id:
        conn.execute(
            "INSERT INTO analytics_events (visitor_id, user_id, event_name, page, meta_json, created_at) VALUES (?, ?, 'login_success', 'login', '{}', ?)",
            (body.visitor_id, user_id, now_ist().isoformat()),
        )

    token = _issue_session(conn, user_id, response)
    return {
        "token": token,
        "user": {"id": user_id, "email": row["email"], "name": row["name"], "role": row["role"]},
    }


@router.post("/demo")
def demo_login(
    body: DemoLoginRequest,
    response: Response,
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    row = conn.execute("SELECT * FROM users WHERE email = ?", (DEMO_EMAIL,)).fetchone()
    if row is None or not verify_password(DEMO_PASSWORD, row["password_hash"]):
        raise HTTPException(status_code=404, detail="Demo account unavailable")
    user_id = int(row["id"])
    if body.visitor_id:
        conn.execute(
            "INSERT INTO analytics_events (visitor_id, user_id, event_name, page, meta_json, created_at) VALUES (?, ?, 'demo_login', 'login', '{}', ?)",
            (body.visitor_id, user_id, now_ist().isoformat()),
        )
    token = _issue_session(conn, user_id, response)
    return {
        "token": token,
        "user": {"id": user_id, "email": row["email"], "name": row["name"], "role": row["role"]},
    }


@router.post("/logout")
def logout(
    response: Response,
    token: str | None = Depends(_extract_token),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    if token:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    response.delete_cookie("td_session")
    return {"ok": True}


@router.post("/change-password")
def change_password(
    body: ChangePasswordRequest,
    user: dict[str, object] = Depends(get_current_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, bool]:
    row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (user["id"],)).fetchone()
    if row is None or not verify_password(body.current_password, row["password_hash"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    conn.execute(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        (hash_password(body.new_password), user["id"]),
    )
    return {"ok": True}


@router.get("/me")
def me(
    user: dict[str, object] | None = Depends(get_optional_user),
    conn: sqlite3.Connection = Depends(get_db),
) -> dict[str, object]:
    pm_row = conn.execute("SELECT value FROM app_settings WHERE key = 'practice_mode'").fetchone()
    return {
        "user": user,
        "brand_name": BRAND_NAME,
        "practice_mode": (pm_row["value"] if pm_row else "on") == "on",
        "ga4_measurement_id": GA4_MEASUREMENT_ID,
    }
