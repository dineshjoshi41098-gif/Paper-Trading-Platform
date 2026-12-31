import { AuthenticationRequiredException } from "../../../domain/exceptions/AuthErrors";
import { IAuthenticatedRequest } from "../../../shared/types/http";

export interface PublicUserDto {
  id: number;
  email: string;
  name: string;
  role: string;
}

export interface AuthSessionResponse {
  token: string;
  user: PublicUserDto;
}

export interface MeResponse {
  user: PublicUserDto | null;
  brand_name: string;
  practice_mode: boolean;
  ga4_measurement_id: string;
}

interface SignupRequestData {
  name: string;
  email: string;
  password: string;
  visitorId: string | null;
}

export class SignupRequest {
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly visitorId: string | null;

  constructor(data: SignupRequestData) {
    this.name = data.name;
    this.email = data.email;
    this.password = data.password;
    this.visitorId = data.visitorId;
  }

  static fromReq(req: IAuthenticatedRequest): SignupRequest {
    const body = req.body as Record<string, unknown>;
    return new SignupRequest({
      name: String(body.name ?? ""),
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
      visitorId: typeof body.visitor_id === "string" ? body.visitor_id : null,
    });
  }
}

interface LoginRequestData {
  email: string;
  password: string;
  visitorId: string | null;
}

export class LoginRequest {
  readonly email: string;
  readonly password: string;
  readonly visitorId: string | null;

  constructor(data: LoginRequestData) {
    this.email = data.email;
    this.password = data.password;
    this.visitorId = data.visitorId;
  }

  static fromReq(req: IAuthenticatedRequest): LoginRequest {
    const body = req.body as Record<string, unknown>;
    return new LoginRequest({
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
      visitorId: typeof body.visitor_id === "string" ? body.visitor_id : null,
    });
  }
}

interface DemoLoginRequestData {
  visitorId: string | null;
}

export class DemoLoginRequest {
  readonly visitorId: string | null;

  constructor(data: DemoLoginRequestData) {
    this.visitorId = data.visitorId;
  }

  static fromReq(req: IAuthenticatedRequest): DemoLoginRequest {
    const body = (req.body ?? {}) as Record<string, unknown>;
    return new DemoLoginRequest({
      visitorId: typeof body.visitor_id === "string" ? body.visitor_id : null,
    });
  }
}

interface ChangePasswordRequestData {
  userId: number;
  currentPassword: string;
  newPassword: string;
}

export class ChangePasswordRequest {
  readonly userId: number;
  readonly currentPassword: string;
  readonly newPassword: string;

  constructor(data: ChangePasswordRequestData) {
    this.userId = data.userId;
    this.currentPassword = data.currentPassword;
    this.newPassword = data.newPassword;
  }

  static fromReq(req: IAuthenticatedRequest): ChangePasswordRequest {
    if (!req.user) {
      throw new AuthenticationRequiredException();
    }
    const body = req.body as Record<string, unknown>;
    return new ChangePasswordRequest({
      userId: req.user.id,
      currentPassword: String(body.current_password ?? ""),
      newPassword: String(body.new_password ?? ""),
    });
  }
}

