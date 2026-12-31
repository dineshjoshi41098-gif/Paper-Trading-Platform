import React, { useEffect } from "react";
import { X } from "@phosphor-icons/react";

import { BRAND } from "@/shared/constants/brand";
import { formShadowStyle } from "@/styles/shadows";

export interface ModalProps {
  open: boolean;
  title: string;
  isBusy?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export function Modal({
  open,
  title,
  isBusy = false,
  onClose,
  children,
}: ModalProps): React.ReactElement | null {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape" && !isBusy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isBusy, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        style={formShadowStyle}
        className="w-full max-w-md bg-surface border border-border-strong rounded-md p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-foreground leading-tight">{title}</h3>
          <button
            type="button"
            disabled={isBusy}
            aria-label={title}
            onClick={() => {
              if (!isBusy) onClose();
            }}
            className="p-1.5 rounded-sm text-muted hover:text-foreground hover:bg-card disabled:opacity-50"
          >
            <X size={16} color={BRAND.muted} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

