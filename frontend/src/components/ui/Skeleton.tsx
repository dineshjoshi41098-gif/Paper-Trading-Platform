import React from "react";

import { cn } from "@/lib/utils";

export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps): React.ReactElement {
  return (
    <div className={cn("animate-pulse rounded-sm bg-card/80", className)} />
  );
}

