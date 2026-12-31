import { PLATFORM_RATES } from "../constants/platformRates";

export function formatINR(val: number | null | undefined, withSign: boolean = false): string {
  const num = Number(val ?? 0);
  const absStr = Math.abs(num).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sign = num < 0 ? "-" : withSign && num > 0 ? "+" : "";
  return `${sign}₹${absStr}`;
}

export function formatCompactINR(val: number | null | undefined, withSign: boolean = true): string {
  const num = Number(val ?? 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : withSign && num > 0 ? "+" : "";
  if (abs >= 1e7) {
    return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  }
  if (abs >= 1e5) {
    return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  }
  return `${sign}₹${abs.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function pnlColorClass(val: number | null | undefined): string {
  const n = Number(val ?? 0);
  if (n > 0.001) return "text-profit";
  if (n < -0.001) return "text-destructive";
  return "text-muted";
}

export function formatIstClock(date: Date = new Date()): string {
  const istStr = date.toLocaleString("en-IN", {
    timeZone: PLATFORM_RATES.istTimeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return `${istStr} IST`;
}

