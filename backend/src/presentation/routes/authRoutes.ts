import { Router } from "express";

import { IAuthController } from "../../domain/interfaces/presentation/controllers/controllers";
import { requireAuthMiddleware } from "../../shared/middlewares/authMiddleware";
import { validateBody } from "../../shared/middlewares/validateMiddleware";
import {
  changePasswordBodySchema,
  demoLoginBodySchema,
  loginBodySchema,
  signupBodySchema,
} from "../validation/authValidation";

export function createAuthRoutes(controller: IAuthController): Router {
  const router = Router();

  router.post("/signup", validateBody(signupBodySchema), (req, res) =>
    controller.signup(req, res)
  );
  router.post("/login", validateBody(loginBodySchema), (req, res) =>
    controller.login(req, res)
  );
  router.post("/demo", validateBody(demoLoginBodySchema), (req, res) =>
    controller.demoLogin(req, res)
  );
  router.post("/logout", (req, res) => controller.logout(req, res));
  router.post(
    "/change-password",
    requireAuthMiddleware,
    validateBody(changePasswordBodySchema),
    (req, res) => controller.changePassword(req, res)
  );
  router.get("/me", (req, res) => controller.me(req, res));

  return router;
}

