import { MarketTickJobProcessor } from "../../application/services/jobs/MarketTickJobProcessor";
import { OrderExecutionService } from "../../application/services/trading/OrderExecutionService";
import {
  GetAdminAnalyticsUseCase,
  TrackEventUseCase,
} from "../../application/usecases/admin/AnalyticsUseCases";
import {
  ChangePasswordUseCase,
  GetMeUseCase,
  LogoutUseCase,
} from "../../application/usecases/auth/AuthUtilityUseCases";
import { DemoLoginUseCase } from "../../application/usecases/auth/DemoLoginUseCase";
import { LoginUseCase } from "../../application/usecases/auth/LoginUseCase";
import { SignupUseCase } from "../../application/usecases/auth/SignupUseCase";
import { CalculatePayoffUseCase } from "../../application/usecases/market/CalculatePayoffUseCase";
import {
  GetOptionChainUseCase,
  GetTickersUseCase,
  PollNseNowUseCase,
  SetPracticeModeUseCase,
} from "../../application/usecases/market/MarketQueryUseCases";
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
import { IDatabaseService, ILoggerService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IMarketFeedService } from "../../domain/interfaces/infrastructure/externalServices/IMarketFeedService";
import { ISessionRepository } from "../../domain/interfaces/infrastructure/repositories/userRepository";
import { DatabaseSeeder } from "../../infrastructure/database/DatabaseSeeder";
import { MarketFeedService } from "../../infrastructure/externalServices/MarketFeedService";
import { ScheduledJobRunner } from "../../infrastructure/jobs/ScheduledJobRunner";
import {
  AnalyticsRepository,
  AppSettingsRepository,
  DeskMessageRepository,
} from "../../infrastructure/repositories/AnalyticsRepository";
import { ClosedTradeRepository } from "../../infrastructure/repositories/ClosedTradeRepository";
import { OrderRepository } from "../../infrastructure/repositories/OrderRepository";
import { PositionRepository } from "../../infrastructure/repositories/PositionRepository";
import { ScheduledJobRepository } from "../../infrastructure/repositories/ScheduledJobRepository";
import { StrategyRepository } from "../../infrastructure/repositories/StrategyRepository";
import {
  SessionRepository,
  UserRepository,
} from "../../infrastructure/repositories/UserRepository";
import { AdminController } from "../controllers/AdminController";
import { AuthController } from "../controllers/AuthController";
import { MarketController } from "../controllers/MarketController";
import { TradingController } from "../controllers/TradingController";

export interface AppComposition {
  sessionRepo: ISessionRepository;
  feedService: IMarketFeedService;
  seeder: DatabaseSeeder;
  jobRunner: ScheduledJobRunner;
  authController: AuthController;
  marketController: MarketController;
  tradingController: TradingController;
  adminController: AdminController;
}

export function createAppComposition(
  db: IDatabaseService,
  logger: ILoggerService,
  ga4MeasurementId: string = process.env.GA4_MEASUREMENT_ID ?? ""
): AppComposition {
  // 1. Repositories (shared instances)
  const userRepo = new UserRepository(db);
  const sessionRepo = new SessionRepository(db);
  const strategyRepo = new StrategyRepository(db);
  const orderRepo = new OrderRepository(db);
  const positionRepo = new PositionRepository(db);
  const closedTradeRepo = new ClosedTradeRepository(db);
  const settingsRepo = new AppSettingsRepository(db);
  const deskMessageRepo = new DeskMessageRepository(db);
  const analyticsRepo = new AnalyticsRepository(db);
  const scheduledJobRepo = new ScheduledJobRepository(db);

  // 2. Services
  const feedService = new MarketFeedService(logger);
  const executionService = new OrderExecutionService(
    orderRepo,
    positionRepo,
    closedTradeRepo,
    settingsRepo,
    feedService
  );
  const marketTickProcessor = new MarketTickJobProcessor(
    settingsRepo,
    feedService,
    executionService,
    logger
  );
  const jobRunner = new ScheduledJobRunner(scheduledJobRepo, marketTickProcessor, logger);
  const seeder = new DatabaseSeeder(
    userRepo,
    strategyRepo,
    orderRepo,
    positionRepo,
    closedTradeRepo,
    deskMessageRepo,
    feedService,
    logger
  );

  // 3. Use Cases
  const signupUseCase = new SignupUseCase(
    userRepo,
    sessionRepo,
    strategyRepo,
    deskMessageRepo,
    analyticsRepo,
    logger
  );
  const loginUseCase = new LoginUseCase(userRepo, sessionRepo, analyticsRepo, logger);
  const demoLoginUseCase = new DemoLoginUseCase(userRepo, sessionRepo, analyticsRepo, logger);
  const logoutUseCase = new LogoutUseCase(sessionRepo, logger);
  const changePasswordUseCase = new ChangePasswordUseCase(userRepo, logger);
  const getMeUseCase = new GetMeUseCase(settingsRepo, ga4MeasurementId);

  const getTickersUseCase = new GetTickersUseCase(feedService, settingsRepo);
  const getOptionChainUseCase = new GetOptionChainUseCase(feedService);
  const calculatePayoffUseCase = new CalculatePayoffUseCase(
    feedService,
    strategyRepo,
    positionRepo
  );
  const setPracticeModeUseCase = new SetPracticeModeUseCase(settingsRepo, feedService);
  const pollNseNowUseCase = new PollNseNowUseCase(feedService);

  const listStrategiesUseCase = new ListStrategiesUseCase(strategyRepo, executionService);
  const createStrategyUseCase = new CreateStrategyUseCase(
    strategyRepo,
    executionService,
    logger
  );
  const tryTestTradeUseCase = new TryTestTradeUseCase(
    strategyRepo,
    feedService,
    executionService,
    logger
  );
  const resetStrategyUseCase = new ResetStrategyUseCase(
    strategyRepo,
    positionRepo,
    orderRepo,
    closedTradeRepo,
    executionService,
    logger
  );
  const placeOrdersUseCase = new PlaceOrdersUseCase(strategyRepo, executionService, logger);
  const cancelOrderUseCase = new CancelOrderUseCase(orderRepo, logger);
  const listPositionsUseCase = new ListPositionsUseCase(
    strategyRepo,
    orderRepo,
    executionService
  );
  const squareOffUseCase = new SquareOffUseCase(
    strategyRepo,
    positionRepo,
    feedService,
    executionService,
    logger
  );
  const getTradeLogUseCase = new GetTradeLogUseCase(
    closedTradeRepo,
    orderRepo,
    positionRepo
  );
  const exportTradeLogCsvUseCase = new ExportTradeLogCsvUseCase(orderRepo);
  const getMessagesUseCase = new GetMessagesUseCase(deskMessageRepo);
  const postMessageUseCase = new PostMessageUseCase(deskMessageRepo);

  const trackEventUseCase = new TrackEventUseCase(analyticsRepo);
  const getAdminAnalyticsUseCase = new GetAdminAnalyticsUseCase(analyticsRepo, userRepo);

  // 4. Controllers
  const authController = new AuthController(
    signupUseCase,
    loginUseCase,
    demoLoginUseCase,
    logoutUseCase,
    changePasswordUseCase,
    getMeUseCase,
    logger
  );
  const marketController = new MarketController(
    getTickersUseCase,
    getOptionChainUseCase,
    calculatePayoffUseCase,
    setPracticeModeUseCase,
    pollNseNowUseCase,
    logger
  );
  const tradingController = new TradingController(
    listStrategiesUseCase,
    createStrategyUseCase,
    tryTestTradeUseCase,
    resetStrategyUseCase,
    placeOrdersUseCase,
    cancelOrderUseCase,
    listPositionsUseCase,
    squareOffUseCase,
    getTradeLogUseCase,
    exportTradeLogCsvUseCase,
    getMessagesUseCase,
    postMessageUseCase,
    logger
  );
  const adminController = new AdminController(
    trackEventUseCase,
    getAdminAnalyticsUseCase,
    logger
  );

  return {
    sessionRepo,
    feedService,
    seeder,
    jobRunner,
    authController,
    marketController,
    tradingController,
    adminController,
  };
}

