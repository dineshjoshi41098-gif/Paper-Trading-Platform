import React from "react";
import { ArrowsClockwise } from "@phosphor-icons/react";

import { Button, Card, Skeleton } from "@/components/ui";
import { BRAND } from "@/shared/constants/brand";

import { useAdminScreen } from "../hooks/useAdminScreen";

export default function AdminScreen(): React.ReactElement {
  const screen = useAdminScreen();

  if (screen.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (screen.isError || !screen.data) {
    return (
      <Card className="border-destructive/40 text-center py-6 space-y-3">
        <p className="text-sm text-destructive">{screen.errorMessage}</p>
        <Button onClick={() => void screen.refetch()}>Retry</Button>
      </Card>
    );
  }

  const { summary, funnel, top_events: topEvents, registered_traders: traders, recent_events: recent } =
    screen.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-foreground leading-8">
            Admin Tester Analytics
          </h2>
          <p className="text-sm text-muted leading-normal">
            Live tracking of visitors, signups, funnel drop-off, and feature clicks across your
            testers.
          </p>
        </div>
        <Button isLoading={screen.isFetching} onClick={() => void screen.refetch()}>
          <ArrowsClockwise size={14} color={BRAND.foreground} />
          <span>Refresh</span>
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <div className="text-xs text-dim uppercase">Total Visitors</div>
          <div className="text-xl font-bold num-mono text-foreground mt-1">
            {summary.total_visitors}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-dim uppercase">Active (Last 24h)</div>
          <div className="text-xl font-bold num-mono text-cyan mt-1">{summary.active_24h}</div>
        </Card>
        <Card>
          <div className="text-xs text-dim uppercase">Registered Traders</div>
          <div className="text-xl font-bold num-mono text-profit mt-1">
            {summary.total_signups}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-dim uppercase">Total Clicks / Events</div>
          <div className="text-xl font-bold num-mono text-foreground mt-1">
            {summary.total_events}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <h3 className="text-base font-bold text-foreground">Tester Conversion Funnel</h3>
          {funnel.map((f) => {
            const pct = summary.total_visitors
              ? Math.round((f.count / summary.total_visitors) * 100)
              : 0;
            return (
              <div key={f.stage} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground">{f.stage}</span>
                  <span className="num-mono text-muted">
                    {f.count} ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-input overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </Card>

        <Card className="space-y-3">
          <h3 className="text-base font-bold text-foreground">Where Testers Clicked Most</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-xs text-dim uppercase">
                  <th className="py-2 pr-3">Feature / Event</th>
                  <th className="py-2 pr-3">Total Clicks</th>
                  <th className="py-2">Unique Users</th>
                </tr>
              </thead>
              <tbody>
                {topEvents.map((ev) => (
                  <tr key={ev.event_name} className="border-b border-border/50">
                    <td className="py-2 pr-3 num-mono text-foreground">{ev.event_name}</td>
                    <td className="py-2 pr-3 num-mono text-muted">{ev.clicks}</td>
                    <td className="py-2 num-mono text-muted">{ev.unique_users}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <h3 className="text-base font-bold text-foreground">
            Registered Testers ({traders.length})
          </h3>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-xs text-dim uppercase">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Books</th>
                  <th className="py-2">Orders</th>
                </tr>
              </thead>
              <tbody>
                {traders.map((u) => (
                  <tr key={u.id} className="border-b border-border/50">
                    <td className="py-2 pr-3 text-foreground">{u.name}</td>
                    <td className="py-2 pr-3 num-mono text-xs text-muted">{u.email}</td>
                    <td className="py-2 pr-3 num-mono text-foreground">{u.strategies_count}</td>
                    <td className="py-2 num-mono text-foreground">{u.orders_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="space-y-3">
          <h3 className="text-base font-bold text-foreground">
            Live Click Stream (Latest 40)
          </h3>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-xs text-dim uppercase">
                  <th className="py-2 pr-3">Event</th>
                  <th className="py-2 pr-3">Page</th>
                  <th className="py-2 pr-3">User</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((e) => (
                  <tr key={e.id} className="border-b border-border/50">
                    <td className="py-2 pr-3 num-mono text-foreground">{e.event_name}</td>
                    <td className="py-2 pr-3 text-muted">{e.page}</td>
                    <td className="py-2 pr-3 text-muted">
                      {e.user_name ?? e.visitor_id.slice(0, 8)}
                    </td>
                    <td className="py-2 num-mono text-xs text-dim">
                      {e.created_at.slice(11, 19)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

