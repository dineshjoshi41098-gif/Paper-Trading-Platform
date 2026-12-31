import { AdminAccessRequiredException, AuthenticationRequiredException } from "../../../domain/exceptions/AuthErrors";
import { UserRole } from "../../../domain/enum/UserRole";
import { IAuthenticatedRequest } from "../../../shared/types/http";

interface TrackEventRequestData {
  visitorId: string;
  userId: number | null;
  eventName: string;
  page: string;
  meta: Record<string, unknown>;
}

export class TrackEventRequest {
  readonly visitorId: string;
  readonly userId: number | null;
  readonly eventName: string;
  readonly page: string;
  readonly meta: Record<string, unknown>;

  constructor(data: TrackEventRequestData) {
    this.visitorId = data.visitorId;
    this.userId = data.userId;
    this.eventName = data.eventName;
    this.page = data.page;
    this.meta = data.meta;
  }

  static fromReq(req: IAuthenticatedRequest): TrackEventRequest {
    const body = req.body as Record<string, unknown>;
    const rawMeta = body.meta;
    const meta =
      rawMeta && typeof rawMeta === "object" && !Array.isArray(rawMeta)
        ? (rawMeta as Record<string, unknown>)
        : {};
    return new TrackEventRequest({
      visitorId: String(body.visitor_id ?? "").trim(),
      userId: req.user ? req.user.id : null,
      eventName: String(body.event_name ?? "").trim(),
      page: String(body.page ?? "app").trim(),
      meta,
    });
  }
}

interface AdminAnalyticsRequestData {
  adminUserId: number;
}

export class AdminAnalyticsRequest {
  readonly adminUserId: number;

  constructor(data: AdminAnalyticsRequestData) {
    this.adminUserId = data.adminUserId;
  }

  static fromReq(req: IAuthenticatedRequest): AdminAnalyticsRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    if (req.user.role.toUpperCase() !== UserRole.ADMIN) {
      throw new AdminAccessRequiredException();
    }
    return new AdminAnalyticsRequest({ adminUserId: req.user.id });
  }
}

