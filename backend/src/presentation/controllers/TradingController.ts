import { Response } from "express";

import {
  CancelOrderRequest,
  CreateStrategyRequest,
  OptionalStrategyFilterRequest,
  PlaceBasketRequest,
  PostDeskMessageRequest,
  SquareOffRequest,
  StrategyActionRequest,
  UserScopedRequest,
} from "../../application/Dto/trading/TradingDtos";
import {
  GetMessagesUseCase,
  PostMessageUseCase,
} from "../../application/usecases/trading/DeskMessageUseCases";
import {
  CancelOrderUseCase,
  ListPositionsUseCase,
  PlaceOrdersUseCase,
  SquareOffUseCase,
} from "../../application/usecases/trading/OrderUseCases";
import {
  CreateStrategyUseCase,
  ListStrategiesUseCase,
  ResetStrategyUseCase,
  TryTestTradeUseCase,
} from "../../application/usecases/trading/StrategyUseCases";
import {
  ExportTradeLogCsvUseCase,
  GetTradeLogUseCase,
} from "../../application/usecases/trading/TradeLogUseCases";
import { ILoggerService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { ITradingController } from "../../domain/interfaces/presentation/controllers/controllers";
import { handleControllerError } from "../../shared/middlewares/errorMapper";
import { IAuthenticatedRequest } from "../../shared/types/http";
import { ApiResponse } from "../../shared/utils/apiResponse";

export class TradingController implements ITradingController {
  constructor(
    private readonly listStrategiesUseCase: ListStrategiesUseCase,
    private readonly createStrategyUseCase: CreateStrategyUseCase,
    private readonly tryTestTradeUseCase: TryTestTradeUseCase,
    private readonly resetStrategyUseCase: ResetStrategyUseCase,
    private readonly placeOrdersUseCase: PlaceOrdersUseCase,
    private readonly cancelOrderUseCase: CancelOrderUseCase,
    private readonly listPositionsUseCase: ListPositionsUseCase,
    private readonly squareOffUseCase: SquareOffUseCase,
    private readonly getTradeLogUseCase: GetTradeLogUseCase,
    private readonly exportTradeLogCsvUseCase: ExportTradeLogCsvUseCase,
    private readonly getMessagesUseCase: GetMessagesUseCase,
    private readonly postMessageUseCase: PostMessageUseCase,
    private readonly logger: ILoggerService
  ) {}

  async listStrategies(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = UserScopedRequest.fromReq(req);
      const result = await this.listStrategiesUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async createStrategy(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = CreateStrategyRequest.fromReq(req);
      const result = await this.createStrategyUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async tryTestTrade(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = StrategyActionRequest.fromReq(req);
      const result = await this.tryTestTradeUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async resetStrategy(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = StrategyActionRequest.fromReq(req);
      const result = await this.resetStrategyUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async placeOrders(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = PlaceBasketRequest.fromReq(req);
      const result = await this.placeOrdersUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async cancelOrder(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = CancelOrderRequest.fromReq(req);
      const result = await this.cancelOrderUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async listPositions(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = OptionalStrategyFilterRequest.fromReq(req);
      const result = await this.listPositionsUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async squareOff(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = SquareOffRequest.fromReq(req);
      const result = await this.squareOffUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async getTradeLog(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = OptionalStrategyFilterRequest.fromReq(req);
      const result = await this.getTradeLogUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async exportTradeLogCsv(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = OptionalStrategyFilterRequest.fromReq(req);
      const csv = await this.exportTradeLogCsvUseCase.execute(dto);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", "attachment; filename=tradedesk_orders.csv");
      return res.status(200).send(csv);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async getMessages(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = UserScopedRequest.fromReq(req);
      const result = await this.getMessagesUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async postMessage(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = PostDeskMessageRequest.fromReq(req);
      const result = await this.postMessageUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }
}

