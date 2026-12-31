import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";

import { OfflineBanner } from "@/components/shared/OfflineBanner";
import { ToastProvider } from "@/components/ui";
import { AuthProvider } from "@/features/Auth";
import { queryClient } from "@/lib/queryClient";
import { trackEvent } from "@/shared/utils/analytics";
import "@/styles/index.css";

import { RootRouter } from "./app/RootRouter";

function AppBootstrap(): React.ReactElement {
  useEffect(() => {
    trackEvent("page_visit", "boot");
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <OfflineBanner />
            <RootRouter />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AppBootstrap />
  </React.StrictMode>
);

