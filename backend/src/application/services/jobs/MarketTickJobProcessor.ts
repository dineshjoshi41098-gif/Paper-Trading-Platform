import { ILoggerService } from "../../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IMarketFeedService } from "../../../domain/interfaces/infrastructure/externalServices/IMarketFeedService";
import { IAppSettingsRepository } from "../../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import {
  NSE_POLL_EVERY_TICKS,
  PRACTICE_MODE_SETTING_KEY,
} from "../../../shared/constants/platformRates";
import { isMarketOpenIst } from "../../../shared/utils/time";
import { OrderExecutionService } from "../trading/OrderExecutionService";

export class MarketTickJobProcessor {
  private tickCounter = 0;

  constructor(
    private readonly settingsRepo: IAppSettingsRepository,
    private readonly feedService: IMarketFeedService,
    private readonly executionService: OrderExecutionService,
    private readonly logger: ILoggerService
  ) { }

  async execute(): Promise<void> {
    try {
      const setting = await this.settingsRepo.getValue(PRACTICE_MODE_SETTING_KEY);
      const practice = (setting ?? "on") === "on";

      if (this.tickCounter % NSE_POLL_EVERY_TICKS === 0 && (isMarketOpenIst() || !practice)) {
        await this.feedService.pollNseOnce();
      } else if (practice) {
        this.feedService.tickSimulated();
      }

      await this.executionService.processWorkingOrders();
    } catch (err: unknown) {
      this.logger.error("MarketTickJobProcessor failed", {
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      this.tickCounter += 1;
    }
  }
}

