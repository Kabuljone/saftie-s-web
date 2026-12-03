"use client";

import { CalendarCheck, Check, Flame, Loader2, LogIn } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { useCheckin } from "@/hooks/use-checkin";
import { useCountdown } from "@/hooks/use-countdown";
import { checkinReward, cn } from "@/lib/utils";

/** Daily check-in: 50 points, +10 for each consecutive day, max 100 (Ulaanbaatar calendar day). */
export function CheckinCard({ className }: { className?: string }) {
  const { user, loading: authLoading } = useAuth();
  const { status, loading, pending, error, checkIn } = useCheckin();
  const countdown = useCountdown(status?.checkedInToday ? status.nextAt : null);

  if (authLoading) return <Skeleton className={cn("h-52", className)} />;

  if (!user) {
    return (
      <Card className={cn("p-5", className)}>
        <p className="flex items-center gap-2 font-semibold"><CalendarCheck className="size-5 text-accent" /> Өдрийн check-in</p>
        <p className="mt-2 text-sm text-muted">Өдөр бүр check-in хийж 50–100 оноо аваарай. Дараалан орох тусам урамшуулал өснө.</p>
        <ButtonLink href="/login" variant="secondary" className="mt-4 w-full"><LogIn /> Нэвтэрч check-in хийх</ButtonLink>
      </Card>
    );
  }

  if (!status) {
    return loading ? (
      <Skeleton className={cn("h-52", className)} />
    ) : (
      <Card className={cn("p-5 text-sm text-muted", className)}>{error ?? "Check-in мэдээлэл алга."}</Card>
    );
  }

  const done = Math.min(status.streak, 7);
  const todayIndex = status.checkedInToday ? Math.max(1, Math.min(status.streak, 7)) : Math.min(status.streak + 1, 7);

  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-semibold"><CalendarCheck className="size-5 text-accent" /> Өдрийн check-in</p>
          <p className="mt-1 text-sm text-muted">
            {status.checkedInToday ? "Өнөөдөр авсан:" : "Өнөөдрийн урамшуулал:"}{" "}
            <span className="font-semibold text-accent">+{status.reward} оноо</span>
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning ring-1 ring-warning/30">
          <Flame className="size-3.5" /> {status.streak} өдөр
        </span>
      </div>

      <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="7 хоногийн check-in">
        {Array.from({ length: 7 }, (_, i) => {
          const day = i + 1;
          const isDone = day <= done;
          const isToday = day === todayIndex && !status.checkedInToday;
          return (
            <li
              key={day}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-lg py-2 text-[11px] font-semibold tabular-nums",
                isDone ? "bg-accent/15 text-accent" : isToday ? "bg-primary/20 text-fg ring-1 ring-primary" : "bg-white/5 text-muted",
              )}
              aria-label={`${day}-р өдөр: ${checkinReward(day)} оноо${isDone ? ", авсан" : ""}`}
            >
              {isDone ? <Check className="size-3.5" /> : <span>{day}</span>}
              <span className="opacity-80">+{checkinReward(day)}</span>
            </li>
          );
        })}
      </ol>

      {status.checkedInToday ? (
        <Button variant="secondary" className="mt-4 w-full" disabled>
          <Check /> Дараагийн check-in: <span className="tabular-nums">{countdown}</span>
        </Button>
      ) : (
        <Button className="mt-4 w-full" onClick={() => void checkIn()} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <CalendarCheck />} Check-in хийх (+{status.reward})
        </Button>
      )}
      {error && <p className="mt-2 text-xs text-live" role="alert">{error}</p>}
    </Card>
  );
}
