import { NextFunction, Request, Response } from "express";
import Joi from "joi";

import { ApiResponse } from "../utils/apiResponse";

export function validateBody(schema: Joi.ObjectSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req.body ?? {}, {
      abortEarly: true,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      ApiResponse.error(res, 422, "VALIDATION_ERROR", error.details[0]?.message ?? "Invalid request payload");
      return;
    }
    req.body = value;
    next();
  };
}

