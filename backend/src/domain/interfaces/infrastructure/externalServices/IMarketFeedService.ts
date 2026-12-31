import { UnderlyingSymbol } from "../../../enum/UnderlyingSymbol";
import {
  ChainSnapshot,
  FeedStatusSummary,
  MarketQuote,
  TickerItem,
} from "../../../types/application/market";

export interface IMarketFeedService {
  getTickers(): TickerItem[];
  getChain(underlying: UnderlyingSymbol, expiry?: string): ChainSnapshot;
  getQuote(
    underlying: UnderlyingSymbol,
    expiry: string,
    strike: number,
    optionType: string
  ): MarketQuote;
  statusSummary(): FeedStatusSummary;
  tickSimulated(): void;
  pollNseOnce(): Promise<boolean>;
}

