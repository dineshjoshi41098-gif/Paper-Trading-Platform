import React from "react";

import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  errorText?: string;
}

export function Input({
  label,
  errorText,
  className,
  id,
  readOnly,
  ...rest
}: InputProps): React.ReactElement {
  return (
    <div className="w-full">
      {label ? (
        <label
          htmlFor={id}
          className="block text-xs font-semibold uppercase tracking-wide text-dim mb-1.5 leading-tight"
        >
          {label}
        </label>
      ) : null}
      <input
        id={id}
        readOnly={readOnly}
        className={cn(
          "w-full bg-input text-foreground border border-border rounded-sm px-3 py-2 text-sm leading-normal outline-none transition-colors placeholder:text-dim focus:border-primary",
          readOnly && "opacity-75 cursor-default",
          errorText && "border-destructive",
          className
        )}
        {...rest}
      />
      {errorText ? (
        <p className="text-xs text-destructive mt-1 leading-tight">{errorText}</p>
      ) : null}
    </div>
  );
}

