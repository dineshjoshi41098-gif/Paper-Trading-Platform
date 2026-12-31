import { UserRole } from "../../../domain/enum/UserRole";
import { IAnalyticsRepository } from "../../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import { IUserRepository } from "../../../domain/interfaces/infrastructure/repositories/userRepository";
import {
  ADMIN_DAILY_ACTIVITY_LIMIT,
  ADMIN_RECENT_EVENTS_LIMIT,
  ADMIN_TOP_EVENTS_LIMIT,
  ADMIN_TRADERS_LIMIT,
} from "../../../shared/constants/platformRates";
import { AdminAnalyticsRequest, TrackEventRequest } from "../../Dto/admin/AdminDtos";

export class TrackEventUseCase {
  constructor(private readonly analyticsRepo: IAnalyticsRepository) {}

  async execute(req: TrackEventRequest): Promise<{ ok: boolean }> {
    await this.analyticsRepo.trackEvent(
      req.visitorId,
      req.userId,
      req.eventName,
      req.page,
      req.meta
    );
    return { ok: true };
  }
}

export class GetAdminAnalyticsUseCase {
  constructor(
    private readonly analyticsRepo: IAnalyticsRepository,
    private readonly userRepo: IUserRepository
  ) {}

  async execute(_req: AdminAnalyticsRequest): Promise<{
    summary: {
      total_visitors: number;
      active_24h: number;
      total_signups: number;
      total_events: number;
    };
    funnel: Array<{ stage: string; count: number }>;
    top_events: Array<{ event_name: string; clicks: number; unique_users: number }>;
    page_views: Array<{ page: string; views: number; unique_visitors: number }>;
    daily_activity: Array<{ day: string; visitors: number; events: number }>;
    registered_traders: Array<{
      id: number;
      name: string;
      email: string;
      created_at: string;
      strategies_count: number;
      orders_count: number;
    }>;
    recent_events: Array<{
      id: number;
      visitor_id: string;
      event_name: string;
      page: string;
      meta_json: string;
      created_at: string;
      user_name: string | null;
    }>;
  }> {
    const totalVisitors = await this.analyticsRepo.countDistinctVisitors();
    const totalEvents = await this.analyticsRepo.countTotalEvents();
    const totalSignups = await this.userRepo.countByRole(UserRole.TRADER);
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const active24h = await this.analyticsRepo.countActiveVisitorsSince(since24h);

    const [signedUpCnt, terminalCnt, payoffCnt, orderCnt] = await Promise.all([
      this.analyticsRepo.countVisitorsWithEvents([
        "signup_completed",
        "demo_login",
        "login_success",
      ]),
      this.analyticsRepo.countVisitorsWithEvents(["view_terminal"]),
      this.analyticsRepo.countVisitorsWithEvents([
        "leg_added",
        "preset_applied",
        "payoff_simulated",
        "chain_quick_bs",
      ]),
      this.analyticsRepo.countVisitorsWithEvents([
        "order_placed",
        "basket_executed",
        "test_trade_run",
      ]),
    ]);

    const funnel = [
      { stage: "Opened Link", count: totalVisitors },
      { stage: "Signed Up / Demo Login", count: signedUpCnt },
      { stage: "Opened Terminal", count: terminalCnt },
      { stage: "Built / Simulated Payoff", count: payoffCnt },
      { stage: "Placed Order / Basket", count: orderCnt },
    ];

    const topEventsRaw = await this.analyticsRepo.findTopEvents(ADMIN_TOP_EVENTS_LIMIT);
    const pageViewsRaw = await this.analyticsRepo.findPageViews();
    const dailyRaw = await this.analyticsRepo.findDailyActivity(ADMIN_DAILY_ACTIVITY_LIMIT);
    const tradersRaw = await this.analyticsRepo.findRegisteredTraders(ADMIN_TRADERS_LIMIT);
    const recentRaw = await this.analyticsRepo.findRecentEvents(ADMIN_RECENT_EVENTS_LIMIT);

    return {
      summary: {
        total_visitors: totalVisitors,
        active_24h: active24h,
        total_signups: totalSignups,
        total_events: totalEvents,
      },
      funnel,
      top_events: topEventsRaw.map((r) => ({
        event_name: r.event_name,
        clicks: Number(r.clicks),
        unique_users: Number(r.unique_users),
      })),
      page_views: pageViewsRaw.map((r) => ({
        page: r.page,
        views: Number(r.views),
        unique_visitors: Number(r.unique_visitors),
      })),
      daily_activity: dailyRaw
        .map((r) => ({
          day: r.day,
          visitors: Number(r.visitors),
          events: Number(r.events),
        }))
        .reverse(),
      registered_traders: tradersRaw.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        created_at: r.created_at_ist,
        strategies_count: Number(r.strategies_count),
        orders_count: Number(r.orders_count),
      })),
      recent_events: recentRaw.map((e) => ({
        id: e.id,
        visitor_id: e.visitor_id,
        event_name: e.event_name,
        page: e.page,
        meta_json: JSON.stringify(e.meta_json),
        created_at: new Date(e.created_at).toISOString(),
        user_name: e.user_name ?? null,
      })),
    };
  }
}

