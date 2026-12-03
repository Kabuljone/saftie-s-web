"use client";

import { Crown } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/shared/avatar";
import { Pagination } from "@/components/shared/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { useAsync } from "@/hooks/use-async";
import { cn, formatNumber } from "@/lib/utils";
import { fetchLeaderboard } from "@/services/client";
import type { LeaderboardEntry, Paginated } from "@/types";

const medal = ["text-[#F5C451]", "text-[#C9D1E0]", "text-[#D9905A]"];

export function LeaderboardRows({ items, highlightId }: { items: LeaderboardEntry[]; highlightId?: string }) {
  if (items.length === 0) {
    return <p className="px-5 py-10 text-center text-sm text-muted">Одоогоор оноо цуглуулсан хүн алга — эхнийх нь болоорой!</p>;
  }
  return (
    <ol className="divide-y divide-border">
      {items.map((e) => (
        <li
          key={e.user.id}
          className={cn("flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5", e.user.id === highlightId && "bg-primary/10")}
        >
          <span className={cn("w-8 text-center font-display text-sm font-bold tabular-nums", e.rank <= 3 ? medal[e.rank - 1] : "text-muted")}>
            {e.rank <= 3 ? <Crown className="mx-auto size-5" aria-label={`${e.rank}-р байр`} /> : e.rank}
          </span>
          <Avatar name={e.user.username} src={e.user.avatarUrl} />
          <span className="min-w-0 flex-1 truncate font-medium">{e.user.username}</span>
          <span className="font-semibold tabular-nums text-accent">{formatNumber(e.balance)}</span>
          <span className="hidden text-xs text-muted sm:inline">оноо</span>
        </li>
      ))}
    </ol>
  );
}

export function LeaderboardTable({ initial, highlightId }: { initial: Paginated<LeaderboardEntry>; highlightId?: string }) {
  const [page, setPage] = useState(initial.meta.page);
  const isInitial = page === initial.meta.page;
  const { data, loading } = useAsync(() => fetchLeaderboard(page, initial.meta.limit), [page], !isInitial);
  const result = isInitial ? initial : data;

  return (
    <div>
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted">
          <span>Үзэгч</span>
          <span>Нийт оноо</span>
        </div>
        {loading && !isInitial ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-9" />
            ))}
          </div>
        ) : (
          result && <LeaderboardRows items={result.items} highlightId={highlightId} />
        )}
      </div>
      {result && <Pagination meta={result.meta} onChange={setPage} />}
    </div>
  );
}
