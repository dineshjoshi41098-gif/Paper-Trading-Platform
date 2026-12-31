import React from "react";

import { Button } from "@/components/ui";
import { ERROR_MESSAGES } from "@/shared/constants/messages";

export interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || ERROR_MESSAGES.unexpectedError,
    };
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="max-w-lg mx-auto my-12 bg-surface border border-destructive/40 rounded-md p-6 text-center">
          <h2 className="text-lg font-bold text-destructive mb-2 leading-tight">
            {ERROR_MESSAGES.unexpectedError}
          </h2>
          <p className="text-sm text-muted mb-4 leading-normal">{this.state.message}</p>
          <Button
            variant="primary"
            onClick={() => this.setState({ hasError: false, message: "" })}
          >
            Retry
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

