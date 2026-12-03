import { Gamepad2, Swords, Trophy } from "lucide-react";
import { CountUp } from "@/components/motion/count-up";
import { EmptyState } from "@/components/shared/empty-state";
import { gradientFor } from "@/lib/utils";
import type { GameStat } from "@/types";

export function GameStatsGrid({ stats }: { stats: GameStat[] }) {
  if (stats.length === 0) {
    return <EmptyState title="Тоглоомын статистик удахгүй нэмэгдэнэ" description="Rank, win rate-ийг admin самбараас оруулна." />;
  }
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {stats.map((s) => (
        <article key={s.id} className="relative overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface p-5">
          <div className="absolute -right-10 -top-10 size-40 rounded-full opacity-30 blur-2xl" style={{ background: gradientFor(s.game.slug) }} />
          <div className="relative">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-[var(--radius-control)]" style={{ background: gradientFor(s.game.slug) }}>
                <Gamepad2 className="size-5" />
              </span>
              <div>
                <p className="font-semibold leading-tight">{s.game.name}</p>
                <p className="text-xs text-muted">{s.mainRole}</p>
              </div>
            </div>
            <dl className="mt-5 grid grid-cols-3 gap-3">
              <div>
                <dt className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-muted"><Trophy className="size-3" /> Rank</dt>
                <dd className="mt-1 text-sm font-bold leading-tight">{s.rank ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-muted">Win rate</dt>
                <dd className="mt-1 text-sm font-bold text-accent">{s.winRate != null ? <CountUp value={`${s.winRate}%`} /> : "—"}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-muted"><Swords className="size-3" /> Match</dt>
                <dd className="mt-1 text-sm font-bold">{s.matches != null ? <CountUp value={s.matches.toLocaleString("en-US")} /> : "—"}</dd>
              </div>
            </dl>
            {s.winRate != null && (
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div data-bar className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${Math.min(100, s.winRate)}%` }} />
              </div>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
