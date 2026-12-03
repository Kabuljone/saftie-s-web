import { Play, Users } from "lucide-react";
import { LivePlayer } from "@/components/live/live-player";
import { CountUp } from "@/components/motion/count-up";
import { LiveStatusBadge } from "@/components/live/live-status";
import { ButtonLink } from "@/components/ui/button";
import { mockStreamerStats } from "@/lib/mock-data";
import { compactNumber } from "@/lib/utils";
import type { CurrentStream, Streamer } from "@/types";

export function Hero({ streamer, current }: { streamer: Streamer; current: CurrentStream }) {
  const stats = [
    { label: "Followers", value: compactNumber(mockStreamerStats.followers) },
    { label: "Subscribers", value: compactNumber(mockStreamerStats.subscribers) },
    { label: "Стриймсэн цаг", value: compactNumber(mockStreamerStats.hoursStreamed) },
    { label: "Community", value: compactNumber(mockStreamerStats.communityMembers) },
  ];
  return (
    <section className="relative overflow-hidden">
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
      <div className="absolute -left-40 top-0 h-[28rem] w-[28rem] rounded-full bg-primary/30 blur-[120px]" />
      <div className="absolute -right-32 bottom-0 h-80 w-80 rounded-full bg-accent/15 blur-[120px]" />

      <div className="container-x relative grid grid-cols-1 items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1fr_1.15fr] lg:gap-14 lg:py-24">
        <div data-hero="text">
          <div className="flex flex-wrap items-center gap-3">
            <LiveStatusBadge initial={current} withViewers />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">MLBB · Mythic Glory</span>
          </div>
          <h1 className="mt-6 font-display text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl xl:text-7xl">
            <span className="text-gradient shine">{streamer.displayName.toUpperCase()}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
            Mobile Legends стрийм, highlight, заавар болон community — бүгд нэг дор. Хамт тоглоё, хамт өсье.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/live" size="lg" className="glow-primary">
              <Play className="fill-current" /> {current.live ? "LIVE үзэх" : "Хуваарь харах"}
            </ButtonLink>
            <ButtonLink href="/community" size="lg" variant="secondary">
              <Users /> Community-д нэгдэх
            </ButtonLink>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-2 gap-4 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="text-xs text-muted">{s.label}</dt>
                <dd className="mt-1 font-display text-2xl font-bold">
                  <CountUp value={s.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative" data-hero="media">
          <div className="absolute -inset-3 rounded-[24px] bg-gradient-to-br from-primary/40 via-transparent to-accent/30 opacity-60 blur-xl" />
          <LivePlayer current={current} className="hero-float relative shadow-2xl" />
        </div>
      </div>
    </section>
  );
}
