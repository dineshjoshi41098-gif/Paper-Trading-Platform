import { DeskMessage } from "../../../domain/entities/trading/DeskMessage";
import { Strategy } from "../../../domain/entities/trading/Strategy";
import { User } from "../../../domain/entities/auth/User";
import { DeskMessageSender } from "../../../domain/enum/DeskMessageSender";
import { ProductMode } from "../../../domain/enum/ProductMode";
import { UserRole } from "../../../domain/enum/UserRole";
import {
  EmailAlreadyExistsException,
  InvalidEmailException,
} from "../../../domain/exceptions/AuthErrors";
import { ILoggerService } from "../../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import {
  IAnalyticsRepository,
  IDeskMessageRepository,
} from "../../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import { IStrategyRepository } from "../../../domain/interfaces/infrastructure/repositories/strategyRepository";
import {
  ISessionRepository,
  IUserRepository,
} from "../../../domain/interfaces/infrastructure/repositories/userRepository";
import {
  DEFAULT_INITIAL_CAPITAL,
  SESSION_TTL_DAYS,
} from "../../../shared/constants/platformRates";
import { generateSessionToken, generateShortHex, hashPassword } from "../../../shared/utils/crypto";
import { formatIstTimestamp } from "../../../shared/utils/time";
import { AuthSessionResponse, SignupRequest } from "../../Dto/auth/AuthDtos";

export class SignupUseCase {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly sessionRepo: ISessionRepository,
    private readonly strategyRepo: IStrategyRepository,
    private readonly deskMessageRepo: IDeskMessageRepository,
    private readonly analyticsRepo: IAnalyticsRepository,
    private readonly logger: ILoggerService
  ) {}

  async execute(req: SignupRequest): Promise<AuthSessionResponse> {
    this.logger.info("SignupUseCase started");

    const emailClean = req.email.trim().toLowerCase();
    const domainPart = emailClean.split("@")[1] ?? "";
    if (!emailClean.includes("@") || !domainPart.includes(".")) {
      throw new InvalidEmailException();
    }

    const existing = await this.userRepo.findByEmail(emailClean);
    if (existing !== null) {
      throw new EmailAlreadyExistsException();
    }

    const nowIstStr = formatIstTimestamp(new Date());
    const user = await this.userRepo.create(
      User.create({
        email: emailClean,
        name: req.name.trim(),
        passwordHash: hashPassword(req.password),
        role: UserRole.TRADER,
        createdAtIst: nowIstStr,
      })
    );

    const slug = `u${user.id}-first-strategy-${generateShortHex(3)}`;
    await this.strategyRepo.create(
      Strategy.create({
        userId: user.id,
        name: "First strategy",
        slug,
        productMode: ProductMode.POSITIONAL,
        initialCapital: DEFAULT_INITIAL_CAPITAL,
        createdAtIst: nowIstStr,
      })
    );

    await this.deskMessageRepo.create(
      DeskMessage.create({
        userId: user.id,
        sender: DeskMessageSender.DESK,
        title: "Welcome to TradeDesk Paper",
        body: "Your ₹10,00,000 paper trading book is ready. Pick strikes from the Option Chain or build multi-leg spreads with live T+0 & T+1 payoff curves.",
        createdAtIst: nowIstStr,
        isRead: false,
      })
    );

    if (req.visitorId) {
      try {
        await this.analyticsRepo.trackEvent(req.visitorId, user.id, "signup_completed", "login", {});
      } catch (err: unknown) {
        this.logger.error("Signup analytics tracking failed", {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);
    await this.sessionRepo.createSession(token, user.id, expiresAt);

    this.logger.info("SignupUseCase completed", { userId: user.id });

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

