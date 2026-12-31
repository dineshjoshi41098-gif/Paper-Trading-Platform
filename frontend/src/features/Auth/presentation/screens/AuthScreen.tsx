import React from "react";

import { Badge } from "@/components/ui";

import { useAuthContext } from "../../application/AuthContext";
import { AuthFormCard } from "../components/AuthFormCard";
import { AuthHeroPanel } from "../components/AuthHeroPanel";
import { useAuthScreen } from "../hooks/useAuthScreen";

export default function AuthScreen(): React.ReactElement {
  const { istClock } = useAuthContext();
  const screen = useAuthScreen();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-surface/90 px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-sm bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
              TD
            </span>
            <span className="text-base font-bold text-foreground leading-tight">
              TradeDesk Paper
            </span>
            <Badge tone="indigo">Indian F&amp;O Simulator</Badge>
          </div>
          <Badge className="num-mono">{istClock}</Badge>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <AuthHeroPanel />
        <AuthFormCard
          mode={screen.mode}
          name={screen.name}
          email={screen.email}
          password={screen.password}
          isPending={screen.isPending}
          isFormComplete={screen.isFormComplete}
          validationHint={screen.validationHint}
          onModeChange={screen.setMode}
          onNameChange={screen.setName}
          onEmailChange={screen.setEmail}
          onPasswordChange={screen.setPassword}
          onSubmit={screen.handleSubmit}
          onDemoLogin={screen.handleDemoLogin}
        />
      </main>
    </div>
  );
}

