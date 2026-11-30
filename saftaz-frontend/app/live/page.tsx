import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { HistoryList } from "@/components/live/history-list";
import { LivePlayer } from "@/components/live/live-player";
import { ScheduleList } from "@/components/live/schedule-list";
import { LiveBadge } from "@/components/shared/live-badge";
import { SectionHeading } from "@/components/shared/section-heading";
import { ButtonLink } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";
import { getCurrentStream, getSchedule, getStreamHistory } from "@/services/public";

export const metadata: Metadata = {
  title: "LIVE",
  description: "Saftaz-ийн YouTube болон Twitch шууд дамжуулалт, стриймийн хуваарь, өмнөх стриймүүд.",
  alternates: { canonical: "/live" },
};

export default async function LivePage() {
  const [current, schedule, history] = await Promise.all([getCurrentStream(), getSchedule(), getStreamHistory()]);
  const s = current.stream;
  return (
    <>
      <section className="container-x py-8 sm:py-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem]">
          <div>
            <LivePlayer current={current} compact />
            <div className="mt-5">
              <div className="flex flex-wrap items-center gap-3">
                <LiveBadge live={current.live} viewers={current.live ? s?.viewerCount : undefined} />
                {s?.gameName && <span className="text-sm text-accent">{s.gameName}</span>}
              </div>
              <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{current.live && s ? s.title : "Saftaz одоогоор offline байна"}</h1>
              <p className="mt-2 text-sm text-muted">
                {current.live && s?.startedAt
                  ? `Эхэлсэн: ${formatDateTime(s.startedAt)}`
                  : schedule[0]?.scheduledAt
                    ? `Дараагийн стрийм: ${formatDateTime(schedule[0].scheduledAt)}`
                    : "Хуваарь удахгүй шинэчлэгдэнэ."}
              </p>
            </div>
          </div>
          <aside className="space-y-4">
            <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
              <p className="flex items-center gap-2 font-semibold"><MessageCircle className="size-4 text-accent" /> Чат & оноо</p>
              <p className="mt-2 text-sm text-muted">
                LIVE чатыг YouTube/Twitch дээр нээж оролцоорой. Нэвтэрсэн үзэгчид стрийм үзэх бүртээ community оноо авна.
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
