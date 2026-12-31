import React from "react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

export interface NavTabItemProps {
  to: string;
  label: string;
  active: boolean;
  icon: React.ReactNode;
  onClick?: () => void;
}

export function NavTabItem({
  to,
  label,
  active,
  icon,
  onClick,
}: NavTabItemProps): React.ReactElement {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors leading-tight whitespace-nowrap",
        active
          ? "border-primary text-foreground"
          : "border-transparent text-muted hover:text-foreground"
      )}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}

