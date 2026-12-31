from __future__ import annotations

from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class ChargeBreakdown:
    brokerage: float
    stt: float
    exchange_txn: float
    sebi: float
    ipft: float
    stamp_duty: float
    gst: float
    total: float

    def to_dict(self) -> dict[str, float]:
        return asdict(self)


def calculate_indian_fno_charges(
    side: str,
    option_type: str,
    qty: int,
    price: float,
) -> ChargeBreakdown:
    """Compute realistic NSE F&O transaction charges & taxes for one executed order."""
    turnover = abs(qty) * max(price, 0.0)
    is_sell = side.upper() == "SELL"
    is_buy = side.upper() == "BUY"
    is_fut = option_type.upper() == "FUT"

    brokerage = 20.0

    if is_fut:
        stt = turnover * 0.0002 if is_sell else 0.0
        exchange_txn = turnover * 0.0000173
        ipft = turnover * 0.000001
        stamp_duty = turnover * 0.00002 if is_buy else 0.0
    else:
        stt = turnover * 0.001 if is_sell else 0.0
        exchange_txn = turnover * 0.0003503
        ipft = turnover * 0.000005
        stamp_duty = turnover * 0.00003 if is_buy else 0.0

    sebi = turnover * 0.000001  # ₹10 per Crore
    gst = 0.18 * (brokerage + exchange_txn + sebi + ipft)

    # Round components cleanly to 2 decimal places
    b = round(brokerage, 2)
    s = round(stt, 2)
    ex = round(exchange_txn, 2)
    sb = round(sebi, 2)
    ip = round(ipft, 2)
    sd = round(stamp_duty, 2)
    gs = round(gst, 2)
    total = round(b + s + ex + sb + ip + sd + gs, 2)

    return ChargeBreakdown(
        brokerage=b,
        stt=s,
        exchange_txn=ex,
        sebi=sb,
        ipft=ip,
        stamp_duty=sd,
        gst=gs,
        total=total,
    )
