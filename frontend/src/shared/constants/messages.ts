export const ERROR_MESSAGES = {
  networkError: "Unable to reach TradeDesk server. Please check your connection.",
  requestTimeout: "Request timed out. Please try again.",
  unauthorized: "Your session has expired. Please sign in again.",
  unexpectedError: "Something went wrong. Please try again.",
  emptyBasket: "Add at least one leg to the basket before executing.",
  invalidLimitPrice: "Please enter a valid positive limit price.",
  invalidStrategyName: "Strategy name must be between 2 and 60 characters.",
  invalidEmail: "Please enter a valid email address.",
  passwordTooShort: "Password must be at least 6 characters.",
  passwordMismatch: "Please enter both current and new passwords.",
  messageEmpty: "Please enter a message before sending.",
  adminRequired: "Admin privileges are required to view analytics.",
} as const;

export const SUCCESS_MESSAGES = {
  signupReady: "Welcome! Your fresh ₹10,00,000 account is ready (0 trades).",
  loginSuccess: "Signed in successfully.",
  demoLoginSuccess: "Signed into pre-seeded Demo Account.",
  logoutSuccess: "Signed out.",
  passwordUpdated: "Password updated.",
  practiceModeOn: "24/7 Practice Mode enabled.",
  practiceModeOff: "Strict 09:15–15:30 IST mode enabled.",
  strategyCreated: "Strategy created!",
  strategyReset: "Strategy reset to ₹10,00,000.",
  positionSquaredOff: "Position squared off.",
  allPositionsSquaredOff: "Squared off all open positions in strategy.",
  orderCancelled: "Working order cancelled.",
  messageSent: "Message sent to desk.",
  nseSynced: "Market feed synced.",
  basketExecuted: "Multi-leg basket executed!",
} as const;

export const INFO_MESSAGES = {
  loadingTerminal: "Loading TradeDesk Terminal...",
  loadingStrategies: "Loading your strategy books...",
  loadingPositions: "Loading open positions...",
  loadingTradeLog: "Loading trade log & analytics...",
  loadingAdmin: "Loading admin tester analytics...",
  noActiveLegsPayoff:
    "No active legs to plot. Pick a 1-Click Preset, build a leg in + Build, or tap B / S in the Option Chain to simulate Expiry, T+0, and T+1 payoff curves.",
  noOpenPositions: "No open positions in this strategy yet.",
  noWorkingOrders: "No working limit / SL / target orders.",
  noOrdersPlaced: "No orders placed yet.",
  noClosedTrades: "No closed trades yet.",
  emptyBasketHint:
    "Add legs from + Build or click B / S in the Option Chain to stage a multi-leg strategy.",
  selectCalendarDay:
    "Click any coloured day on the calendar to inspect its closed trades and charges.",
  noClosedTradesForDay: "No closed trades on this day.",
  offlineBanner: "You appear to be offline. Live market updates are paused.",
} as const;

export const CONFIRMATION_MESSAGES = {
  resetStrategyTitle: "Reset Strategy Book",
  resetStrategyBody: "Reset this strategy book back to ₹10,00,000? This clears all positions, orders, and trade history in this book.",
  squareOffAllTitle: "Square Off All Positions",
  squareOffAllBody: "Exit all open legs in this strategy at current market prices?",
  unsavedChangesTitle: "Discard Unsaved Changes",
  unsavedChangesBody: "You have unsaved form edits. Discard them and leave?",
} as const;

