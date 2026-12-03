"use client";

import { Check, Coins, Gift, Loader2, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/shared/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth, useOnboardingGuard } from "@/hooks/use-auth";
import { usePoints } from "@/hooks/use-points";
import { demoSpend } from "@/lib/demo-points";
import { cn, formatDateTime, formatNumber, gradientFor } from "@/lib/utils";
import { errorMessage, isOnboardingRequired } from "@/services/api";
import { enterGiveaway } from "@/services/client";
import type { Giveaway } from "@/types";

const statusLabel: Record<Giveaway["status"], { text: string; variant: "accent" | "muted" | "warning" | "default" }> = {
  OPEN: { text: "Нээлттэй", variant: "accent" },
  CLOSED: { text: "Хаагдсан", variant: "warning" },
  DRAWN: { text: "Азтан тодорсон", variant: "default" },
  DRAFT: { text: "Ноорог", variant: "muted" },
};

export function GiveawayCard({ giveaway, className }: { giveaway: Giveaway; className?: string }) {
  const { user, demo } = useAuth();
  const { setBalance, reload } = usePoints();
  const [entered, setEntered] = useState(!!giveaway.hasEntered);
  const [count, setCount] = useState(giveaway.entryCount);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guard = useOnboardingGuard();
  const s = statusLabel[giveaway.status];

  async function onEnter() {
    if (!guard()) return;
    setPending(true);
    setError(null);
    try {
      if (demo) {
        if (giveaway.costPoints > 0) setBalance(demoSpend(giveaway.costPoints, `Giveaway entry: ${giveaway.title}`));
      } else {
        await enterGiveaway(giveaway.id);
        void reload();
      }
      setEntered(true);
      setCount((c) => c + 1);
    } catch (e) {
      if (isOnboardingRequired(e)) guard(true);
      else setError(errorMessage(e, "Холболтын алдаа. Дахин оролдоно уу."));
    } finally {
      setPending(false);
    }
  }

  return (
    <article className={cn("flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface", className)}>
      <div className="relative h-36 overflow-hidden" style={{ background: gradientFor(giveaway.id + "gift") }}>
        <div className="bg-grid absolute inset-0 opacity-50" />
        <Gift className="absolute -bottom-4 -right-2 size-32 rotate-12 text-white/15" />
        <div className="absolute left-4 top-4 flex gap-2">
          <Badge variant={s.variant} className="bg-black/50 backdrop-blur">{s.text}</Badge>
        </div>
        <p className="absolute bottom-4 left-4 right-24 font-display text-xl font-bold leading-tight">{giveaway.prize}</p>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-semibold">{giveaway.title}</h3>
        {giveaway.description && <p className="mt-1 text-sm text-muted">{giveaway.description}</p>}
        <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
          <div className="rounded-lg bg-white/5 p-2">
            <dt className="flex items-center gap-1 text-muted"><Coins className="size-3" /> Оноо</dt>
            <dd className="mt-0.5 font-semibold">{giveaway.costPoints > 0 ? formatNumber(giveaway.costPoints) : "Үнэгүй"}</dd>
          </div>
          <div className="rounded-lg bg-white/5 p-2">
            <dt className="flex items-center gap-1 text-muted"><Users className="size-3" /> Оролцогч</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{formatNumber(count)}</dd>
          </div>
          <div className="rounded-lg bg-white/5 p-2">
            <dt className="flex items-center gap-1 text-muted"><Trophy className="size-3" /> Азтан</dt>
            <dd className="mt-0.5 font-semibold">{giveaway.winnerCount}</dd>
          </div>
        </dl>
        {giveaway.endsAt && (
          <p className="mt-3 text-xs text-muted">
            {giveaway.status === "OPEN" ? "Дуусах:" : "Дууссан:"} {formatDateTime(giveaway.endsAt)}
          </p>
        )}

        <div className="mt-auto pt-5">
          {giveaway.status === "DRAWN" && giveaway.winners.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Азтанууд</p>
              <ul className="flex flex-wrap gap-2">
                {giveaway.winners.map((w) => (
                  <li key={w.id} className="flex items-center gap-2 rounded-full bg-warning/10 py-1 pl-1 pr-3 text-sm font-medium ring-1 ring-warning/30">
                    <Avatar name={w.username} src={w.avatarUrl} className="size-6 ring-0" /> {w.username}
                  </li>
                ))}
              </ul>
            </div>
          ) : giveaway.status === "OPEN" ? (
            !user ? (
              <Link href="/login" className="block">
                <Button className="w-full" variant="secondary">Оролцохын тулд нэвтрэх</Button>
              </Link>
            ) : entered ? (
              <Button className="w-full" variant="accent" disabled>
                <Check /> Та оролцсон байна
              </Button>
            ) : (
              <Button className="w-full" onClick={onEnter} disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : <Gift />} Оролцох
              </Button>
            )
          ) : null}
          {error && <p className="mt-2 text-xs text-live">{error}</p>}
        </div>
      </div>
    </article>
  );
}
