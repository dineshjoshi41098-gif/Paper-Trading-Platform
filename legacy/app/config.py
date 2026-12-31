from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATH = os.getenv("DB_PATH", str(BASE_DIR / "tradedesk.db"))

BRAND_NAME = "TradeDesk Paper"
DEFAULT_CAPITAL = 1_000_000.0  # ₹10 Lakh default virtual capital

IST = timezone(timedelta(hours=5, minutes=30))

MARKET_OPEN_MIN = 9 * 60 + 15   # 09:15 IST
MARKET_CLOSE_MIN = 15 * 60 + 30  # 15:30 IST

POLL_INTERVAL_SECONDS = 30
QUOTE_STALENESS_SECONDS = 60

ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@tradedesk.local")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "Admin@12345")

DEMO_EMAIL = "demo@tradedesk.local"
DEMO_PASSWORD = "demo1234"
DEMO_NAME = "Demo Trader"

GA4_MEASUREMENT_ID = os.getenv("GA4_MEASUREMENT_ID", "")


@dataclass(frozen=True)
class IndexSpec:
    symbol: str
    lot_size: int
    strike_step: int
    base_spot: float
    base_iv: float


INDEX_SPECS: dict[str, IndexSpec] = {
    "NIFTY": IndexSpec("NIFTY", lot_size=65, strike_step=50, base_spot=25465.20, base_iv=13.8),
    "BANKNIFTY": IndexSpec("BANKNIFTY", lot_size=30, strike_step=100, base_spot=52840.00, base_iv=15.4),
    "FINNIFTY": IndexSpec("FINNIFTY", lot_size=65, strike_step=50, base_spot=24350.00, base_iv=14.6),
    "MIDCPNIFTY": IndexSpec("MIDCPNIFTY", lot_size=120, strike_step=25, base_spot=12940.00, base_iv=16.5),
}


def now_ist() -> datetime:
    return datetime.now(IST)


def format_ist(dt: datetime | None = None) -> str:
    d = dt or now_ist()
    return d.strftime("%d-%b-%Y %H:%M:%S IST")


def is_market_open(dt: datetime | None = None) -> bool:
    d = dt or now_ist()
    if d.weekday() >= 5:
        return False
    mins = d.hour * 60 + d.minute
    return MARKET_OPEN_MIN <= mins <= MARKET_CLOSE_MIN
