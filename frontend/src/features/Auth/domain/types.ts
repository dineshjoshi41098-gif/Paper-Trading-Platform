export type UserRole = "trader" | "admin";

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

export interface AuthSessionState {
  user: AuthUser | null;
  brandName: string;
  practiceMode: boolean;
  ga4MeasurementId: string;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
  visitor_id: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  visitor_id: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export type AuthMode = "signup" | "login";

