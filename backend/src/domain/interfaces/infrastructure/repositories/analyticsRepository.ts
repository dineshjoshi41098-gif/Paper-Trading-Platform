import { DeskMessage } from "../../../entities/trading/DeskMessage";
import {
  AnalyticsEventRecord,
  DailyActivityStatRecord,
  PageViewStatRecord,
  RegisteredTraderStatRecord,
  TopEventStatRecord,
} from "../../../types/infrastructure/repositories/analyticsRepository";

export interface IAppSettingsRepository {
  getValue(key: string): Promise<string | null>;
  upsertValue(key: string, value: string): Promise<void>;
}

export interface IDeskMessageRepository {
  create(message: DeskMessage): Promise<DeskMessage>;
  findRecentByUser(userId: number, limit: number): Promise<DeskMessage[]>;
  markAllReadByUser(userId: number): Promise<void>;
}

export interface IAnalyticsRepository {
  trackEvent(
    visitorId: string,
    userId: number | null,
    eventName: string,
    page: string,
    meta: Record<string, unknown>
  ): Promise<void>;
  countDistinctVisitors(): Promise<number>;
  countTotalEvents(): Promise<number>;
  countActiveVisitorsSince(since: Date): Promise<number>;
  countVisitorsWithEvents(eventNames: string[]): Promise<number>;
  findTopEvents(limit: number): Promise<TopEventStatRecord[]>;
  findPageViews(): Promise<PageViewStatRecord[]>;
  findDailyActivity(limit: number): Promise<DailyActivityStatRecord[]>;
  findRegisteredTraders(limit: number): Promise<RegisteredTraderStatRecord[]>;
  findRecentEvents(limit: number): Promise<AnalyticsEventRecord[]>;
}

