import { Response } from "express";

export interface ErrorPayload {
  code: string;
  message: string;
  detail: string;
}

export class ApiResponse {
  static ok<T>(res: Response, payload: T, statusCode: number = 200): Response {
    return res.status(statusCode).json(payload);
  }

  static error(
    res: Response,
    statusCode: number,
    code: string,
    message: string
  ): Response {
    const payload: ErrorPayload = {
      code,
      message,
      detail: message,
    };
    return res.status(statusCode).json(payload);
  }
}

