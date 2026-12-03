import { ArrowRight, Crosshair, Target } from "lucide-react";
import Link from "next/link";
import { GameStatsGrid } from "@/components/gaming/game-stats-grid";
import { HeroPortrait } from "@/components/gaming/hero-chip";
import { SectionHeading } from "@/components/shared/section-heading";
import type { GameStat } from "@/types";

export function MlbbHighlight({ stats }: { stats: GameStat[] }) {
  const mains = stats.find((g) => g.game.slug === "mlbb")?.topHeroes ?? [];
  return (
    <section className="container-x py-14 sm:py-20">
      <SectionHeading eyebrow="Gaming" title="Тоглоомын статистик" description="Season-ий rank, win rate болон хамгийн их тоглодог hero-ууд." href="/games" hrefLabel="Дэлгэрэнгүй" />
      <GameStatsGrid stats={stats} />
      <div className={mains.length > 0 ? "mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[1.3fr_1fr]" : "mt-5 grid grid-cols-1 gap-5"}>
        {mains.length > 0 && (
        <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
          <p className="flex items-center gap-2 font-semibold"><Crosshair className="size-4 text-accent" /> MLBB main hero-ууд</p>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {mains.slice(0, 8).map((h) => (
              <li key={h.name} className="flex items-center gap-3 rounded-[var(--radius-control)] bg-bg/50 p-3">
                <HeroPortrait hero={{ slug: h.name.toLowerCase(), name: h.name }} className="size-10" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{h.name}</p>
                  {h.winRate !== null && <p className="text-xs text-accent">{h.winRate}% WR</p>}
                </div>
              </li>
            ))}
          </ul>
        </div>
        )}
        <Link
          href="/games#counter"
          className="group relative overflow-hidden rounded-[var(--radius-card)] border border-primary/40 bg-gradient-to-br from-primary/30 via-surface to-surface p-6"
        >
          <Target className="absolute -right-6 -top-6 size-36 text-primary/20 transition-transform group-hover:rotate-12" />
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Шинэ tool</p>
          <p className="mt-2 font-display text-2xl font-bold">MLBB Counter Tool</p>
          <p className="mt-2 max-w-xs text-sm text-muted">Дайсны draft-ийг оруулаад хамгийн тохирох counter hero-г секундэд ол.</p>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold">
            Туршиж үзэх <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      </div>
    </section>
  );
}
