import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { HistoryList } from "@/components/live/history-list";
import { LivePlayer } from "@/components/live/live-player";
import { ScheduleList } from "@/components/live/schedule-list";
import { LiveInfo } from "@/components/live/live-status";
import { WatchPoints } from "@/components/live/watch-points";
import { SectionHeading } from "@/components/shared/section-heading";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentStream, getSchedule, getStreamHistory, getStreamer } from "@/services/public";

export const metadata: Metadata = {
  title: "LIVE",
  description: "Saftaz-ийн YouTube болон Kick шууд дамжуулалт, стриймийн хуваарь, өмнөх стриймүүд.",
  alternates: { canonical: "/live" },
};

export default async function LivePage() {
  const [current, schedule, history, streamer] = await Promise.all([getCurrentStream(), getSchedule(), getStreamHistory(), getStreamer()]);
  return (
    <>
      <section className="container-x py-8 sm:py-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem]">
          <div>
            <LivePlayer current={current} channels={streamer.channels} compact />
            <div className="mt-5">
              <LiveInfo initial={current} nextScheduledAt={schedule[0]?.scheduledAt ?? null} />
              <WatchPoints initial={current} className="mt-4" />
            </div>
          </div>
          <aside className="space-y-4">
            <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
              <p className="flex items-center gap-2 font-semibold"><MessageCircle className="size-4 text-accent" /> Чат & оноо</p>
              <p className="mt-2 text-sm text-muted">
                LIVE чатыг YouTube эсвэл Kick дээр нээж оролцоорой. Нэвтэрсэн үед стрийм үзэх минут бүрд +1 оноо (өдөрт 240 хүртэл) авна.
              </p>
              <ButtonLink href="/community" variant="secondary" className="mt-4 w-full">Миний оноо</ButtonLink>
            </div>
            <div>
              <p className="mb-3 text-sm font-semibold">Стриймийн хуваарь</p>
              <ScheduleList items={schedule} />
            </div>
          </aside>
        </div>
      </section>
      <section className="container-x pb-20">
        <SectionHeading eyebrow="History" title="Өмнөх стриймүүд" href="/videos" hrefLabel="Бүх VOD" />
        <HistoryList items={history} />
      </section>
    </>
  );
}
