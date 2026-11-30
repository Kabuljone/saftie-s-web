import { CalendarDays, MapPin } from "lucide-react";
import { formatDateTime, formatTime, gradientFor } from "@/lib/utils";
import type { SaftazEvent } from "@/types";

const MONTH_SHORT = ["1-р", "2-р", "3-р", "4-р", "5-р", "6-р", "7-р", "8-р", "9-р", "10-р", "11-р", "12-р"];

export function EventCard({ event }: { event: SaftazEvent }) {
  const d = new Date(new Date(event.startAt).getTime() + 8 * 3_600_000);
  return (
    <article className="group flex gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-4 transition-colors hover:border-primary/50 sm:p-5">
      <div
        className="flex w-16 shrink-0 flex-col items-center justify-center rounded-[var(--radius-control)] py-2 text-center sm:w-20"
        style={{ background: gradientFor(event.id) }}
      >
        <span className="text-[11px] font-semibold uppercase opacity-90">{MONTH_SHORT[d.getUTCMonth()]} сар</span>
        <span className="font-display text-2xl font-bold leading-none sm:text-3xl">{d.getUTCDate()}</span>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold leading-snug group-hover:text-accent">{event.title}</h3>
        {event.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{event.description}</p>}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5" /> {formatDateTime(event.startAt)}
            {event.endAt && ` – ${formatTime(event.endAt)}`}
          </span>
          {event.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" /> {event.location}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
