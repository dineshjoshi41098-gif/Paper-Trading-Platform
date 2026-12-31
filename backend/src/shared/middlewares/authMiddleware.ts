import { NextFunction, Response } from "express";

import { ISessionRepository } from "../../domain/interfaces/infrastructure/repositories/userRepository";
import { SESSION_COOKIE_NAME } from "../constants/platformRates";
import { IAuthenticatedRequest } from "../types/http";
import { ApiResponse } from "../utils/apiResponse";

function extractToken(req: IAuthenticatedRequest): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  const cookieToken = cookies?.[SESSION_COOKIE_NAME];
  return cookieToken || undefined;
}

export function createOptionalAuthMiddleware(sessionRepo: ISessionRepository) {
  return async (
    req: IAuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const token = extractToken(req);
      if (token) {
        req.sessionToken = token;
        const record = await sessionRepo.findUserByToken(token);
        if (record) {
          req.user = {
            id: record.user_id,
            email: record.email,
            name: record.name,
            role: record.role,
          };
        }
      }
      next();
    } catch (err: unknown) {
      next(err);
    }
  };
}

export function requireAuthMiddleware(
  req: IAuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    ApiResponse.error(res, 401, "AUTHENTICATION_REQUIRED", "Authentication required");
    return;
  }
  next();
}

