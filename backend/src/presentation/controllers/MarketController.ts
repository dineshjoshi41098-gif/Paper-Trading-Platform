import { Response } from "express";

import {
  CalculatePayoffRequest,
  GetOptionChainRequest,
  SetPracticeModeRequest,
} from "../../application/Dto/market/MarketDtos";
import { CalculatePayoffUseCase } from "../../application/usecases/market/CalculatePayoffUseCase";
import {
  GetOptionChainUseCase,
  GetTickersUseCase,
  PollNseNowUseCase,
  SetPracticeModeUseCase,
} from "../../application/usecases/market/MarketQueryUseCases";
import { ILoggerService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IMarketController } from "../../domain/interfaces/presentation/controllers/controllers";
import { handleControllerError } from "../../shared/middlewares/errorMapper";
import { IAuthenticatedRequest } from "../../shared/types/http";
import { ApiResponse } from "../../shared/utils/apiResponse";

export class MarketController implements IMarketController {
  constructor(
    private readonly getTickersUseCase: GetTickersUseCase,
    private readonly getOptionChainUseCase: GetOptionChainUseCase,
    private readonly calculatePayoffUseCase: CalculatePayoffUseCase,
    private readonly setPracticeModeUseCase: SetPracticeModeUseCase,
    private readonly pollNseNowUseCase: PollNseNowUseCase,
    private readonly logger: ILoggerService
  ) {}

  async getTickers(_req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const result = await this.getTickersUseCase.execute();
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async getOptionChain(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = GetOptionChainRequest.fromReq(req);
      const result = await this.getOptionChainUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async calculatePayoff(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = CalculatePayoffRequest.fromReq(req);
      const result = await this.calculatePayoffUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async setPracticeMode(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = SetPracticeModeRequest.fromReq(req);
      const result = await this.setPracticeModeUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async pollNow(_req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const result = await this.pollNseNowUseCase.execute();
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }
}

