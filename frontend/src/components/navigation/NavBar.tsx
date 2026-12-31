import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Briefcase,
  ChartBar,
  ChartLineUp,
  FileText,
  Question,
  Stack,
} from "@phosphor-icons/react";

import { Badge, Button, useToast } from "@/components/ui";
import {
  ChangePasswordModal,
  useAuthContext,
  useLogoutMutation,
} from "@/features/Auth";
import { DeskInboxModal, TourModal } from "@/features/Help";
import { useTogglePracticeModeMutation } from "@/features/Terminal";
import { BRAND } from "@/shared/constants/brand";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "@/shared/constants/messages";
import { trackEvent } from "@/shared/utils/analytics";

import { NavTabItem } from "./NavTabItem";

export interface AppShellLayoutProps {
  children: React.ReactNode;
}

export function AppShellLayout({ children }: AppShellLayoutProps): React.ReactElement {
  const location = useLocation();
  const { showToast } = useToast();
  const { user, practiceMode, istClock } = useAuthContext();
  const logoutMutation = useLogoutMutation();
  const practiceMutation = useTogglePracticeModeMutation();

  const [inboxOpen, setInboxOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const isAdmin = user?.role === "admin";
  const path = location.pathname;

  const handleTogglePractice = async (): Promise<void> => {
    if (practiceMutation.isPending) return;
    try {
      const next = !practiceMode;
      await practiceMutation.mutateAsync(next);
      trackEvent("practice_mode_toggled", path, { enabled: next });
      showToast(
        next ? SUCCESS_MESSAGES.practiceModeOn : SUCCESS_MESSAGES.practiceModeOff,
        "ok"
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : ERROR_MESSAGES.unexpectedError, "err");
    }
  };

  const handleLogout = async (): Promise<void> => {
    if (logoutMutation.isPending) return;
    await logoutMutation.mutateAsync();
    showToast(SUCCESS_MESSAGES.logoutSuccess, "ok");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 pt-3 pb-1 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="w-7 h-7 rounded-sm bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
              TD
            </span>
            <span className="text-base font-bold text-foreground leading-tight">
              TradeDesk Paper
            </span>
            <Badge tone="indigo">Classic Terminal</Badge>
            <Badge className="num-mono">{istClock}</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleTogglePractice()}
              className="cursor-pointer"
            >
              <Badge tone={practiceMode ? "green" : "amber"}>
                {practiceMode ? "● 24/7 Practice ON" : "● Live IST Hours Only"}
              </Badge>
            </button>
            <Button variant="ghost" size="sm" onClick={() => setInboxOpen(true)}>
              Desk Inbox
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setTourOpen(true)}>
              Tour
            </Button>
            {user ? <Badge>{user.name}</Badge> : null}
            <Button variant="ghost" size="sm" onClick={() => setPasswordOpen(true)}>
              Password
            </Button>
            <Button
              variant="ghost"
              size="sm"
              isLoading={logoutMutation.isPending}
              onClick={() => void handleLogout()}
            >
              Sign out
            </Button>
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-6 flex items-center gap-1 overflow-x-auto">
          <NavTabItem
            to="/terminal"
            label="Terminal"
            active={path === "/terminal"}
            icon={
              <ChartLineUp
                size={15}
                color={path === "/terminal" ? BRAND.foreground : BRAND.muted}
              />
            }
            onClick={() => trackEvent("view_terminal", "terminal")}
          />
          <NavTabItem
            to="/strategies"
            label="Strategies"
            active={path === "/strategies"}
            icon={
              <Stack
                size={15}
                color={path === "/strategies" ? BRAND.foreground : BRAND.muted}
              />
            }
            onClick={() => trackEvent("view_strategies", "strategies")}
          />
          <NavTabItem
            to="/positions"
            label="Positions"
            active={path === "/positions"}
            icon={
              <Briefcase
                size={15}
                color={path === "/positions" ? BRAND.foreground : BRAND.muted}
              />
            }
            onClick={() => trackEvent("view_positions", "positions")}
          />
          <NavTabItem
            to="/trade-log"
            label="Trade Log"
            active={path === "/trade-log"}
            icon={
              <FileText
                size={15}
                color={path === "/trade-log" ? BRAND.foreground : BRAND.muted}
              />
            }
            onClick={() => trackEvent("view_trade-log", "trade-log")}
          />
          <NavTabItem
            to="/help"
            label="Help"
            active={path === "/help"}
            icon={
              <Question
                size={15}
                color={path === "/help" ? BRAND.foreground : BRAND.muted}
              />
            }
            onClick={() => trackEvent("view_help", "help")}
          />
          {isAdmin ? (
            <NavTabItem
              to="/admin"
              label="Admin Analytics"
              active={path === "/admin"}
              icon={
                <ChartBar
                  size={15}
                  color={path === "/admin" ? BRAND.foreground : BRAND.muted}
                />
              }
              onClick={() => trackEvent("view_admin", "admin")}
            />
          ) : null}
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-5">{children}</main>

      <DeskInboxModal open={inboxOpen} onClose={() => setInboxOpen(false)} />
      <TourModal open={tourOpen} onClose={() => setTourOpen(false)} />
      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}

