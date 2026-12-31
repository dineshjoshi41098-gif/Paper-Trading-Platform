import React, { useState } from "react";

import { Button, Input, Modal, Skeleton, useToast } from "@/components/ui";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "@/shared/constants/messages";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";

import { useMessagesQuery, usePostMessageMutation } from "../../infrastructure/helpApi";

export interface DeskInboxModalProps {
  open: boolean;
  onClose: () => void;
}

export function DeskInboxModal({
  open,
  onClose,
}: DeskInboxModalProps): React.ReactElement | null {
  const { showToast } = useToast();
  const { data: messages = [], isLoading } = useMessagesQuery(open);
  const postMutation = usePostMessageMutation();
  const [body, setBody] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || postMutation.isPending) return;
    try {
      await postMutation.mutateAsync(trimmed);
      setBody("");
      onClose();
      showToast(SUCCESS_MESSAGES.messageSent, "ok");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
    }
  };

  return (
    <Modal
      open={open}
      title="Messages from the Desk"
      isBusy={postMutation.isPending}
      onClose={onClose}
    >
      <div className="max-h-72 overflow-y-auto space-y-2 mb-4">
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className="p-2.5 border border-border rounded-sm bg-input"
            >
              <div className="flex items-center justify-between text-xs text-dim mb-1">
                <strong className="text-muted">
                  {m.sender} · {m.title}
                </strong>
                <span className="num-mono">{m.created_at_ist}</span>
              </div>
              <p className="text-sm text-foreground leading-normal">{m.body}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <Input
          id="desk-msg-input"
          type="text"
          required
          maxLength={PLATFORM_RATES.maxMessageLength}
          placeholder="Write to the desk..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <Button
          type="submit"
          variant="primary"
          disabled={!body.trim()}
          isLoading={postMutation.isPending}
        >
          Send
        </Button>
      </form>
    </Modal>
  );
}

