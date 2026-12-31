import { Router } from "express";

import { ITradingController } from "../../domain/interfaces/presentation/controllers/controllers";
import { requireAuthMiddleware } from "../../shared/middlewares/authMiddleware";
import { validateBody } from "../../shared/middlewares/validateMiddleware";
import {
  createStrategyBodySchema,
  deskMessageBodySchema,
  placeBasketBodySchema,
  squareOffBodySchema,
} from "../validation/tradingValidation";

export function createTradingRoutes(controller: ITradingController): Router {
  const router = Router();

  // Specific/static routes first; attach requireAuthMiddleware per route so sibling /api routers remain unaffected
  router.get("/strategies", requireAuthMiddleware, (req, res) =>
    controller.listStrategies(req, res)
  );
  router.post(
    "/strategies",
    requireAuthMiddleware,
    validateBody(createStrategyBodySchema),
    (req, res) => controller.createStrategy(req, res)
  );
  router.post(
    "/strategies/:strategyId/test-trade",
    requireAuthMiddleware,
    (req, res) => controller.tryTestTrade(req, res)
  );
  router.post(
    "/strategies/:strategyId/reset",
    requireAuthMiddleware,
    (req, res) => controller.resetStrategy(req, res)
  );
  router.post(
    "/strategies/:strategyId/orders",
    requireAuthMiddleware,
    validateBody(placeBasketBodySchema),
    (req, res) => controller.placeOrders(req, res)
  );

  router.delete("/orders/:orderId", requireAuthMiddleware, (req, res) =>
    controller.cancelOrder(req, res)
  );

  router.post(
    "/positions/square-off",
    requireAuthMiddleware,
    validateBody(squareOffBodySchema),
    (req, res) => controller.squareOff(req, res)
  );
  router.get("/positions", requireAuthMiddleware, (req, res) =>
    controller.listPositions(req, res)
  );

  router.get("/trade-log/csv", requireAuthMiddleware, (req, res) =>
    controller.exportTradeLogCsv(req, res)
  );
  router.get("/trade-log", requireAuthMiddleware, (req, res) =>
    controller.getTradeLog(req, res)
  );

  router.get("/messages", requireAuthMiddleware, (req, res) =>
    controller.getMessages(req, res)
  );
  router.post(
    "/messages",
    requireAuthMiddleware,
    validateBody(deskMessageBodySchema),
    (req, res) => controller.postMessage(req, res)
  );

  return router;
}
