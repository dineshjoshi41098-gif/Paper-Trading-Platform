import { Response } from "express";

import {
  ChangePasswordRequest,
  DemoLoginRequest,
  LoginRequest,
  SignupRequest,
} from "../../application/Dto/auth/AuthDtos";
import {
  ChangePasswordUseCase,
  GetMeUseCase,
  LogoutUseCase,
} from "../../application/usecases/auth/AuthUtilityUseCases";
import { DemoLoginUseCase } from "../../application/usecases/auth/DemoLoginUseCase";
import { LoginUseCase } from "../../application/usecases/auth/LoginUseCase";
import { SignupUseCase } from "../../application/usecases/auth/SignupUseCase";
import { ILoggerService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IAuthController } from "../../domain/interfaces/presentation/controllers/controllers";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_DAYS,
} from "../../shared/constants/platformRates";
import { handleControllerError } from "../../shared/middlewares/errorMapper";
import { IAuthenticatedRequest } from "../../shared/types/http";
import { ApiResponse } from "../../shared/utils/apiResponse";

export class AuthController implements IAuthController {
  constructor(
    private readonly signupUseCase: SignupUseCase,
    private readonly loginUseCase: LoginUseCase,
    private readonly demoLoginUseCase: DemoLoginUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly changePasswordUseCase: ChangePasswordUseCase,
    private readonly getMeUseCase: GetMeUseCase,
    private readonly logger: ILoggerService
  ) {}

  private attachSessionCookie(res: Response, token: string): void {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: SESSION_TTL_DAYS * 86_400_000,
    });
  }

  async signup(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = SignupRequest.fromReq(req);
      const result = await this.signupUseCase.execute(dto);
      this.attachSessionCookie(res, result.token);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async login(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = LoginRequest.fromReq(req);
      const result = await this.loginUseCase.execute(dto);
      this.attachSessionCookie(res, result.token);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async demoLogin(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = DemoLoginRequest.fromReq(req);
      const result = await this.demoLoginUseCase.execute(dto);
      this.attachSessionCookie(res, result.token);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async logout(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const result = await this.logoutUseCase.execute(req.sessionToken);
      res.clearCookie(SESSION_COOKIE_NAME);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async changePassword(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const dto = ChangePasswordRequest.fromReq(req);
      const result = await this.changePasswordUseCase.execute(dto);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }

  async me(req: IAuthenticatedRequest, res: Response): Promise<Response> {
    try {
      const result = await this.getMeUseCase.execute(req.user);
      return ApiResponse.ok(res, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, this.logger);
    }
  }
}

