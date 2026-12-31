import React, { createContext, useContext, useEffect, useState } from "react";

import { formatIstClock } from "@/shared/utils/formatters";
import { TIMEOUTS } from "@/shared/constants/timeouts";

import type { AuthUser } from "../domain/types";
import { useAuthSessionQuery } from "../infrastructure/authApi";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  practiceMode: boolean;
  istClock: string;
  activeStrategyId: number | null;
  setActiveStrategyId: (id: number | null) => void;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps): React.ReactElement {
  const { data, isLoading, refetch } = useAuthSessionQuery();
  const [activeStrategyId, setActiveStrategyId] = useState<number | null>(null);
  const [istClock, setIstClock] = useState<string>(() => formatIstClock());

  useEffect(() => {
    const id = window.setInterval(() => {
      setIstClock(formatIstClock());
    }, TIMEOUTS.clockTickMs);
    return () => window.clearInterval(id);
  }, []);

  const refreshSession = async (): Promise<void> => {
    await refetch();
  };

  return (
    <AuthContext.Provider
      value={{
        user: data?.user ?? null,
        isLoading,
        practiceMode: data?.practiceMode ?? true,
        istClock,
        activeStrategyId,
        setActiveStrategyId,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuthContext must be used within AuthProvider");
  }
  return ctx;
}

