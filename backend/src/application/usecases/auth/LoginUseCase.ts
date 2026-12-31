import { InvalidCredentialsException } from "../../../domain/exceptions/AuthErrors";
import { ILoggerService } from "../../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IAnalyticsRepository } from "../../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import {
  ISessionRepository,
  IUserRepository,
} from "../../../domain/interfaces/infrastructure/repositories/userRepository";
import { SESSION_TTL_DAYS } from "../../../shared/constants/platformRates";
import { generateSessionToken, verifyPassword } from "../../../shared/utils/crypto";
import { AuthSessionResponse, LoginRequest } from "../../Dto/auth/AuthDtos";

export class LoginUseCase {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly sessionRepo: ISessionRepository,
    private readonly analyticsRepo: IAnalyticsRepository,
    private readonly logger: ILoggerService
  ) {}

  async execute(req: LoginRequest): Promise<AuthSessionResponse> {
    const emailClean = req.email.trim().toLowerCase();
    this.logger.info("LoginUseCase started");

    const user = await this.userRepo.findByEmail(emailClean);
    if (user === null || !verifyPassword(req.password, user.passwordHash)) {
      throw new InvalidCredentialsException();
    }

    if (req.visitorId) {
      try {
        await this.analyticsRepo.trackEvent(req.visitorId, user.id, "login_success", "login", {});
      } catch (err: unknown) {
        this.logger.error("Login analytics tracking failed", {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);
    await this.sessionRepo.createSession(token, user.id, expiresAt);

    this.logger.info("LoginUseCase completed", { userId: user.id });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role.toLowerCase(),
      },
    };
  }
}

