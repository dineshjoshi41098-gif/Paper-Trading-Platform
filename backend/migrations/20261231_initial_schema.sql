-- 20261231_initial_schema.sql
-- TradeDesk Paper PostgreSQL Initial Schema

CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'TRADER',
    created_at_ist TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS strategies (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    product_mode TEXT NOT NULL DEFAULT 'POSITIONAL',
    initial_capital NUMERIC(14, 2) NOT NULL DEFAULT 1000000.00,
    created_at_ist TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    strategy_id INTEGER NOT NULL REFERENCES strategies(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    underlying TEXT NOT NULL,
    expiry TEXT NOT NULL,
    strike NUMERIC(14, 2) NOT NULL,
    option_type TEXT NOT NULL,
    side TEXT NOT NULL,
    qty INTEGER NOT NULL,
    lots INTEGER NOT NULL,
    order_type TEXT NOT NULL,
    limit_price NUMERIC(14, 2),
    rest_until_filled BOOLEAN NOT NULL DEFAULT TRUE,
    sl_price NUMERIC(14, 2),
    target_price NUMERIC(14, 2),
    oco_group_id TEXT,
    oco_role TEXT,
    parent_order_id INTEGER,
    fill_price NUMERIC(14, 2),
    charges_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    total_charges NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status TEXT NOT NULL,
    reject_reason TEXT NOT NULL DEFAULT '',
    placed_at_ist TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS positions (
    id SERIAL PRIMARY KEY,
    strategy_id INTEGER NOT NULL REFERENCES strategies(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    underlying TEXT NOT NULL,
    expiry TEXT NOT NULL,
    strike NUMERIC(14, 2) NOT NULL,
    option_type TEXT NOT NULL,
    net_qty INTEGER NOT NULL,
    avg_price NUMERIC(14, 4) NOT NULL,
    accrued_charges NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    updated_at_ist TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (strategy_id, symbol)
);

CREATE TABLE IF NOT EXISTS closed_trades (
    id SERIAL PRIMARY KEY,
    strategy_id INTEGER NOT NULL REFERENCES strategies(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    underlying TEXT NOT NULL,
    expiry TEXT NOT NULL,
    strike NUMERIC(14, 2) NOT NULL,
    option_type TEXT NOT NULL,
    qty INTEGER NOT NULL,
    entry_price NUMERIC(14, 2) NOT NULL,
    exit_price NUMERIC(14, 2) NOT NULL,
    gross_pnl NUMERIC(14, 2) NOT NULL,
    charges NUMERIC(14, 2) NOT NULL,
    net_pnl NUMERIC(14, 2) NOT NULL,
    closed_date_ist TEXT NOT NULL,
    closed_at_ist TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS desk_messages (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sender TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at_ist TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_events (
    id SERIAL PRIMARY KEY,
    visitor_id TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    event_name TEXT NOT NULL,
    page TEXT NOT NULL,
    meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scheduled_jobs (
    id SERIAL PRIMARY KEY,
    job_type TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'PENDING',
    run_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_strategy ON orders(strategy_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, id ASC);
CREATE INDEX IF NOT EXISTS idx_closed_user_date ON closed_trades(user_id, closed_date_ist DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_event_time ON analytics_events(created_at DESC, event_name);
CREATE INDEX IF NOT EXISTS idx_scheduled_jobs_poll ON scheduled_jobs(status, run_at ASC);

INSERT INTO app_settings (key, value)
VALUES ('practice_mode', 'on')
ON CONFLICT (key) DO NOTHING;

