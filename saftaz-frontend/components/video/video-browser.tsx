"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAsync } from "@/hooks/use-async";
import { useDebounce } from "@/hooks/use-debounce";
import { categoryLabels, cn } from "@/lib/utils";
import { fetchVideos } from "@/services/client";
import type { Paginated, Video, VideoCategory } from "@/types";
import { VideoGrid } from "./video-grid";

const LIMIT = 8;
const categories: (VideoCategory | "ALL")[] = ["ALL", "HIGHLIGHT", "VOD", "CLIP", "GUIDE"];

export function VideoBrowser({ initial }: { initial: Paginated<Video> }) {
  const [category, setCategory] = useState<VideoCategory | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounce(query, 350);
  const isInitial = category === "ALL" && q === "" && page === 1;

  const { data, loading, error } = useAsync(
    () => fetchVideos({ page, limit: LIMIT, category: category === "ALL" ? undefined : category, q }),
    [page, category, q],
    !isInitial,
  );
  const result = isInitial ? initial : data;

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => {
                setCategory(c);
                setPage(1);
              }}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                category === c ? "border-primary bg-primary text-white" : "border-border text-muted hover:border-primary/60 hover:text-fg",
              )}
            >
              {c === "ALL" ? "Бүгд" : categoryLabels[c]}
            </button>
          ))}
        </div>
        <div className="relative md:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Видео хайх..."
            className="pl-10"
            aria-label="Видео хайх"
          />
        </div>
      </div>

      {loading && !isInitial ? (
        <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: LIMIT }).map((_, i) => (
            <div key={i}>
              <Skeleton className="aspect-video" />
              <Skeleton className="mt-3 h-4 w-3/4" />
              <Skeleton className="mt-2 h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : result && result.items.length > 0 ? (
        <>
          <VideoGrid videos={result.items} />
          <Pagination meta={result.meta} onChange={setPage} />
        </>
      ) : error && !isInitial ? (
        <EmptyState title="Түр ачаалж чадсангүй" description="Сервертэй холбогдож чадсангүй. Хэсэг хугацааны дараа дахин оролдоно уу." />
      ) : isInitial ? (
        <EmptyState title="Видео одоогоор алга" description="YouTube сувгийн шинэ видеонууд энд автоматаар гарна." />
      ) : (
        <EmptyState title="Видео олдсонгүй" description="Өөр түлхүүр үгээр хайгаад үзээрэй." />
      )}
    </div>
  );
}
