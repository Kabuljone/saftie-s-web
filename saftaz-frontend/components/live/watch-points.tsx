"use client";

import { Coins, LogIn, UserCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { usePoints } from "@/hooks/use-points";
import { useKeepAlive } from "@/hooks/use-keep-alive";
import { useCurrentStream } from "@/hooks/use-realtime";
import { WATCH_DAILY_CAP } from "@/lib/demo-points";
import { cn } from "@/lib/utils";
import { ApiError, isOnboardingRequired } from "@/services/api";
import { sendHeartbeat } from "@/services/client";
import type { CurrentStream } from "@/types";

const INTERVAL_MS = 60_000;

/**
 * Earn points while watching: sends POST /community/watch/heartbeat every 60 s,
 * only when logged in, the stream is LIVE and this tab is visible.
 */
export function WatchPoints({ initial, className }: { initial: CurrentStream; className?: string }) {
  const { user, demo, loading, needsOnboarding } = useAuth();
  const { setBalance } = usePoints();
  const current = useCurrentStream(initial);
  const streamId = current.live ? current.stream?.id ?? null : null;
  const [visible, setVisible] = useState(true);
  const [earned, setEarned] = useState(0);
  const [today, setToday] = useState<{ total: number; cap: number } | null>(null);
  const [stopped, setStopped] = useState<string | null>(null);
  const lastStream = useRef<string | null>(null);

  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === "visible");
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // A new stream (or going live again) clears a previous "stopped" state.
  useEffect(() => {
    if (streamId && streamId !== lastStream.current) {
      lastStream.current = streamId;
      setStopped(null);
    }
  }, [streamId]);

  const active = !!user && !needsOnboarding && !loading && !!streamId && visible && !stopped;
  // An open, visible LIVE page that is earning watch points counts as activity (no idle logout).
  useKeepAlive(active);

  useEffect(() => {
    if (!active || !streamId) return;
    let cancelled = false;
    const beat = async () => {
      try {
        const r = await sendHeartbeat(streamId, demo);
        if (cancelled) return;
        setBalance(r.balance);
        setToday({ total: r.todayTotal, cap: r.dailyCap });
        if (r.awarded > 0) setEarned((n) => n + r.awarded);
        if (r.todayTotal >= r.dailyCap) setStopped("cap");
      } catch (e) {
        if (cancelled) return;
        if (isOnboardingRequired(e)) {
          setStopped("onboarding");
          return;
        }
        if (e instanceof ApiError && [401, 403, 404, 409].includes(e.status)) setStopped(e.status === 409 || e.status === 404 ? "offline" : "auth");
      }
    };
    void beat();
    const id = window.setInterval(() => void beat(), INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [active, streamId, demo, setBalance]);

  if (!current.live) return null;

  if (!user) {
    return (
      <Link
        href="/login"
        className={cn("inline-flex min-h-11 items-center gap-2 rounded-full bg-accent/10 px-4 text-sm font-medium text-accent ring-1 ring-accent/30 hover:bg-accent/15", className)}
      >
        <LogIn className="size-4" /> Нэвтэрч үзвэл минут тутамд +1 оноо
      </Link>
    );
  }

  if (needsOnboarding || stopped === "onboarding") {
    return (
      <Link
        href="/welcome?next=%2Flive"
        className={cn("inline-flex min-h-11 items-center gap-2 rounded-full bg-accent/10 px-4 text-sm font-medium text-accent ring-1 ring-accent/30 hover:bg-accent/15", className)}
      >
        <UserCheck className="size-4" /> Бүртгэлээ дуусгаад үзвэл минут тутамд +1 оноо
      </Link>
    );
  }

  const cap = today?.cap ?? WATCH_DAILY_CAP;
  const total = today?.total ?? 0;
  const pct = Math.min(100, Math.round((total / cap) * 100));
  const label =
    stopped === "cap"
      ? "Өнөөдрийн дээд хэмжээнд хүрлээ"
      : stopped === "offline"
        ? "Стрийм дууссан — оноо цуглуулалт зогслоо"
        : stopped === "auth"
          ? "Оноо авахын тулд дахин нэвтэрнэ үү"
          : !visible
            ? "Таб нуугдсан үед түр зогсоно"
            : earned > 0
              ? `+${earned} оноо · өнөөдөр ${total}/${cap}`
              : `Оноо цуглуулж байна · өнөөдөр ${total}/${cap}`;

  return (
    <div className={cn("inline-flex min-w-0 flex-col gap-1.5 rounded-[var(--radius-control)] bg-accent/10 px-4 py-2.5 ring-1 ring-accent/30", className)} role="status" aria-live="polite">
      <span className="flex items-center gap-2 text-sm font-medium text-accent">
        <Coins className="size-4 shrink-0" /> <span className="truncate">{label}</span>
      </span>
      <span className="h-1.5 w-full overflow-hidden rounded-full bg-white/10" aria-hidden="true">
        <span className="block h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width]" style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}
