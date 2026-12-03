"use client";

import { Bell, CheckCheck, Gift, LayoutDashboard, LogOut } from "lucide-react";
import { CheckinCard } from "@/components/community/checkin-card";
import { MyPoints } from "@/components/community/my-points";
import { AccountSettings } from "@/components/profile/account-settings";
import { Avatar } from "@/components/shared/avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { TimeAgo } from "@/components/shared/time-ago";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { useRealtime } from "@/hooks/use-realtime";
import { cn, formatDate } from "@/lib/utils";
import { fetchGiveaways, fetchNotifications, markNotificationRead } from "@/services/client";

const roleLabel = { VIEWER: "Viewer", STREAMER: "Streamer", ADMIN: "Admin" } as const;

export function ProfileView() {
  const { user, demo, logout, hasRole } = useAuth();
  const rt = useRealtime();
  const notifications = useAsync(() => fetchNotifications(demo), [user?.id, demo], !!user);
  const giveaways = useAsync(() => fetchGiveaways(demo), [user?.id, demo], !!user);
  if (!user) return null;

  const entered = (giveaways.data ?? []).filter((g) => g.hasEntered || (demo && g.id === "ga-1"));

  async function markRead(id: string) {
    notifications.setData((list) => list?.map((n) => (n.id === id ? { ...n, isRead: true } : n)) ?? null);
    rt?.setUnread((c) => c - 1);
    if (!demo) await markNotificationRead(id).catch(() => undefined);
  }

  return (
    <div className="container-x py-10 sm:py-14">
      {demo && (
        <p className="mb-6 rounded-[var(--radius-control)] border border-dashed border-warning/40 bg-warning/5 px-4 py-3 text-sm text-warning">
          Demo горим — энэ нь жишээ өгөгдөл. Backend холбогдсон үед бодит профайл харагдана.
        </p>
      )}
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/25 via-transparent to-accent/10" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={user.username} src={user.avatarUrl} className="size-20 text-xl ring-4" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold sm:text-3xl">{user.username}</h1>
              <Badge variant={user.role === "VIEWER" ? "muted" : "accent"}>{roleLabel[user.role]}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted">{user.email}</p>
            <p className="mt-1 text-xs text-muted">Бүртгүүлсэн: {formatDate(user.createdAt)}</p>
          </div>
          <div className="flex gap-2">
            {hasRole("ADMIN", "STREAMER") && (
              <ButtonLink href="/admin" variant="secondary">
                <LayoutDashboard /> Admin
              </ButtonLink>
            )}
            <Button variant="outline" onClick={() => void logout()}>
              <LogOut /> Гарах
            </Button>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[22rem_1fr]">
        <div className="space-y-6">
          <CheckinCard />
          <MyPoints />
          <AccountSettings />
        </div>
        <div className="space-y-6">
          <Card id="notifications" className="scroll-mt-24">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <p className="flex items-center gap-2 font-semibold"><Bell className="size-4 text-accent" /> Мэдэгдэл</p>
            </div>
            {notifications.data && notifications.data.length > 0 ? (
              <ul className="divide-y divide-border">
                {notifications.data.map((n) => (
                  <li key={n.id} className={cn("flex items-start gap-3 px-5 py-4", !n.isRead && "bg-primary/5")}>
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.isRead ? "bg-transparent" : "bg-accent")} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{n.title}</p>
                      {n.body && <p className="text-sm text-muted">{n.body}</p>}
                      <p className="mt-1 text-xs text-muted"><TimeAgo iso={n.createdAt} /></p>
                    </div>
                    {!n.isRead && (
                      <button onClick={() => void markRead(n.id)} className="-my-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-white/5 hover:text-fg" aria-label="Уншсан болгох">
                        <CheckCheck className="size-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-8 text-center text-sm text-muted">{notifications.loading ? "Ачаалж байна…" : "Мэдэгдэл алга."}</p>
            )}
          </Card>

          <Card>
            <div className="border-b border-border px-5 py-4">
              <p className="flex items-center gap-2 font-semibold"><Gift className="size-4 text-accent" /> Миний оролцсон giveaway</p>
            </div>
            {entered.length > 0 ? (
              <ul className="divide-y divide-border">
                {entered.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{g.title}</p>
                      <p className="text-xs text-muted">{g.prize}</p>
                    </div>
                    <Badge variant={g.status === "OPEN" ? "accent" : "muted"}>{g.status === "OPEN" ? "Хүлээгдэж байна" : "Дууссан"}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-5">
                <EmptyState title="Giveaway-д оролцоогүй байна" className="py-8">
                  <ButtonLink href="/events" size="sm">Giveaway үзэх</ButtonLink>
                </EmptyState>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
