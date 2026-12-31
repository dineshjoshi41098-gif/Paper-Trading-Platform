import React from "react";

import { AppShellLayout } from "@/components/navigation/NavBar";
import { RouteGuard } from "@/components/navigation/RouteGuard";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { PositionsScreen } from "@/features/Positions";

export default function PositionsRoute(): React.ReactElement {
  return (
    <ErrorBoundary>
      <RouteGuard>
        <AppShellLayout>
          <PositionsScreen />
        </AppShellLayout>
      </RouteGuard>
    </ErrorBoundary>
  );
}

