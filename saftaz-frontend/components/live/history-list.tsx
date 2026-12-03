import { Clock, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Thumbnail } from "@/components/shared/thumbnail";
import { formatDateTime, formatDuration, formatNumber } from "@/lib/utils";
import type { Stream } from "@/types";

export function HistoryList({ items }: { items: Stream[] }) {
  if (items.length === 0) return <EmptyState title="Өмнөх стрийм одоогоор алга" />;
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((s) => {
        const dur = s.startedAt && s.endedAt ? Math.round((+new Date(s.endedAt) - +new Date(s.startedAt)) / 1000) : null;
        return (
          <article key={s.id} className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
            <Thumbnail src={s.thumbnailUrl} alt={s.title} seed={s.id} />
            <div className="p-4">
              <p className="line-clamp-1 font-medium">{s.title}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                {s.startedAt && <span>{formatDateTime(s.startedAt)}</span>}
                {dur && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" /> {formatDuration(dur)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3.5" /> {formatNumber(s.viewerCount)} peak
                </span>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
