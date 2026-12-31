import { UnderlyingSymbol } from "../../../domain/enum/UnderlyingSymbol";
import { UnsupportedUnderlyingException } from "../../../domain/exceptions/MarketErrors";
import { IMarketFeedService } from "../../../domain/interfaces/infrastructure/externalServices/IMarketFeedService";
import { IAppSettingsRepository } from "../../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import {
  FeedStatusSummary,
  TickerItem,
} from "../../../domain/types/application/market";
import {
  INDEX_SPECS,
  PRACTICE_MODE_SETTING_KEY,
} from "../../../shared/constants/platformRates";
import {
  GetOptionChainRequest,
  SetPracticeModeRequest,
} from "../../Dto/market/MarketDtos";

export interface TickersResponse extends FeedStatusSummary {
  tickers: TickerItem[];
  practice_mode: boolean;
}

export class GetTickersUseCase {
  constructor(
    private readonly feedService: IMarketFeedService,
    private readonly settingsRepo: IAppSettingsRepository
  ) {}

  async execute(): Promise<TickersResponse> {
    const pm = await this.settingsRepo.getValue(PRACTICE_MODE_SETTING_KEY);
    const status = this.feedService.statusSummary();
    return {
      tickers: this.feedService.getTickers(),
      practice_mode: (pm ?? "on") === "on",
      ...status,
    };
  }
}

export class GetOptionChainUseCase {
  constructor(private readonly feedService: IMarketFeedService) {}

  async execute(req: GetOptionChainRequest): Promise<Record<string, unknown>> {
    const upper = req.underlying.toUpperCase();
    if (!(upper in INDEX_SPECS)) {
      throw new UnsupportedUnderlyingException(req.underlying);
    }
    const snap = this.feedService.getChain(upper as UnderlyingSymbol, req.expiry);
    const ageSeconds = Math.max(0, Math.floor((Date.now() - snap.updated_at.getTime()) / 1000));
    return {
      underlying: snap.underlying,
      spot: snap.spot,
      change_pct: snap.change_pct,
      lot_size: snap.lot_size,
      strike_step: snap.strike_step,
      expiries: snap.expiries,
      selected_expiry: snap.selected_expiry,
      dte_days: snap.dte_days,
      futures_ltp: snap.futures_ltp,
      rows: snap.rows,
      pcr: snap.pcr,
      max_pain: snap.max_pain,
      source: snap.source,
      updated_at_ist: snap.updated_at_ist,
      age_seconds: ageSeconds,
    };
  }
}

export class SetPracticeModeUseCase {
  constructor(
    private readonly settingsRepo: IAppSettingsRepository,
    private readonly feedService: IMarketFeedService
  ) {}

  async execute(req: SetPracticeModeRequest): Promise<{ practice_mode: boolean }> {
    await this.settingsRepo.upsertValue(PRACTICE_MODE_SETTING_KEY, req.enabled ? "on" : "off");
    if (req.enabled) {
      this.feedService.tickSimulated();
    }
    return { practice_mode: req.enabled };
  }
}

export class PollNseNowUseCase {
  constructor(private readonly feedService: IMarketFeedService) {}

  async execute(): Promise<FeedStatusSummary & { nse_live: boolean }> {
    const ok = await this.feedService.pollNseOnce();
    return {
      nse_live: ok,
      ...this.feedService.statusSummary(),
    };
  }
}

