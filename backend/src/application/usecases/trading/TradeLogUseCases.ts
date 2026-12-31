import { OrderStatus } from "../../../domain/enum/OrderStatus";
import { IClosedTradeRepository } from "../../../domain/interfaces/infrastructure/repositories/closedTradeRepository";
import { IOrderRepository } from "../../../domain/interfaces/infrastructure/repositories/orderRepository";
import { IPositionRepository } from "../../../domain/interfaces/infrastructure/repositories/positionRepository";
import { OrderDtoOutput } from "../../../domain/types/application/usecases/trading/tradingTypes";
import { TRADE_LOG_ORDERS_LIMIT } from "../../../shared/constants/platformRates";
import { formatIstMonth } from "../../../shared/utils/time";
import { OptionalStrategyFilterRequest } from "../../Dto/trading/TradingDtos";
import { OrderMapper } from "../../mappers/trading/OrderMapper";

interface ClosedTradeSummaryItem {
  id: number;
  strategy_id: number;
  user_id: number;
  symbol: string;
  underlying: string;
  expiry: string;
  strike: number;
  option_type: string;
  qty: number;
  entry_price: number;
  exit_price: number;
  gross_pnl: number;
  charges: number;
  net_pnl: number;
  closed_date_ist: string;
  closed_at_ist: string;
}

interface DailyPnlBucket {
  day: string;
  gross_pnl: number;
  charges: number;
  net_pnl: number;
  closes: number;
  trades: ClosedTradeSummaryItem[];
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export class GetTradeLogUseCase {
  constructor(
    private readonly closedTradeRepo: IClosedTradeRepository,
    private readonly orderRepo: IOrderRepository,
    private readonly positionRepo: IPositionRepository
  ) {}

  async execute(req: OptionalStrategyFilterRequest): Promise<{
    kpis: {
      all_time_net_pnl: number;
      closed_trips: number;
      winning_days_pct: number;
      up_days: number;
      down_days: number;
      total_days: number;
      best_day: { day: string; net_pnl: number } | null;
      worst_day: { day: string; net_pnl: number } | null;
      avg_per_day: number;
      closed_charges: number;
    };
    orders: OrderDtoOutput[];
    daily_pnl: DailyPnlBucket[];
    cumulative_pnl: Array<{ day: string; cumulative_pnl: number; day_pnl: number }>;
    charges_breakdown: {
      brokerage: number;
      stt: number;
      exchange_txn: number;
      sebi: number;
      ipft: number;
      stamp_duty: number;
      gst: number;
      total: number;
      filled_count: number;
      closed_deducted: number;
      open_accrued: number;
    };
    current_month: string;
  }> {
    const closedTrades = await this.closedTradeRepo.findByUserOrdered(
      req.userId,
      req.strategyId
    );
    const orders = await this.orderRepo.findRecentByUser(
      req.userId,
      TRADE_LOG_ORDERS_LIMIT,
      req.strategyId
    );
    const accruedList = await this.positionRepo.findAccruedChargesByUser(
      req.userId,
      req.strategyId
    );

    const dailyMap = new Map<string, DailyPnlBucket>();
    for (const c of closedTrades) {
      const existing = dailyMap.get(c.closedDateIst) ?? {
        day: c.closedDateIst,
        gross_pnl: 0,
        charges: 0,
        net_pnl: 0,
        closes: 0,
        trades: [],
      };
      existing.gross_pnl = round2(existing.gross_pnl + c.grossPnl);
      existing.charges = round2(existing.charges + c.charges);
      existing.net_pnl = round2(existing.net_pnl + c.netPnl);
      existing.closes += 1;
      existing.trades.push({
        id: c.id,
        strategy_id: c.strategyId,
        user_id: c.userId,
        symbol: c.symbol,
        underlying: c.underlying,
        expiry: c.expiry,
        strike: c.strike,
        option_type: c.optionType,
        qty: c.qty,
        entry_price: c.entryPrice,
        exit_price: c.exitPrice,
        gross_pnl: c.grossPnl,
        charges: c.charges,
        net_pnl: c.netPnl,
        closed_date_ist: c.closedDateIst,
        closed_at_ist: c.closedAtIst,
      });
      dailyMap.set(c.closedDateIst, existing);
    }

    const dailySortedAsc = Array.from(dailyMap.values()).sort((a, b) =>
      a.day.localeCompare(b.day)
    );
    const dailyList = [...dailySortedAsc].reverse();

    let cum = 0;
    const cumPoints = dailySortedAsc.map((d) => {
      cum = round2(cum + d.net_pnl);
      return {
        day: d.day,
        cumulative_pnl: cum,
        day_pnl: d.net_pnl,
      };
    });

    const allTimeNet = round2(closedTrades.reduce((acc, c) => acc + c.netPnl, 0));
    const closedCharges = round2(closedTrades.reduce((acc, c) => acc + c.charges, 0));
    const openAccruedCharges = round2(accruedList.reduce((acc, v) => acc + v, 0));

    const upDays = dailyList.filter((d) => d.net_pnl > 0).length;
    const downDays = dailyList.filter((d) => d.net_pnl < 0).length;
    const totalDays = dailyList.length;
    const winDaysPct = totalDays > 0 ? round1((upDays / totalDays) * 100.0) : 0.0;

    let bestDay: DailyPnlBucket | null = null;
    let worstDay: DailyPnlBucket | null = null;
    for (const d of dailyList) {
      if (!bestDay || d.net_pnl > bestDay.net_pnl) bestDay = d;
      if (!worstDay || d.net_pnl < worstDay.net_pnl) worstDay = d;
    }
    const avgDay = totalDays > 0 ? round2(allTimeNet / totalDays) : 0.0;

    const stack = {
      brokerage: 0,
      stt: 0,
      exchange_txn: 0,
      sebi: 0,
      ipft: 0,
      stamp_duty: 0,
      gst: 0,
      total: 0,
    };
    let filledCount = 0;
    for (const o of orders) {
      if (o.status === OrderStatus.FILLED) {
        filledCount += 1;
        stack.brokerage = round2(stack.brokerage + o.chargesJson.brokerage);
        stack.stt = round2(stack.stt + o.chargesJson.stt);
        stack.exchange_txn = round2(stack.exchange_txn + o.chargesJson.exchange_txn);
        stack.sebi = round2(stack.sebi + o.chargesJson.sebi);
        stack.ipft = round2(stack.ipft + o.chargesJson.ipft);
        stack.stamp_duty = round2(stack.stamp_duty + o.chargesJson.stamp_duty);
        stack.gst = round2(stack.gst + o.chargesJson.gst);
        stack.total = round2(stack.total + o.chargesJson.total);
      }
    }

    return {
      kpis: {
        all_time_net_pnl: allTimeNet,
        closed_trips: closedTrades.length,
        winning_days_pct: winDaysPct,
        up_days: upDays,
        down_days: downDays,
        total_days: totalDays,
        best_day: bestDay ? { day: bestDay.day, net_pnl: bestDay.net_pnl } : null,
        worst_day: worstDay ? { day: worstDay.day, net_pnl: worstDay.net_pnl } : null,
        avg_per_day: avgDay,
        closed_charges: closedCharges,
      },
      orders: orders.map(OrderMapper.toDto),
      daily_pnl: dailyList,
      cumulative_pnl: cumPoints,
      charges_breakdown: {
        ...stack,
        filled_count: filledCount,
        closed_deducted: closedCharges,
        open_accrued: openAccruedCharges,
      },
      current_month: formatIstMonth(new Date()),
    };
  }
}

export class ExportTradeLogCsvUseCase {
  constructor(private readonly orderRepo: IOrderRepository) {}

  async execute(req: OptionalStrategyFilterRequest): Promise<string> {
    const orders = await this.orderRepo.findRecentByUser(
      req.userId,
      1000,
      req.strategyId
    );
    const header = [
      "Time (IST)",
      "Strategy",
      "Symbol",
      "Side",
      "Qty",
      "Order Type",
      "Fill Price",
      "Charges",
      "Status",
      "Note",
    ].join(",");

    const lines = orders.map((o) =>
      [
        escapeCsvCell(o.placedAtIst),
        escapeCsvCell(o.strategyName ?? ""),
        escapeCsvCell(o.symbol),
        escapeCsvCell(o.side),
        escapeCsvCell(o.qty),
        escapeCsvCell(o.orderType),
        escapeCsvCell(o.fillPrice ?? ""),
        escapeCsvCell(o.totalCharges),
        escapeCsvCell(o.status),
        escapeCsvCell(o.rejectReason),
      ].join(",")
    );

    return [header, ...lines].join("\n");
  }
}

