import { Router } from "express";

import { IMarketController } from "../../domain/interfaces/presentation/controllers/controllers";
import { requireAuthMiddleware } from "../../shared/middlewares/authMiddleware";
import { validateBody } from "../../shared/middlewares/validateMiddleware";
import {
  calculatePayoffBodySchema,
  practiceModeBodySchema,
} from "../validation/marketValidation";

export function createMarketRoutes(controller: IMarketController): Router {
  const router = Router();

  router.get("/tickers", (req, res) => controller.getTickers(req, res));
  router.get("/chain", (req, res) => controller.getOptionChain(req, res));
  router.post(
    "/payoff",
    requireAuthMiddleware,
    validateBody(calculatePayoffBodySchema),
    (req, res) => controller.calculatePayoff(req, res)
  );
  router.post(
    "/practice-mode",
    requireAuthMiddleware,
    validateBody(practiceModeBodySchema),
    (req, res) => controller.setPracticeMode(req, res)
  );
  router.post("/poll-now", requireAuthMiddleware, (req, res) =>
    controller.pollNow(req, res)
  );

  return router;
}

