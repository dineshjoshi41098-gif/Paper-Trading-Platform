import React from "react";

import { Button, Modal } from "@/components/ui";

export interface TourModalProps {
  open: boolean;
  onClose: () => void;
}

export function TourModal({ open, onClose }: TourModalProps): React.ReactElement | null {
  return (
    <Modal open={open} title="Quick Tour" onClose={onClose}>
      <ol className="list-decimal pl-5 space-y-2.5 text-sm text-muted leading-relaxed mb-5">
        <li>
          <strong className="text-foreground">Pick a Preset or Strike:</strong> On the right side
          of the Terminal, click a 1-click Strategy Preset (like Iron Condor) or switch to{" "}
          <strong className="text-foreground">Chain (ATM±20)</strong> and click{" "}
          <strong className="text-foreground">B / S</strong>.
        </li>
        <li>
          <strong className="text-foreground">Simulate Spot &amp; T+1:</strong> On the left Payoff
          Chart, drag <strong className="text-foreground">Target Spot</strong> (e.g. +300 pts)
          and <strong className="text-foreground">Target Day (T+1)</strong> to preview exact
          P&amp;L and Greeks before placing a trade.
        </li>
        <li>
          <strong className="text-foreground">Execute &amp; Track:</strong> Click{" "}
          <strong className="text-foreground">Execute Basket</strong>. All fills include real
          Indian F&amp;O charges and appear in{" "}
          <strong className="text-foreground">Positions</strong> and{" "}
          <strong className="text-foreground">Trade Log</strong>.
        </li>
      </ol>
      <Button variant="primary" size="lg" className="w-full" onClick={onClose}>
        Got it
      </Button>
    </Modal>
  );
}

