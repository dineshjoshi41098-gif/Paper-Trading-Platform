import { Router } from "express";

import { IAdminController } from "../../domain/interfaces/presentation/controllers/controllers";
import { requireAuthMiddleware } from "../../shared/middlewares/authMiddleware";
import { validateBody } from "../../shared/middlewares/validateMiddleware";
import { trackEventBodySchema } from "../validation/tradingValidation";

export function createAdminRoutes(controller: IAdminController): Router {
  const router = Router();

  router.post("/track", validateBody(trackEventBodySchema), (req, res) =>
    controller.trackEvent(req, res)
  );
  router.get("/admin/analytics", requireAuthMiddleware, (req, res) =>
    controller.getAdminAnalytics(req, res)
  );

  return router;
}

