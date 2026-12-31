import React from "react";

import { AppShellLayout } from "@/components/navigation/NavBar";
import { RouteGuard } from "@/components/navigation/RouteGuard";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { HelpScreen } from "@/features/Help";

export default function HelpRoute(): React.ReactElement {
  return (
    <ErrorBoundary>
      <RouteGuard>
        <AppShellLayout>
          <HelpScreen />
        </AppShellLayout>
      </RouteGuard>
    </ErrorBoundary>
  );
}

