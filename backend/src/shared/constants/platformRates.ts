export type SupportedUnderlyingKey = "NIFTY" | "BANKNIFTY" | "FINNIFTY" | "MIDCPNIFTY";

export interface IndexSpecification {
  readonly symbol: SupportedUnderlyingKey;
  readonly lotSize: number;
  readonly strikeStep: number;
  readonly baseSpot: number;
  readonly baseIv: number;
}

export const BRAND_NAME = "TradeDesk Paper";
export const IST_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_INITIAL_CAPITAL = 1_000_000;

export const MARKET_OPEN_MINUTES_IST = 9 * 60 + 15;
export const MARKET_CLOSE_MINUTES_IST = 15 * 60 + 30;

export const POLL_INTERVAL_SECONDS = 30;
export const QUOTE_STALENESS_SECONDS = 60;
export const TICK_LOOP_INTERVAL_MS = 3_000;
export const NSE_POLL_EVERY_TICKS = 10;
export const NSE_HTTP_TIMEOUT_MS = 8_000;

export const SESSION_TTL_DAYS = 14;
export const SESSION_COOKIE_NAME = "td_session";
export const PBKDF2_ITERATIONS = 120_000;
export const PBKDF2_KEYLEN = 32;

export const RISK_FREE_RATE = 0.065;
export const DEFAULT_IV_PCT = 14.5;
export const MIN_OPTION_PRICE = 0.05;
export const MIN_SIGMA = 0.01;
export const MIN_IV_PCT = 2.0;
export const MAX_IV_PCT = 150.0;

export const FLAT_BROKERAGE_INR = 20.0;
export const GST_RATE = 0.18;
export const SEBI_TURNOVER_RATE = 0.000001;
export const FUT_STT_SELL_RATE = 0.0002;
export const FUT_EXCHANGE_TXN_RATE = 0.0000173;
export const FUT_IPFT_RATE = 0.000001;
export const FUT_STAMP_BUY_RATE = 0.00002;
export const OPT_STT_SELL_RATE = 0.001;
export const OPT_EXCHANGE_TXN_RATE = 0.0003503;
export const OPT_IPFT_RATE = 0.000005;
export const OPT_STAMP_BUY_RATE = 0.00003;

export const SPAN_STRESS_MIN_PCT = -0.065;
export const SPAN_STRESS_MAX_PCT = 0.065;
export const SPAN_STRESS_STEPS = 12;
export const EXPOSURE_MARGIN_RATE = 0.02;
export const MIN_SPAN_FLOOR_RATE = 0.015;
export const MIN_SPAN_FLOOR_MULTIPLIER = 0.25;
export const MIN_MARGIN_IV_PCT = 12.0;

export const MAX_BASKET_LEGS = 20;
export const MIN_ORDER_LOTS = 1;
export const MAX_ORDER_LOTS = 500;
export const RECENT_ORDERS_LIMIT = 50;
export const TRADE_LOG_ORDERS_LIMIT = 200;
export const DESK_MESSAGES_LIMIT = 30;
export const ADMIN_TOP_EVENTS_LIMIT = 20;
export const ADMIN_DAILY_ACTIVITY_LIMIT = 14;
export const ADMIN_TRADERS_LIMIT = 50;
export const ADMIN_RECENT_EVENTS_LIMIT = 40;

export const JOB_POLL_INTERVAL_MS = 3_000;
export const JOB_POLL_BATCH_SIZE = 10;

export const DEMO_EMAIL = "demo@tradedesk.local";
export const DEMO_PASSWORD = "demo1234";
export const DEMO_NAME = "Demo Trader";
export const DEFAULT_ADMIN_EMAIL = "admin@tradedesk.local";
export const DEFAULT_ADMIN_PASSWORD = "Admin@12345";

export const PRACTICE_MODE_SETTING_KEY = "practice_mode";

export const INDEX_SPECS: Record<SupportedUnderlyingKey, IndexSpecification> = {
  NIFTY: {
    symbol: "NIFTY",
    lotSize: 65,
    strikeStep: 50,
    baseSpot: 25465.2,
    baseIv: 13.8,
  },
  BANKNIFTY: {
    symbol: "BANKNIFTY",
    lotSize: 30,
    strikeStep: 100,
    baseSpot: 52840.0,
    baseIv: 15.4,
  },
  FINNIFTY: {
    symbol: "FINNIFTY",
    lotSize: 65,
    strikeStep: 50,
    baseSpot: 24350.0,
    baseIv: 14.6,
  },
  MIDCPNIFTY: {
    symbol: "MIDCPNIFTY",
    lotSize: 120,
    strikeStep: 25,
    baseSpot: 12940.0,
    baseIv: 16.5,
  },
};
