export const ENDPOINTS = {
  auth: {
    signup: "/api/auth/signup",
    login: "/api/auth/login",
    demo: "/api/auth/demo",
    logout: "/api/auth/logout",
    changePassword: "/api/auth/change-password",
    me: "/api/auth/me",
  },
  market: {
    tickers: "/api/market/tickers",
    chain: "/api/market/chain",
    payoff: "/api/market/payoff",
    practiceMode: "/api/market/practice-mode",
    pollNow: "/api/market/poll-now",
  },
  trading: {
    strategies: "/api/strategies",
    strategyTestTrade: (id: number) => `/api/strategies/${id}/test-trade`,
    strategyReset: (id: number) => `/api/strategies/${id}/reset`,
    strategyOrders: (id: number) => `/api/strategies/${id}/orders`,
    cancelOrder: (id: number) => `/api/orders/${id}`,
    positions: "/api/positions",
    squareOff: "/api/positions/square-off",
    tradeLog: "/api/trade-log",
    tradeLogCsv: "/api/trade-log/csv",
    messages: "/api/messages",
  },
  admin: {
    track: "/api/track",
    analytics: "/api/admin/analytics",
  },
} as const;

