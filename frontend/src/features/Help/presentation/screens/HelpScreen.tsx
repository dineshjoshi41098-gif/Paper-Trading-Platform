import React from "react";

import { Card } from "@/components/ui";

export default function HelpScreen(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-foreground leading-8">
          How TradeDesk Paper Works
        </h2>
        <p className="text-sm text-muted leading-normal">
          Plain-English guide to realistic Indian F&amp;O paper trading.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <h3 className="text-base font-bold text-foreground mb-2 leading-tight">
            1. T+0, T+1 &amp; Expiry Projected Payoff
          </h3>
          <p className="text-sm text-muted leading-relaxed mb-2">
            Suppose it is <strong className="text-foreground">1 DTE</strong> and NIFTY is at{" "}
            <strong className="text-foreground">25,000</strong>. If NIFTY suddenly jumps to{" "}
            <strong className="text-foreground">25,300</strong>:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted leading-relaxed">
            <li>
              <strong className="text-foreground">At Expiry (Solid Line):</strong> Shows exact final
              intrinsic payoff at 3:30 PM on expiry day.
            </li>
            <li>
              <strong className="text-foreground">T+0 Today (Cyan Dashed):</strong> Reprices every
              leg using live NSE Implied Volatility (IV) &amp; Greeks if spot jumps right now.
            </li>
            <li>
              <strong className="text-foreground">T+1 Tomorrow (Amber Dotted):</strong> Advances
              time by 1 day (Theta decay) so you see tomorrow&apos;s expected P&amp;L at any spot.
            </li>
          </ul>
        </Card>

        <Card>
          <h3 className="text-base font-bold text-foreground mb-2 leading-tight">
            2. Live NSE 30s Feed vs 24/7 Practice Mode
          </h3>
          <p className="text-sm text-muted leading-relaxed mb-2">
            During <strong className="text-foreground">09:15–15:30 IST</strong> on trading days, the
            server polls NSE&apos;s Option Chain &amp; Greeks every 30 seconds for ATM ± 20 strikes.
          </p>
          <p className="text-sm text-muted leading-relaxed">
            Outside market hours (evenings/weekends), keep{" "}
            <strong className="text-foreground">24/7 Practice Mode</strong> turned ON in the top
            header so simulated ticks stay active and you can test strategies anytime.
          </p>
        </Card>

        <Card>
          <h3 className="text-base font-bold text-foreground mb-2 leading-tight">
            3. Real Indian F&amp;O Charges &amp; Margin
          </h3>
          <p className="text-sm text-muted leading-relaxed mb-2">
            Every order deducts <strong className="text-foreground">₹20 brokerage</strong>,{" "}
            <strong className="text-foreground">STT</strong>,{" "}
            <strong className="text-foreground">Exchange Txn</strong>,{" "}
            <strong className="text-foreground">SEBI</strong>,{" "}
            <strong className="text-foreground">IPFT</strong>,{" "}
            <strong className="text-foreground">Stamp Duty</strong>, and{" "}
            <strong className="text-foreground">18% GST</strong>.
          </p>
          <p className="text-sm text-muted leading-relaxed">
            Selling options requires ±6.5% stress + 2% exposure margin. Adding a protective buy leg
            in a <strong className="text-foreground">Basket</strong> automatically reduces margin
            (hedge relief).
          </p>
        </Card>

        <Card>
          <h3 className="text-base font-bold text-foreground mb-2 leading-tight">
            4. Glossary
          </h3>
          <div className="space-y-2 text-sm text-muted leading-relaxed">
            <div>
              <strong className="text-foreground">Delta (Δ):</strong> Option price change for a
              1-point move in Spot.
            </div>
            <div>
              <strong className="text-foreground">Theta (Θ):</strong> Time decay per day (positive
              for option sellers).
            </div>
            <div>
              <strong className="text-foreground">Vega (V):</strong> Price change for a 1% jump in
              IV.
            </div>
            <div>
              <strong className="text-foreground">PoP (%):</strong> Estimated Probability of Profit
              at expiry based on current IV &amp; DTE.
            </div>
            <div>
              <strong className="text-foreground">OCO:</strong> One-Cancels-Other — setting both
              Stop-Loss &amp; Target cancels the other once one hits.
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

