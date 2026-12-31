import React from "react";

import { AppShellLayout } from "@/components/navigation/NavBar";
import { RouteGuard } from "@/components/navigation/RouteGuard";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { StrategiesScreen } from "@/features/Strategies";

export default function StrategiesRoute(): React.ReactElement {
  return (
    <ErrorBoundary>
      <RouteGuard>
        <AppShellLayout>
          <StrategiesScreen />
        </AppShellLayout>
      </RouteGuard>
    </ErrorBoundary>
  );
}

