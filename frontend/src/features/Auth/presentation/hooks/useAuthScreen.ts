import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useToast } from "@/components/ui";
import { TokenManager } from "@/shared/api/TokenManager";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "@/shared/constants/messages";
import { PLATFORM_RATES } from "@/shared/constants/platformRates";

import type { AuthMode } from "../../domain/types";
import {
  useDemoLoginMutation,
  useLoginMutation,
  useSignupMutation,
} from "../../infrastructure/authApi";

export function useAuthScreen() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const signupMutation = useSignupMutation();
  const loginMutation = useLoginMutation();
  const demoMutation = useDemoLoginMutation();

  const [mode, setMode] = useState<AuthMode>("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const isPending =
    signupMutation.isPending || loginMutation.isPending || demoMutation.isPending;

  const isEmailValid = email.trim().includes("@") && email.trim().split("@")[1]?.includes(".");
  const isPasswordValid =
    mode === "signup"
      ? password.length >= PLATFORM_RATES.minPasswordLength
      : password.length >= 1;
  const isNameValid = mode === "login" || name.trim().length >= PLATFORM_RATES.minNameLength;

  const isFormComplete = isEmailValid && isPasswordValid && isNameValid;

  const validationHint = !email.trim()
    ? ""
    : !isEmailValid
      ? ERROR_MESSAGES.invalidEmail
      : mode === "signup" && password.length > 0 && password.length < PLATFORM_RATES.minPasswordLength
        ? ERROR_MESSAGES.passwordTooShort
        : "";

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
      e.preventDefault();
      if (!isFormComplete || isPending) return;
      try {
        if (mode === "signup") {
          await signupMutation.mutateAsync({
            name: name.trim(),
            email: email.trim(),
            password,
            visitor_id: TokenManager.getVisitorId(),
          });
          showToast(SUCCESS_MESSAGES.signupReady, "ok");
        } else {
          await loginMutation.mutateAsync({
            email: email.trim(),
            password,
            visitor_id: TokenManager.getVisitorId(),
          });
          showToast(SUCCESS_MESSAGES.loginSuccess, "ok");
        }
        navigate("/terminal", { replace: true });
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
      }
    },
    [
      isFormComplete,
      isPending,
      mode,
      name,
      email,
      password,
      signupMutation,
      loginMutation,
      showToast,
      navigate,
    ]
  );

  const handleDemoLogin = useCallback(async (): Promise<void> => {
    if (isPending) return;
    try {
      await demoMutation.mutateAsync();
      showToast(SUCCESS_MESSAGES.demoLoginSuccess, "ok");
      navigate("/terminal", { replace: true });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
    }
  }, [isPending, demoMutation, showToast, navigate]);

  return {
    mode,
    setMode,
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    isPending,
    isFormComplete,
    validationHint,
    handleSubmit,
    handleDemoLogin,
  };
}

