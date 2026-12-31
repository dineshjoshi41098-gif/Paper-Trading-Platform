import { Response } from "express";

import {
  AdminAnalyticsRequest,
  TrackEventRequest,
} from "../../application/Dto/admin/AdminDtos";
import {
  GetAdminAnalyticsUseCase,
  TrackEventUseCase,
} from "../../application/usecases/admin/AnalyticsUseCases";
import { ILoggerService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IAdminController } from "../../domain/interfaces/presentation/controllers/controllers";
import { handleControllerError } from "../../shared/middlewares/errorMapper";
import { IAuthenticatedRequest } from "../../shared/types/http";
import { ApiResponse } from "../../shared/utils/apiResponse";

export class AdminController implements IAdminController {
  constructor(
    private readonly trackEventUseCase: TrackEventUseCase,
    private readonly getAdminAnalyticsUseCase: GetAdminAnalyticsUseCase,
    private readonly logger: ILoggerService
  ) {}

  async trackEvent(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = TrackEventRequest.fromReq(req);
      const result = await this.trackEventUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async getAdminAnalytics(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = AdminAnalyticsRequest.fromReq(req);
      const result = await this.getAdminAnalyticsUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }
}

