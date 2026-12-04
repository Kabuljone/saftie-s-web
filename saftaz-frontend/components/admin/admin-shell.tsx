"use client";

import { ClipboardList, Film, Gift, LayoutDashboard, CalendarDays, Radio, ScrollText, Users } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { AuditTab } from "./audit-tab";
import { ChannelsTab } from "./channels-tab";
import { DashboardTab } from "./dashboard-tab";
import { EventsTab } from "./events-tab";
import { GiveawaysTab } from "./giveaways-tab";
import { MainLogTab } from "./main-log-tab";
import { UsersTab } from "./users-tab";
import { VideosTab } from "./videos-tab";

const tabs = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { id: "videos", label: "Видео", icon: Film, adminOnly: false },
  { id: "channels", label: "Сувгууд & статистик", icon: Radio, adminOnly: false },
  { id: "giveaways", label: "Giveaway", icon: Gift, adminOnly: false },
  { id: "events", label: "Эвент", icon: CalendarDays, adminOnly: false },
  { id: "users", label: "Хэрэглэгчид", icon: Users, adminOnly: true },
  { id: "audit", label: "Audit log", icon: ClipboardList, adminOnly: true },
  { id: "mainlog", label: "Main log", icon: ScrollText, adminOnly: true },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function AdminShell() {
  const { user, demo } = useAuth();
  const [tab, setTab] = useState<TabId>("dashboard");
  const isAdmin = user?.role === "ADMIN";
  const visible = tabs.filter((t) => !t.adminOnly || isAdmin);

  return (
    <div className="container-x py-8 sm:py-12">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Admin Panel</p>
          <h1 className="mt-1 font-display text-3xl font-bold">Удирдлагын самбар</h1>
        </div>
        <p className="text-sm text-muted">
          {user?.username} · {user?.role}
        </p>
      </div>
      {demo && (
        <p className="mb-6 rounded-[var(--radius-control)] border border-dashed border-warning/40 bg-warning/5 px-4 py-3 text-sm text-warning">
          Demo горим — өөрчлөлтүүд зөвхөн таны браузерт түр хадгалагдана, backend руу илгээгдэхгүй.
        </p>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[14rem_1fr]">
        <nav className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1 lg:mx-0 lg:flex-col lg:px-0" aria-label="Admin цэс">
          {visible.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-[var(--radius-control)] px-4 py-2.5 text-sm font-medium transition-colors",
                tab === t.id ? "bg-primary text-white" : "text-muted hover:bg-white/5 hover:text-fg",
              )}
            >
              <t.icon className="size-4" /> {t.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {tab === "dashboard" && <DashboardTab />}
          {tab === "videos" && <VideosTab />}
          {tab === "channels" && <ChannelsTab />}
          {tab === "giveaways" && <GiveawaysTab />}
          {tab === "events" && <EventsTab />}
          {tab === "users" && isAdmin && <UsersTab />}
          {tab === "audit" && isAdmin && <AuditTab />}
          {tab === "mainlog" && isAdmin && <MainLogTab />}
        </div>
      </div>
    </div>
  );
}
