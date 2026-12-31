import { Response } from "express";

import { DomainException } from "../../domain/exceptions/DomainException";
import { ILoggerService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { ApiResponse } from "../utils/apiResponse";

export function mapDomainCategoryToStatus(category: DomainException["category"]): number {
  switch (category) {
    case "NOT_FOUND":
      return 404;
    case "UNAUTHORIZED":
      return 401;
    case "FORBIDDEN":
      return 403;
    case "CONFLICT":
      return 409;
    case "VALIDATION":
      return 422;
    case "LOCKED":
      return 429;
  }
}

export function handleControllerError(
  res: Response,
  error: unknown,
  logger: ILoggerService
): Response {
  if (error instanceof DomainException) {
    const status = mapDomainCategoryToStatus(error.category);
    return ApiResponse.error(res, status, error.code, error.message);
  }

  logger.error("Unexpected controller error", {
    error: error instanceof Error ? error.message : String(error),
  });
  return ApiResponse.error(res, 500, "INTERNAL_SERVER_ERROR", "An unexpected error occurred");
}

