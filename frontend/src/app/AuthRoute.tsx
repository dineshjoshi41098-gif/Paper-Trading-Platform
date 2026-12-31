import React from "react";
import { Navigate } from "react-router-dom";

import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { AuthScreen, useAuthContext } from "@/features/Auth";

export default function AuthRoute(): React.ReactElement {
  const { user, isLoading } = useAuthContext();

  if (!isLoading && user) {
    return <Navigate to="/terminal" replace />;
  }

  return (
    <ErrorBoundary>
      <AuthScreen />
    </ErrorBoundary>
  );
}

