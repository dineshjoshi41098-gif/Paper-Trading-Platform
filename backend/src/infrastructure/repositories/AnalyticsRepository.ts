import { DeskMessage } from "../../domain/entities/trading/DeskMessage";
import { IDatabaseService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import {
  IAnalyticsRepository,
  IAppSettingsRepository,
  IDeskMessageRepository,
} from "../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import {
  AnalyticsEventRecord,
  DailyActivityStatRecord,
  DeskMessageRecord,
  PageViewStatRecord,
  RegisteredTraderStatRecord,
  TopEventStatRecord,
} from "../../domain/types/infrastructure/repositories/analyticsRepository";

export class AppSettingsRepository implements IAppSettingsRepository {
  constructor(private readonly db: IDatabaseService) {}

  async getValue(key: string): Promise<string | null> {
    const rows = await this.db.select<{ value: string }>(
      "GET_APP_SETTING",
      "SELECT value FROM app_settings WHERE key = $1 LIMIT 1",
      [key]
    );
    return rows.length > 0 ? rows[0].value : null;
  }

  async upsertValue(key: string, value: string): Promise<void> {
    await this.db.execute(
      "UPSERT_APP_SETTING",
      `
      INSERT INTO app_settings (key, value)
      VALUES ($1, $2)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
      `,
      [key, value]
    );
  }
}

export class DeskMessageRepository implements IDeskMessageRepository {
  constructor(private readonly db: IDatabaseService) {}

  async create(message: DeskMessage): Promise<DeskMessage> {
    const rows = await this.db.insert<DeskMessageRecord>(
      "CREATE_DESK_MESSAGE",
      `
      INSERT INTO desk_messages (user_id, sender, title, body, created_at_ist, is_read)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
      `,
      [
        message.userId,
        message.sender,
        message.title,
        message.body,
        message.createdAtIst,
        message.isRead,
      ]
    );
    if (rows.length === 0) {
      throw new Error("Failed to insert desk message");
    }
    return DeskMessage.fromDto(rows[0]);
  }

  async findRecentByUser(userId: number, limit: number): Promise<DeskMessage[]> {
    const rows = await this.db.select<DeskMessageRecord>(
      "FIND_DESK_MESSAGES_BY_USER",
      "SELECT * FROM desk_messages WHERE user_id = $1 ORDER BY id DESC LIMIT $2",
      [userId, limit]
    );
    return rows.map(DeskMessage.fromDto);
  }

  async markAllReadByUser(userId: number): Promise<void> {
    await this.db.execute(
      "MARK_DESK_MESSAGES_READ",
      "UPDATE desk_messages SET is_read = TRUE WHERE user_id = $1",
      [userId]
    );
  }
}

export class AnalyticsRepository implements IAnalyticsRepository {
  constructor(private readonly db: IDatabaseService) {}

  async trackEvent(
    visitorId: string,
    userId: number | null,
    eventName: string,
    page: string,
    meta: Record<string, unknown>
  ): Promise<void> {
    await this.db.insert<{ id: number }>(
      "TRACK_ANALYTICS_EVENT",
      `
      INSERT INTO analytics_events (visitor_id, user_id, event_name, page, meta_json)
      VALUES ($1, $2, $3, $4, $5::jsonb)
      RETURNING id
      `,
      [visitorId, userId, eventName, page, JSON.stringify(meta)]
    );
  }

  async countDistinctVisitors(): Promise<number> {
    const rows = await this.db.select<{ c: string }>(
      "COUNT_DISTINCT_VISITORS",
      "SELECT COUNT(DISTINCT visitor_id) AS c FROM analytics_events"
    );
    return Number(rows[0]?.c ?? 0);
  }

  async countTotalEvents(): Promise<number> {
    const rows = await this.db.select<{ c: string }>(
      "COUNT_TOTAL_EVENTS",
      "SELECT COUNT(*) AS c FROM analytics_events"
    );
    return Number(rows[0]?.c ?? 0);
  }

  async countActiveVisitorsSince(since: Date): Promise<number> {
    const rows = await this.db.select<{ c: string }>(
      "COUNT_ACTIVE_VISITORS_SINCE",
      "SELECT COUNT(DISTINCT visitor_id) AS c FROM analytics_events WHERE created_at >= $1",
      [since]
    );
    return Number(rows[0]?.c ?? 0);
  }

  async countVisitorsWithEvents(eventNames: string[]): Promise<number> {
    const rows = await this.db.select<{ c: string }>(
      "COUNT_VISITORS_WITH_EVENTS",
      "SELECT COUNT(DISTINCT visitor_id) AS c FROM analytics_events WHERE event_name = ANY($1)",
      [eventNames]
    );
    return Number(rows[0]?.c ?? 0);
  }

  async findTopEvents(limit: number): Promise<TopEventStatRecord[]> {
    return this.db.select<TopEventStatRecord>(
      "FIND_TOP_ANALYTICS_EVENTS",
      `
      SELECT event_name,
             COUNT(*) AS clicks,
             COUNT(DISTINCT visitor_id) AS unique_users
      FROM analytics_events
      GROUP BY event_name
      ORDER BY clicks DESC
      LIMIT $1
      `,
      [limit]
    );
  }

  async findPageViews(): Promise<PageViewStatRecord[]> {
    return this.db.select<PageViewStatRecord>(
      "FIND_ANALYTICS_PAGE_VIEWS",
      `
      SELECT page,
             COUNT(*) AS views,
             COUNT(DISTINCT visitor_id) AS unique_visitors
      FROM analytics_events
      GROUP BY page
      ORDER BY views DESC
      `
    );
  }

  async findDailyActivity(limit: number): Promise<DailyActivityStatRecord[]> {
    return this.db.select<DailyActivityStatRecord>(
      "FIND_ANALYTICS_DAILY_ACTIVITY",
      `
      SELECT TO_CHAR(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day,
             COUNT(DISTINCT visitor_id) AS visitors,
             COUNT(*) AS events
      FROM analytics_events
      GROUP BY TO_CHAR(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')
      ORDER BY day DESC
      LIMIT $1
      `,
      [limit]
    );
  }

  async findRegisteredTraders(limit: number): Promise<RegisteredTraderStatRecord[]> {
    return this.db.select<RegisteredTraderStatRecord>(
      "FIND_REGISTERED_TRADERS",
      `
      SELECT u.id,
             u.name,
             u.email,
             u.created_at_ist,
             (SELECT COUNT(*) FROM strategies s WHERE s.user_id = u.id) AS strategies_count,
             (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count
      FROM users u
      WHERE UPPER(u.role) = 'TRADER'
      ORDER BY u.id DESC
      LIMIT $1
      `,
      [limit]
    );
  }

  async findRecentEvents(limit: number): Promise<AnalyticsEventRecord[]> {
    return this.db.select<AnalyticsEventRecord>(
      "FIND_RECENT_ANALYTICS_EVENTS",
      `
      SELECT e.id, e.visitor_id, e.user_id, e.event_name, e.page, e.meta_json, e.created_at,
             u.name AS user_name
      FROM analytics_events e
      LEFT JOIN users u ON u.id = e.user_id
      ORDER BY e.id DESC
      LIMIT $1
      `,
      [limit]
    );
  }
}

