import React from "react";

import { cn } from "@/lib/utils";

export type ButtonVariant = "default" | "primary" | "buy" | "sell" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default: "bg-card border border-border text-foreground hover:bg-card-hover hover:border-border-strong",
  primary: "bg-primary border border-primary/50 text-primary-foreground hover:bg-primary-hover",
  buy: "bg-profit border border-profit/50 text-profit-foreground font-bold hover:bg-profit-hover",
  sell: "bg-destructive border border-destructive/50 text-destructive-foreground font-bold hover:bg-destructive-hover",
  ghost: "bg-transparent border border-border text-muted hover:text-foreground hover:bg-card/50",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-2.5 py-1 text-xs rounded-sm",
  md: "px-3 py-1.5 text-sm rounded-sm",
  lg: "px-4 py-2.5 text-sm rounded-sm",
};

export function Button({
  variant = "default",
  size = "md",
  isLoading = false,
  disabled,
  className,
  type = "button",
  children,
  ...rest
}: ButtonProps): React.ReactElement {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

