import React from "react";

import { AppShellLayout } from "@/components/navigation/NavBar";
import { RouteGuard } from "@/components/navigation/RouteGuard";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { TradeLogScreen } from "@/features/TradeLog";

export default function TradeLogRoute(): React.ReactElement {
  return (
    <ErrorBoundary>
      <RouteGuard>
        <AppShellLayout>
          <TradeLogScreen />
        </AppShellLayout>
      </RouteGuard>
    </ErrorBoundary>
  );
}

