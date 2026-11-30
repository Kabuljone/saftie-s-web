"use client";

import { ExternalLink } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { categoryLabels, compactNumber, embedUrlFor, formatDate } from "@/lib/utils";
import type { Video } from "@/types";

const noop = () => () => {};
export function useHostname() {
  return useSyncExternalStore(noop, () => window.location.hostname, () => "localhost");
}

export function VideoPlayerModal({ video, onClose }: { video: Video | null; onClose: () => void }) {
  const host = useHostname();
  const src = video ? embedUrlFor(video.videoUrl, host) : null;
  return (
    <Dialog open={!!video} onClose={onClose} title={video?.title} className="max-w-5xl">
      {video && (
        <div>
          <div className="aspect-video w-full bg-black">
            {src ? (
              <iframe
                src={src}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="size-full"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-muted">Энэ видеог энд тоглуулах боломжгүй.</div>
            )}
          </div>
          <div className="space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <Badge>{categoryLabels[video.category]}</Badge>
              <span>{compactNumber(video.viewCount)} үзэлт</span>
              <span>·</span>
              <span>{formatDate(video.publishedAt)}</span>
            </div>
            <h2 className="text-lg font-semibold sm:text-xl">{video.title}</h2>
            {video.description && <p className="text-sm text-muted">{video.description}</p>}
            <a href={video.videoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
              Эх сурвалж дээр үзэх <ExternalLink className="size-4" />
            </a>
          </div>
        </div>
      )}
    </Dialog>
  );
}
