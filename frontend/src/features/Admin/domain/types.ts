export interface AdminAnalyticsResponse {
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
}

