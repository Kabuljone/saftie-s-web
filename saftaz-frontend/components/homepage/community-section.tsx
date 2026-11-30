import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { LeaderboardRows } from "@/components/community/leaderboard-table";
import { GiveawayCard } from "@/components/events/giveaway-card";
import { SectionHeading } from "@/components/shared/section-heading";
import type { Giveaway, LeaderboardEntry } from "@/types";

export function CommunitySection({ top, giveaway }: { top: LeaderboardEntry[]; giveaway: Giveaway | undefined }) {
  return (
    <section className="border-y border-border bg-surface/30">
      <div className="container-x py-14 sm:py-20">
        <SectionHeading eyebrow="Community" title="Шилдэг үзэгчид & Giveaway" description="LIVE үзэж, эвентэд оролцож оноо цуглуул. Оноогоо giveaway-д ашиглаарай." />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.2fr_1fr]">
          <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <p className="font-semibold">Leaderboard — Top 5</p>
              <Link href="/community" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
                Бүтэн жагсаалт <ArrowRight className="size-4" />
              </Link>
            </div>
            <LeaderboardRows items={top} />
          </div>
          {giveaway && <GiveawayCard giveaway={giveaway} />}
        </div>
      </div>
    </section>
  );
}
