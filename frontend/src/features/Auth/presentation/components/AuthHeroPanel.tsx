import React from "react";
import { ChartLineUp, Lightning, ShieldCheck } from "@phosphor-icons/react";

import { Badge } from "@/components/ui";
import { BRAND } from "@/shared/constants/brand";

export interface AuthHeroPanelProps {
  className?: string;
}

export function AuthHeroPanel({ className }: AuthHeroPanelProps): React.ReactElement {
  return (
    <div className={className}>
      <Badge tone="green">100% Free Practice · Start at 0 Trades</Badge>
      <h1 className="text-3xl font-bold text-foreground leading-9 mt-3 mb-3">
        Test Indian F&amp;O Strategies With Real Costs Before Risking Real Money
      </h1>
      <p className="text-sm text-muted leading-relaxed mb-5">
        Built for NSE index options traders. Simulate multi-leg positions, inspect T+0 &amp;
        T+1 Greeks-driven payoffs, and track every rupee of brokerage and tax.
      </p>

      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-sm bg-indigo-soft border border-primary/30">
            <Lightning size={18} color={BRAND.primary} />
          </div>
          <div className="flex-1">
            <div className="text-sm font-semibold text-foreground leading-normal">
              30-Second NSE Option Chain &amp; Greeks
            </div>
            <p className="text-xs text-muted leading-relaxed">
              ATM ± 20 strikes for NIFTY, BANKNIFTY, FINNIFTY &amp; MIDCPNIFTY with live OI bars,
              IV, and Greeks, plus 24/7 after-hours practice mode.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-sm bg-indigo-soft border border-primary/30">
            <ChartLineUp size={18} color={BRAND.primary} />
          </div>
          <div className="flex-1">
            <div className="text-sm font-semibold text-foreground leading-normal">
              Interactive Expiry, T+0 &amp; T+1 Payoff Curves
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Drag Target Spot (+300 pts), Days Forward, and IV Shift to see projected P&amp;L,
              PoP %, and Net Greeks before placing a single leg.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-sm bg-indigo-soft border border-primary/30">
            <ShieldCheck size={18} color={BRAND.primary} />
          </div>
          <div className="flex-1">
            <div className="text-sm font-semibold text-foreground leading-normal">
              Real Indian F&amp;O Margin &amp; Tax Stack
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Start fresh with ₹10,00,000 virtual capital. Every fill computes ₹20 brokerage, STT,
              Exchange Txn, SEBI, IPFT, Stamp Duty, and 18% GST.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

