"use client";

import { useState } from "react";
import type { Video } from "@/types";
import { VideoCard } from "./video-card";
import { VideoPlayerModal } from "./video-player-modal";

/** Grid of video cards that open in an in-page player modal. */
export function VideoGrid({ videos, className = "grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4" }: { videos: Video[]; className?: string }) {
  const [active, setActive] = useState<Video | null>(null);
  return (
    <>
      <div className={className}>
        {videos.map((v) => (
          <VideoCard key={v.id} video={v} onPlay={() => setActive(v)} />
        ))}
      </div>
      <VideoPlayerModal video={active} onClose={() => setActive(null)} />
    </>
  );
}
