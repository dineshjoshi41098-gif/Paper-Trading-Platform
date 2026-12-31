import { DemoAccountUnavailableException } from "../../../domain/exceptions/AuthErrors";
import { ILoggerService } from "../../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IAnalyticsRepository } from "../../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import {
  ISessionRepository,
  IUserRepository,
} from "../../../domain/interfaces/infrastructure/repositories/userRepository";
import {
  DEMO_EMAIL,
  DEMO_PASSWORD,
  SESSION_TTL_DAYS,
} from "../../../shared/constants/platformRates";
import { generateSessionToken, verifyPassword } from "../../../shared/utils/crypto";
import { AuthSessionResponse, DemoLoginRequest } from "../../Dto/auth/AuthDtos";

export class DemoLoginUseCase {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly sessionRepo: ISessionRepository,
    private readonly analyticsRepo: IAnalyticsRepository,
    private readonly logger: ILoggerService
  ) {}

  async execute(req: DemoLoginRequest): Promise<AuthSessionResponse> {
    this.logger.info("DemoLoginUseCase started");

    const demoUser = await this.userRepo.findByEmail(DEMO_EMAIL);
    if (demoUser === null || !verifyPassword(DEMO_PASSWORD, demoUser.passwordHash)) {
      throw new DemoAccountUnavailableException();
    }

    if (req.visitorId) {
      try {
        await this.analyticsRepo.trackEvent(req.visitorId, demoUser.id, "demo_login", "login", {});
      } catch (err: unknown) {
        this.logger.error("Demo login analytics tracking failed", {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);
    await this.sessionRepo.createSession(token, demoUser.id, expiresAt);

    this.logger.info("DemoLoginUseCase completed", { userId: demoUser.id });

    return {
      token,
      user: {
        id: demoUser.id,
        email: demoUser.email,
        name: demoUser.name,
        role: demoUser.role.toLowerCase(),
      },
    };
  }
}

