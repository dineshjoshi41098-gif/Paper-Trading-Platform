import {
  AuthenticationRequiredException,
  IncorrectPasswordException,
} from "../../../domain/exceptions/AuthErrors";
import { ILoggerService } from "../../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IAppSettingsRepository } from "../../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import {
  ISessionRepository,
  IUserRepository,
} from "../../../domain/interfaces/infrastructure/repositories/userRepository";
import {
  BRAND_NAME,
  PRACTICE_MODE_SETTING_KEY,
} from "../../../shared/constants/platformRates";
import { AuthenticatedActor } from "../../../shared/types/http";
import { hashPassword, verifyPassword } from "../../../shared/utils/crypto";
import { ChangePasswordRequest, MeResponse } from "../../Dto/auth/AuthDtos";

export class LogoutUseCase {
  constructor(
    private readonly sessionRepo: ISessionRepository,
    private readonly logger: ILoggerService
  ) {}

  async execute(token: string | undefined): Promise<{ ok: boolean }> {
    if (token) {
      await this.sessionRepo.deleteByToken(token);
      this.logger.info("LogoutUseCase session invalidated");
    }
    return { ok: true };
  }
}

export class ChangePasswordUseCase {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly logger: ILoggerService
  ) {}

  async execute(req: ChangePasswordRequest): Promise<{ ok: boolean }> {
    this.logger.info("ChangePasswordUseCase started", { userId: req.userId });
    const user = await this.userRepo.findById(req.userId);
    if (user === null) {
      throw new AuthenticationRequiredException();
    }
    if (!verifyPassword(req.currentPassword, user.passwordHash)) {
      throw new IncorrectPasswordException();
    }
    await this.userRepo.updatePasswordHash(user.id, hashPassword(req.newPassword));
    this.logger.info("ChangePasswordUseCase completed", { userId: req.userId });
    return { ok: true };
  }
}

export class GetMeUseCase {
  constructor(
    private readonly settingsRepo: IAppSettingsRepository,
    private readonly ga4MeasurementId: string
  ) {}

  async execute(actor: AuthenticatedActor | undefined): Promise<MeResponse> {
    const pm = await this.settingsRepo.getValue(PRACTICE_MODE_SETTING_KEY);
    return {
      user: actor
        ? {
            id: actor.id,
            email: actor.email,
            name: actor.name,
            role: actor.role.toLowerCase(),
          }
        : null,
      brand_name: BRAND_NAME,
      practice_mode: (pm ?? "on") === "on",
      ga4_measurement_id: this.ga4MeasurementId,
    };
  }
}

