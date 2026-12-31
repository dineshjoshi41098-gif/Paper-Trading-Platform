import { ERROR_MESSAGES } from "../constants/messages";
import { TIMEOUTS } from "../constants/timeouts";
import { TokenManager } from "./TokenManager";

export class HttpRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "HttpRequestError";
    this.status = status;
  }
}

export async function httpFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = TokenManager.getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers ? (options.headers as Record<string, string>) : {}),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), TIMEOUTS.requestMs);

  try {
    const resp = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers,
      signal: options.signal ?? controller.signal,
    });

    const text = await resp.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = { detail: text };
    }

    if (!resp.ok) {
      const msg =
        (typeof parsed.message === "string" && parsed.message) ||
        (typeof parsed.detail === "string" && parsed.detail) ||
        (typeof parsed.error === "string" && parsed.error) ||
        `${ERROR_MESSAGES.unexpectedError} (${resp.status})`;
      throw new HttpRequestError(msg, resp.status);
    }

    return parsed as T;
  } catch (err: unknown) {
    if (err instanceof HttpRequestError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new HttpRequestError(ERROR_MESSAGES.requestTimeout, 408);
    }
    throw new HttpRequestError(ERROR_MESSAGES.networkError, 0);
  } finally {
    window.clearTimeout(timerId);
  }
}

