import { ENDPOINTS } from "../api/endpoints";
import { TokenManager } from "../api/TokenManager";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

export function trackEvent(
  eventName: string,
  page: string = "app",
  meta: Record<string, unknown> = {}
): void {
  const payload = {
    visitor_id: TokenManager.getVisitorId(),
    event_name: eventName,
    page,
    meta,
  };

  fetch(ENDPOINTS.admin.track, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(payload),
  }).catch(() => undefined);

  if (typeof window.gtag === "function") {
    window.gtag("event", eventName, { page, ...meta });
  }
}

export function initGa4IfConfigured(ga4Id: string): void {
  if (!ga4Id || document.getElementById("td-ga4-script")) return;
  const s = document.createElement("script");
  s.id = "td-ga4-script";
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtagProxy(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag("js", new Date());
  window.gtag("config", ga4Id);
}

