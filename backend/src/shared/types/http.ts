import { Request } from "express";

export interface AuthenticatedActor {
  id: number;
  email: string;
  name: string;
  role: string;
}

export interface IAuthenticatedRequest extends Request {
  user?: AuthenticatedActor;
  sessionToken?: string;
}

