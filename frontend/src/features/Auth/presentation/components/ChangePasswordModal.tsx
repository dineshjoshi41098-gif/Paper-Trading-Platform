import React, { useState } from "react";

import { Button, Input, Modal, useToast } from "@/components/ui";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "@/shared/constants/messages";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";

import { useChangePasswordMutation } from "../../infrastructure/authApi";

export interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({
  open,
  onClose,
}: ChangePasswordModalProps): React.ReactElement | null {
  const { showToast } = useToast();
  const mutation = useChangePasswordMutation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const isComplete =
    currentPassword.length >= 1 && newPassword.length >= PLATFORM_RATES.minPasswordLength;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!isComplete || mutation.isPending) return;
    try {
      await mutation.mutateAsync({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      onClose();
      showToast(SUCCESS_MESSAGES.passwordUpdated, "ok");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
    }
  };

  return (
    <Modal
      open={open}
      title="Change Password"
      isBusy={mutation.isPending}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <Input
          id="pw-current"
          type="password"
          required
          placeholder="Current password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <Input
          id="pw-new"
          type="password"
          required
          minLength={PLATFORM_RATES.minPasswordLength}
          placeholder="New password (min 6 chars)"
          value={newPassword}
          errorText={
            newPassword.length > 0 && newPassword.length < PLATFORM_RATES.minPasswordLength
              ? ERROR_MESSAGES.passwordTooShort
              : undefined
          }
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={!isComplete}
          isLoading={mutation.isPending}
          className="w-full"
        >
          Update Password
        </Button>
      </form>
    </Modal>
  );
}

