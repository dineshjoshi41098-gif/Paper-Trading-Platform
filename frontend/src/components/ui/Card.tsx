import React from "react";

import { cn } from "@/lib/utils";
import { cardShadowStyle } from "@/styles/shadows";

export interface CardProps {
  elevated?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Card({
  elevated = false,
  className,
  children,
}: CardProps): React.ReactElement {
  return (
    <div
      style={elevated ? cardShadowStyle : undefined}
      className={cn(
        "bg-surface border border-border rounded-md p-4",
        elevated && "bg-card/40 border-border-strong",
        className
      )}
    >
      {children}
    </div>
  );
}

