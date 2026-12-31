import React from "react";

import { AppShellLayout } from "@/components/navigation/NavBar";
import { RouteGuard } from "@/components/navigation/RouteGuard";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { TerminalScreen } from "@/features/Terminal";

export default function TerminalRoute(): React.ReactElement {
  return (
    <ErrorBoundary>
      <RouteGuard>
        <AppShellLayout>
          <TerminalScreen />
        </AppShellLayout>
      </RouteGuard>
    </ErrorBoundary>
  );
}

