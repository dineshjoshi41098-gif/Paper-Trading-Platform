export const LoggingService = {
  info(message: string, context?: Record<string, unknown>): void {
    if (import.meta.env.DEV) {
      window.dispatchEvent(
        new CustomEvent("td:log", { detail: { level: "info", message, context } })
      );
    }
  },
  error(message: string, context?: Record<string, unknown>): void {
    if (import.meta.env.DEV) {
      window.dispatchEvent(
        new CustomEvent("td:log", { detail: { level: "error", message, context } })
      );
    }
  },
};

