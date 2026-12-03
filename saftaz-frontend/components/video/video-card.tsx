import { Eye, Play } from "lucide-react";
import { Thumbnail } from "@/components/shared/thumbnail";
import { Badge } from "@/components/ui/badge";
import { categoryLabels, cn, compactNumber, formatDuration, formatShortDate } from "@/lib/utils";
import type { Video } from "@/types";

export function VideoCard({ video, onPlay, className }: { video: Video; onPlay?: () => void; className?: string }) {
  const body = (
    <>
      <div className="relative overflow-hidden rounded-[var(--radius-control)] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:-translate-y-1 group-hover:scale-[1.02] group-hover:shadow-[0_18px_36px_-20px_#000]">
        <Thumbnail src={video.thumbnailUrl} alt={video.title} seed={video.id + video.title} label={video.title} />
        <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary text-white shadow-lg">
            <Play className="size-5 translate-x-0.5 fill-current" />
          </span>
        </span>
        {video.durationSec ? (
          <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
            {formatDuration(video.durationSec)}
          </span>
        ) : null}
        <Badge variant={video.category === "HIGHLIGHT" ? "accent" : "default"} className="absolute left-2 top-2 bg-black/60 backdrop-blur">
          {categoryLabels[video.category]}
        </Badge>
      </div>
      <div className="mt-3 px-0.5">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-accent sm:text-[15px]">{video.title}</h3>
        <p className="mt-1.5 flex items-center gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Eye className="size-3.5" /> {compactNumber(video.viewCount)}
          </span>
          <span>{formatShortDate(video.publishedAt)}</span>
        </p>
      </div>
    </>
  );

  if (onPlay) {
    return (
      <button type="button" data-reveal onClick={onPlay} className={cn("group block w-full text-left", className)} aria-label={`${video.title} — тоглуулах`}>
        {body}
      </button>
    );
  }
  return (
    <a href={video.videoUrl} data-reveal target="_blank" rel="noopener noreferrer" className={cn("group block", className)}>
      {body}
    </a>
  );
}
