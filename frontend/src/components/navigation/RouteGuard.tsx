import React from "react";
import { Navigate } from "react-router-dom";

import { Skeleton } from "@/components/ui";
import { useAuthContext, UserRole } from "@/features/Auth";
import { ERROR_MESSAGES } from "@/shared/constants/messages";

export interface RouteGuardProps {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}

export function RouteGuard({
  allowedRoles,
  children,
}: RouteGuardProps): React.ReactElement {
  const { user, isLoading } = useAuthContext();

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-surface border border-destructive/40 rounded-md p-6 text-center">
        <p className="text-sm text-destructive font-semibold leading-normal">
          {ERROR_MESSAGES.adminRequired}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}

