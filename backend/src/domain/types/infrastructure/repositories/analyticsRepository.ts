export interface DeskMessageRecord {
  id: number;
  user_id: number;
  sender: string;
  title: string;
  body: string;
  created_at_ist: string;
  is_read: boolean;
  created_at: Date;
}

export interface AnalyticsEventRecord {
  id: number;
  visitor_id: string;
  user_id: number | null;
  event_name: string;
  page: string;
  meta_json: Record<string, unknown>;
  created_at: Date;
  user_name?: string | null;
}

export interface TopEventStatRecord {
  event_name: string;
  clicks: string;
  unique_users: string;
}

export interface PageViewStatRecord {
  page: string;
  views: string;
  unique_visitors: string;
}

export interface DailyActivityStatRecord {
  day: string;
  visitors: string;
  events: string;
}

export interface RegisteredTraderStatRecord {
  id: number;
  name: string;
  email: string;
  created_at_ist: string;
  strategies_count: string;
  orders_count: string;
}

export interface ScheduledJobRecord {
  id: number;
  job_type: string;
  payload: Record<string, unknown>;
  status: string;
  run_at: Date;
  attempts: number;
  last_error: string | null;
  created_at: Date;
  updated_at: Date;
}

