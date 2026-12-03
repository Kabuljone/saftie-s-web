import { CalendarClock } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SocialIcon } from "@/components/shared/social-icon";
import { formatDateTime } from "@/lib/utils";
import type { Stream } from "@/types";

export function ScheduleList({ items }: { items: Stream[] }) {
  if (items.length === 0) {
    return <EmptyState title="Хуваарь одоогоор алга" description="Дараагийн стриймийн цагийг удахгүй зарлана." className="py-10" />;
  }
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
      {items.map((s) => (
        <li key={s.id} className="flex items-center gap-4 p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary/15 text-[#b9a6ff]">
            <CalendarClock className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{s.title}</p>
            <p className="mt-0.5 text-xs text-muted">{s.scheduledAt ? formatDateTime(s.scheduledAt) : "Цаг тодорхойгүй"}</p>
          </div>
          <SocialIcon platform={s.platform} className="size-5 shrink-0 text-muted" />
        </li>
      ))}
    </ul>
  );
}
