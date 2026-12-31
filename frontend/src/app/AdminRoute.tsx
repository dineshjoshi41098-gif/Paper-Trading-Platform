import React from "react";

import { AppShellLayout } from "@/components/navigation/NavBar";
import { RouteGuard } from "@/components/navigation/RouteGuard";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { AdminScreen } from "@/features/Admin";

export default function AdminRoute(): React.ReactElement {
  return (
    <ErrorBoundary>
      <RouteGuard allowedRoles={["admin"]}>
        <AppShellLayout>
          <AdminScreen />
        </AppShellLayout>
      </RouteGuard>
    </ErrorBoundary>
  );
}

