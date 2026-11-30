"use client";

import { Coins, Film, Gift, Radio, RefreshCw, Users } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/shared/avatar";
import { TimeAgo } from "@/components/shared/time-ago";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { compactNumber, formatNumber } from "@/lib/utils";
import { fetchAdminDashboard, syncStreams } from "@/services/client";
import { ErrorNote, Panel } from "./common";

export function DashboardTab() {
  const { demo, hasRole } = useAuth();
  const { data, loading, error, reload } = useAsync(() => fetchAdminDashboard(demo), [demo]);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  async function onSync() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      if (!demo) await syncStreams();
      setSyncMsg("LIVE төлөв синхрончлогдлоо.");
      void reload();
    } catch {
      setSyncMsg("Синхрончлол амжилтгүй.");
    } finally {
      setSyncing(false);
    }
  }

  const cards = data
    ? [
        { label: "Нийт хэрэглэгч", value: formatNumber(data.users), icon: Users },
        { label: "Viewer", value: formatNumber(data.viewers), icon: Users },
        { label: "Видео", value: formatNumber(data.videos), icon: Film },
        { label: "Нээлттэй giveaway", value: formatNumber(data.openGiveaways), icon: Gift },
        { label: "Нийт оноо", value: compactNumber(data.totalPoints), icon: Coins },
      ]
    : [];

  return (
    <div className="space-y-6">
      <ErrorNote error={error} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {loading && !data
          ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28" />)
          : (
            <>
              <div className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
                <p className="flex items-center gap-2 text-xs text-muted"><Radio className="size-4" /> LIVE төлөв</p>
                <div className="mt-3">
                  <Badge variant={data?.live ? "live" : "muted"}>{data?.live ? "LIVE" : "OFFLINE"}</Badge>
                </div>
                {hasRole("ADMIN") && (
                  <Button size="sm" variant="ghost" className="-ml-2 mt-2 h-8" onClick={onSync} disabled={syncing}>
                    <RefreshCw className={syncing ? "animate-spin" : ""} /> Sync
                  </Button>
                )}
              </div>
              {cards.map((c) => (
                <div key={c.label} className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
                  <p className="flex items-center gap-2 text-xs text-muted"><c.icon className="size-4" /> {c.label}</p>
                  <p className="mt-3 font-display text-2xl font-bold tabular-nums">{c.value}</p>
                </div>
              ))}
            </>
          )}
      </div>
      {syncMsg && <p className="text-sm text-accent">{syncMsg}</p>}
      <Panel title="Сүүлд бүртгүүлсэн хэрэглэгчид">
        <ul className="divide-y divide-border">
          {data?.recentSignups.map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-5 py-3">
              <Avatar name={u.username} src={u.avatarUrl} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{u.username}</p>
                <p className="truncate text-xs text-muted">{u.email}</p>
              </div>
              <Badge variant="muted">{u.role}</Badge>
              <span className="hidden text-xs text-muted sm:inline"><TimeAgo iso={u.createdAt} /></span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
