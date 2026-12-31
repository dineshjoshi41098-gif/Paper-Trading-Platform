import type { BasketLeg, PresetKey, UnderlyingSymbol } from "./types";

export function buildPresetBasketLegs(
  presetKey: PresetKey,
  underlying: UnderlyingSymbol,
  spot: number,
  step: number,
  expiry: string
): BasketLeg[] {
  const atm = Math.round(spot / step) * step;

  const definitions: Record<
    PresetKey,
    Array<Pick<BasketLeg, "strike" | "option_type" | "side" | "lots">>
  > = {
    straddle: [
      { strike: atm, option_type: "CE", side: "SELL", lots: 1 },
      { strike: atm, option_type: "PE", side: "SELL", lots: 1 },
    ],
    strangle: [
      { strike: atm + 3 * step, option_type: "CE", side: "SELL", lots: 1 },
      { strike: atm - 3 * step, option_type: "PE", side: "SELL", lots: 1 },
    ],
    iron_condor: [
      { strike: atm - 2 * step, option_type: "PE", side: "SELL", lots: 1 },
      { strike: atm - 5 * step, option_type: "PE", side: "BUY", lots: 1 },
      { strike: atm + 2 * step, option_type: "CE", side: "SELL", lots: 1 },
      { strike: atm + 5 * step, option_type: "CE", side: "BUY", lots: 1 },
    ],
    bull_call: [
      { strike: atm, option_type: "CE", side: "BUY", lots: 1 },
      { strike: atm + 3 * step, option_type: "CE", side: "SELL", lots: 1 },
    ],
    bear_put: [
      { strike: atm, option_type: "PE", side: "BUY", lots: 1 },
      { strike: atm - 3 * step, option_type: "PE", side: "SELL", lots: 1 },
    ],
  };

  return definitions[presetKey].map((item) => ({
    underlying,
    expiry,
    strike: item.strike,
    option_type: item.option_type,
    side: item.side,
    lots: item.lots,
    order_type: "MARKET",
    limit_price: null,
    rest_until_filled: true,
    sl_price: null,
    target_price: null,
  }));
}

