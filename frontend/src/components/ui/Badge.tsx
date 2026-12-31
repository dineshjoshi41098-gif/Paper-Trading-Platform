import React from "react";

import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "indigo" | "green" | "red" | "amber" | "cyan";

export interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-card text-muted border-border",
  indigo: "bg-indigo-soft text-primary border-primary/30",
  green: "bg-profit-soft text-profit border-profit/30",
  red: "bg-destructive-soft text-destructive border-destructive/30",
  amber: "bg-amber-soft text-amber border-amber/30",
  cyan: "bg-cyan-soft text-cyan border-cyan/30",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: BadgeProps): React.ReactElement {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border leading-tight",
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

