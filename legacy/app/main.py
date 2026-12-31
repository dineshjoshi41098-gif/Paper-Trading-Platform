from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import BRAND_NAME, POLL_INTERVAL_SECONDS, is_market_open
from app.db import db_session, init_db
from app.engines.execution import is_practice_mode, process_working_orders
from app.engines.nse_feed import feed_manager
from app.routes import admin, auth, market, trading
from app.seed import seed_initial_data

STATIC_DIR = Path(__file__).resolve().parent / "static"


async def _background_feed_loop() -> None:
    tick_counter = 0
    while True:
        try:
            with db_session() as conn:
                practice = is_practice_mode(conn)

            # Poll live NSE every 30s during market hours or when practice mode is off
            if tick_counter % 10 == 0 and (is_market_open() or not practice):
                await feed_manager.poll_nse_once()
            elif practice:
                feed_manager.tick_simulated()

            with db_session() as conn:
                process_working_orders(conn, feed_manager)
        except Exception:
            pass
        tick_counter += 1
        await asyncio.sleep(max(3, POLL_INTERVAL_SECONDS // 10))


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    with db_session() as conn:
        init_db(conn)
        seed_initial_data(conn)

    task = asyncio.create_task(_background_feed_loop())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(title=BRAND_NAME, lifespan=lifespan)

app.include_router(auth.router)
app.include_router(market.router)
app.include_router(trading.router)
app.include_router(admin.router)

if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "app": BRAND_NAME}


@app.get("/")
def serve_spa() -> FileResponse:
    return FileResponse(str(STATIC_DIR / "index.html"))
