import React from "react";

import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
}

export function Select({
  label,
  options,
  className,
  id,
  ...rest
}: SelectProps): React.ReactElement {
  return (
    <div>
      {label ? (
        <label
          htmlFor={id}
          className="block text-xs font-semibold uppercase tracking-wide text-dim mb-1.5 leading-tight"
        >
          {label}
        </label>
      ) : null}
      <select
        id={id}
        className={cn(
          "bg-input text-foreground border border-border rounded-sm px-3 py-2 text-sm leading-normal outline-none focus:border-primary",
          className
        )}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

