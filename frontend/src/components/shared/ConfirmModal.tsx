import React from "react";

import { Button, Modal } from "@/components/ui";

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  body,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  isDestructive = false,
  isPending = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps): React.ReactElement | null {
  return (
    <Modal open={open} title={title} isBusy={isPending} onClose={onCancel}>
      <p className="text-sm text-muted leading-relaxed mb-5">{body}</p>
      <div className="flex items-center justify-end gap-2">
        <Button variant="ghost" disabled={isPending} onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          variant={isDestructive ? "sell" : "primary"}
          isLoading={isPending}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

