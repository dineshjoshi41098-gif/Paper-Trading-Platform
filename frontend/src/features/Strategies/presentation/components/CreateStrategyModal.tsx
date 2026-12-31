import React, { useState } from "react";

import { Button, Input, Modal, Select } from "@/components/ui";
import { ERROR_MESSAGES } from "@/shared/constants/messages";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";

import type { ProductMode } from "../../domain/types";

export interface CreateStrategyModalProps {
  open: boolean;
  isPending: boolean;
  onClose: () => void;
  onCreate: (name: string, mode: ProductMode) => Promise<void>;
}

const MODE_OPTIONS = [
  { value: "POSITIONAL", label: "POSITIONAL (Carries to Expiry)" },
  { value: "INTRADAY", label: "INTRADAY" },
];

export function CreateStrategyModal({
  open,
  isPending,
  onClose,
  onCreate,
}: CreateStrategyModalProps): React.ReactElement | null {
  const [name, setName] = useState("");
  const [mode, setMode] = useState<ProductMode>("POSITIONAL");

  const trimmed = name.trim();
  const isValid =
    trimmed.length >= PLATFORM_RATES.minStrategyNameLength &&
    trimmed.length <= PLATFORM_RATES.maxStrategyNameLength;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!isValid || isPending) return;
    await onCreate(trimmed, mode);
    setName("");
    setMode("POSITIONAL");
  };

  return (
    <Modal
      open={open}
      title="Create New Strategy Book"
      isBusy={isPending}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          id="new-strat-name"
          label="Strategy Name"
          type="text"
          required
          minLength={PLATFORM_RATES.minStrategyNameLength}
          maxLength={PLATFORM_RATES.maxStrategyNameLength}
          placeholder="e.g. Expiry Iron Condor"
          value={name}
          errorText={
            name.length > 0 && !isValid ? ERROR_MESSAGES.invalidStrategyName : undefined
          }
          onChange={(e) => setName(e.target.value)}
        />

        <Select
          id="new-strat-mode"
          label="Mode"
          className="w-full"
          value={mode}
          options={MODE_OPTIONS}
          onChange={(e) => setMode(e.target.value as ProductMode)}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={!isValid}
          isLoading={isPending}
          className="w-full"
        >
          Create Strategy (₹10,00,000)
        </Button>
      </form>
    </Modal>
  );
}

