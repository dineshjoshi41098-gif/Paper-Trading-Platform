import {
  IST_TIMEZONE,
  MARKET_CLOSE_MINUTES_IST,
  MARKET_OPEN_MINUTES_IST,
} from "../constants/platformRates";

interface IstClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekdayShort: string;
}

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function getIstParts(date: Date = new Date(), timeZone: string = IST_TIMEZONE): IstClockParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? "";

  const hourRaw = Number(lookup("hour"));
  return {
    year: Number(lookup("year")),
    month: Number(lookup("month")),
    day: Number(lookup("day")),
    hour: hourRaw === 24 ? 0 : hourRaw,
    minute: Number(lookup("minute")),
    second: Number(lookup("second")),
    weekdayShort: lookup("weekday"),
  };
}

export function formatIstTimestamp(date: Date = new Date(), timeZone: string = IST_TIMEZONE): string {
  const p = getIstParts(date, timeZone);
  const dd = String(p.day).padStart(2, "0");
  const mon = MONTHS_SHORT[Math.max(0, p.month - 1)] ?? "Jan";
  const hh = String(p.hour).padStart(2, "0");
  const mm = String(p.minute).padStart(2, "0");
  const ss = String(p.second).padStart(2, "0");
  return `${dd}-${mon}-${p.year} ${hh}:${mm}:${ss} IST`;
}

export function formatIstDate(date: Date = new Date(), timeZone: string = IST_TIMEZONE): string {
  const p = getIstParts(date, timeZone);
  const mm = String(p.month).padStart(2, "0");
  const dd = String(p.day).padStart(2, "0");
  return `${p.year}-${mm}-${dd}`;
}

export function formatIstMonth(date: Date = new Date(), timeZone: string = IST_TIMEZONE): string {
  const p = getIstParts(date, timeZone);
  const mm = String(p.month).padStart(2, "0");
  return `${p.year}-${mm}`;
}

export function isMarketOpenIst(date: Date = new Date(), timeZone: string = IST_TIMEZONE): boolean {
  const p = getIstParts(date, timeZone);
  if (p.weekdayShort === "Sat" || p.weekdayShort === "Sun") {
    return false;
  }
  const mins = p.hour * 60 + p.minute;
  return mins >= MARKET_OPEN_MINUTES_IST && mins <= MARKET_CLOSE_MINUTES_IST;
}

export function computeExpiryDteDays(expiryStr: string, now: Date = new Date()): number {
  const parsed = Date.parse(`${expiryStr}T10:00:00.000Z`); // 15:30 IST = 10:00 UTC
  if (Number.isNaN(parsed)) {
    return 2.0;
  }
  const diffHours = (parsed - now.getTime()) / (1000 * 60 * 60);
  return Math.max(0.05, diffHours / 24.0);
}

export function upcomingThursdayExpiries(refDate: Date = new Date(), count: number = 5): string[] {
  const p = getIstParts(refDate, IST_TIMEZONE);
  const utcDay = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const weekday = utcDay.getUTCDay(); // 0=Sun..4=Thu
  const daysAhead = (4 - weekday + 7) % 7;
  const first = new Date(utcDay.getTime() + daysAhead * 86_400_000);

  const expiries: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(first.getTime() + i * 7 * 86_400_000);
    expiries.push(d.toISOString().slice(0, 10));
  }
  return expiries;
}

