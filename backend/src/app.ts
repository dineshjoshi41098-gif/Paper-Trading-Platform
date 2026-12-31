import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Express, NextFunction, Request, Response } from "express";

import { IDatabaseService, ILoggerService } from "./domain/interfaces/infrastructure/externalServices/IDatabaseService";
import {
  AppComposition,
  createAppComposition,
} from "./presentation/factories/appFactory";
import { createAdminRoutes } from "./presentation/routes/adminRoutes";
import { createAuthRoutes } from "./presentation/routes/authRoutes";
import { createMarketRoutes } from "./presentation/routes/marketRoutes";
import { createTradingRoutes } from "./presentation/routes/tradingRoutes";
import { BRAND_NAME } from "./shared/constants/platformRates";
import { createOptionalAuthMiddleware } from "./shared/middlewares/authMiddleware";
import { ApiResponse } from "./shared/utils/apiResponse";

export interface BuiltExpressApp {
  app: Express;
  composition: AppComposition;
}

export function buildExpressApp(
  db: IDatabaseService,
  logger: ILoggerService
): BuiltExpressApp {
  const app = express();
  const composition = createAppComposition(db, logger);

  const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";
  app.use(
    cors({
      origin: corsOrigin.split(",").map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(createOptionalAuthMiddleware(composition.sessionRepo));

  app.get("/health", (_req: Request, res: Response) => {
    ApiResponse.ok(res, { status: "ok", app: BRAND_NAME });
  });

  app.use("/api/auth", createAuthRoutes(composition.authController));
  app.use("/api/market", createMarketRoutes(composition.marketController));
  app.use("/api", createTradingRoutes(composition.tradingController));
  app.use("/api", createAdminRoutes(composition.adminController));

  // Fallback global error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    logger.error("Unhandled Express middleware error", {
      error: err instanceof Error ? err.message : String(err),
    });
    ApiResponse.error(res, 500, "INTERNAL_SERVER_ERROR", "An unexpected error occurred");
  });

  return { app, composition };
}

