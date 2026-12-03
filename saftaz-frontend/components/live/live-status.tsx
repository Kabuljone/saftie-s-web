"use client";

import { LiveBadge } from "@/components/shared/live-badge";
import { useCurrentStream } from "@/hooks/use-realtime";
import { formatDateTime } from "@/lib/utils";
import type { CurrentStream } from "@/types";

/** LIVE/OFFLINE badge that follows realtime `stream.status` updates. */
export function LiveStatusBadge({ initial, withViewers = false, className }: { initial: CurrentStream; withViewers?: boolean; className?: string }) {
  const current = useCurrentStream(initial);
  return <LiveBadge live={current.live} viewers={withViewers && current.live ? current.stream?.viewerCount : undefined} className={className} />;
}

/** Title + game + start time block on /live, kept in sync with realtime status. */
export function LiveInfo({ initial, nextScheduledAt }: { initial: CurrentStream; nextScheduledAt: string | null }) {
  const current = useCurrentStream(initial);
  const s = current.stream;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <LiveBadge live={current.live} viewers={current.live ? s?.viewerCount : undefined} />
        {current.live && s?.gameName && <span className="text-sm text-accent">{s.gameName}</span>}
      </div>
      <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{current.live && s ? s.title : "Saftaz одоогоор offline байна"}</h1>
      <p className="mt-2 text-sm text-muted">
        {current.live && s?.startedAt
          ? `Эхэлсэн: ${formatDateTime(s.startedAt)}`
          : nextScheduledAt
            ? `Дараагийн стрийм: ${formatDateTime(nextScheduledAt)}`
            : "Хуваарь удахгүй шинэчлэгдэнэ."}
      </p>
    </>
  );
}
