"use client";

import { Coins, LogIn } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { usePoints } from "@/hooks/use-points";
import { cn, formatNumber, formatShortDate, pointReasonLabel } from "@/lib/utils";
import { fetchPoints } from "@/services/client";

export function MyPoints({ className }: { className?: string }) {
  const { user, loading: authLoading, demo } = useAuth();
  const { balance, version } = usePoints();
  const { data, loading } = useAsync(() => fetchPoints(demo), [user?.id, demo, version], !!user);
  const shown = balance ?? data?.balance ?? null;

  if (authLoading) return <Skeleton className={cn("h-56", className)} />;

  if (!user) {
    return (
      <Card className={cn("p-6", className)}>
        <Coins className="size-8 text-accent" />
        <p className="mt-3 font-semibold">Оноо цуглуулж эхлээрэй</p>
        <p className="mt-1 text-sm text-muted">Нэвтэрч LIVE үзэх, эвентэд оролцох бүрд оноо авч, giveaway-д ашиглана.</p>
        <ButtonLink href="/login" className="mt-5 w-full">
          <LogIn /> Нэвтрэх
        </ButtonLink>
      </Card>
    );
  }

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="bg-gradient-to-br from-primary/30 to-accent/10 p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Миний оноо</p>
        <p className="mt-1 font-display text-4xl font-bold tabular-nums">{shown === null ? (loading ? "…" : "—") : formatNumber(shown)}</p>
      </div>
      <ul className="divide-y divide-border">
        {data?.transactions.slice(0, 5).map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 px-6 py-3 text-sm">
            <div className="min-w-0">
              <p className="truncate">{pointReasonLabel(t.reason)}</p>
              <p className="text-xs text-muted">{formatShortDate(t.createdAt)}</p>
            </div>
            <span className={cn("shrink-0 font-semibold tabular-nums", t.amount >= 0 ? "text-accent" : "text-live")}>
              {t.amount >= 0 ? "+" : ""}
              {formatNumber(t.amount)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
