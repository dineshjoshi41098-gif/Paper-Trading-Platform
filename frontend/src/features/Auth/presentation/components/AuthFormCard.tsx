import React from "react";
import { Stack } from "@phosphor-icons/react";

import { Button, Card, Input } from "@/components/ui";
import { BRAND } from "@/shared/constants/brand";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";

import type { AuthMode } from "../../domain/types";

export interface AuthFormCardProps {
  mode: AuthMode;
  name: string;
  email: string;
  password: string;
  isPending: boolean;
  isFormComplete: boolean;
  validationHint: string;
  onModeChange: (nextMode: AuthMode) => void;
  onNameChange: (val: string) => void;
  onEmailChange: (val: string) => void;
  onPasswordChange: (val: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onDemoLogin: () => void;
}

export function AuthFormCard({
  mode,
  name,
  email,
  password,
  isPending,
  isFormComplete,
  validationHint,
  onModeChange,
  onNameChange,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onDemoLogin,
}: AuthFormCardProps): React.ReactElement {
  return (
    <Card elevated className="p-6">
      <div className="grid grid-cols-2 gap-2 mb-4">
        <Button
          variant={mode === "signup" ? "primary" : "default"}
          onClick={() => onModeChange("signup")}
        >
          Create Free Account
        </Button>
        <Button
          variant={mode === "login" ? "primary" : "default"}
          onClick={() => onModeChange("login")}
        >
          Sign In
        </Button>
      </div>

      <h2 className="text-xl font-bold text-foreground leading-7 mb-1">
        {mode === "signup" ? "Create Your Free Practice Book" : "Welcome Back"}
      </h2>
      <p className="text-xs text-muted leading-normal mb-4">
        {mode === "signup"
          ? "Starts completely fresh with 0 trades and ₹10,00,000 virtual capital."
          : "Sign in to open your strategies, positions, and trade log."}
      </p>

      <form onSubmit={onSubmit} className="space-y-3">
        {mode === "signup" ? (
          <Input
            id="auth-name"
            label="Your Name"
            type="text"
            required
            minLength={PLATFORM_RATES.minNameLength}
            maxLength={PLATFORM_RATES.maxNameLength}
            placeholder="e.g. Rahul Sharma"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
          />
        ) : null}

        <Input
          id="auth-email"
          label="Email Address"
          type="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
        />

        <Input
          id="auth-password"
          label="Password"
          type="password"
          required
          minLength={mode === "signup" ? PLATFORM_RATES.minPasswordLength : 1}
          placeholder="Min 6 characters"
          value={password}
          errorText={validationHint || undefined}
          onChange={(e) => onPasswordChange(e.target.value)}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={!isFormComplete}
          isLoading={isPending}
          className="w-full mt-2"
        >
          {mode === "signup"
            ? "Create Free Account (₹10L · 0 Trades)"
            : "Sign In"}
        </Button>
      </form>

      <div className="text-center text-xs text-dim my-4">
        Want to preview charts with sample history first?
      </div>

      <Button
        variant="ghost"
        size="lg"
        isLoading={isPending}
        onClick={onDemoLogin}
        className="w-full"
      >
        <Stack size={16} color={BRAND.muted} />
        <span>Preview Sample Account (Pre-seeded Demo)</span>
      </Button>
    </Card>
  );
}

