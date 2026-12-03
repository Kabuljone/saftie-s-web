"use client";

import { Play, Users } from "lucide-react";
import { useState } from "react";
import { LiveBadge } from "@/components/shared/live-badge";
import { SocialIcon } from "@/components/shared/social-icon";
import { Thumbnail } from "@/components/shared/thumbnail";
import { useHostname } from "@/components/video/video-player-modal";
import { useCurrentStream } from "@/hooks/use-realtime";
import { siteConfig } from "@/lib/config";
import { cn, formatNumber } from "@/lib/utils";
import type { CurrentStream, StreamPlatform } from "@/types";

function embedSrc(platform: StreamPlatform, current: CurrentStream, host: string) {
  if (platform === "twitch") {
    return `https://player.twitch.tv/?channel=${encodeURIComponent(siteConfig.twitchChannel)}&parent=${host}&autoplay=true`;
  }
  const yt = current.platforms.youtube;
  if (yt?.externalId) return `https://www.youtube-nocookie.com/embed/${yt.externalId}?autoplay=1`;
  if (siteConfig.youtubeChannelId) return `https://www.youtube.com/embed/live_stream?channel=${siteConfig.youtubeChannelId}&autoplay=1`;
  return null;
}

/**
 * Click-to-load LIVE player (facade): no third-party iframe is loaded until the
 * viewer presses play — keeps Lighthouse performance high on the homepage.
 */
export function LivePlayer({ current: initial, className, compact = false }: { current: CurrentStream; className?: string; compact?: boolean }) {
  const current = useCurrentStream(initial);
  const available = (["youtube", "twitch"] as const).filter((p) => current.platforms[p]);
  const [platform, setPlatform] = useState<StreamPlatform>(current.stream?.platform ?? available[0] ?? "youtube");
  const [playing, setPlaying] = useState(false);
  const host = useHostname();
  const stream = current.platforms[platform] ?? current.stream;
  const src = embedSrc(platform, current, host);

  return (
    <div className={cn("overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface", className)}>
      <div className="relative aspect-video bg-black">
        {playing && src ? (
          <iframe
            src={src}
            title={stream?.title ?? "SAFTAZ LIVE"}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="absolute inset-0 size-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => (src ? setPlaying(true) : window.open(platform === "twitch" ? `https://twitch.tv/${siteConfig.twitchChannel}` : "https://youtube.com/@saftaz", "_blank"))}
            className="group absolute inset-0 block size-full"
            aria-label="LIVE тоглуулах"
          >
            <Thumbnail src={stream?.thumbnailUrl} alt={stream?.title ?? "SAFTAZ LIVE"} seed="live-hero" mark={false} className="absolute inset-0 aspect-auto size-full" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/30" />
            <span className="absolute left-1/2 top-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary/90 text-white shadow-[0_0_60px_-5px_rgb(118_84_217)] transition-transform group-hover:scale-110 sm:size-16 lg:size-20">
              <Play className="size-5 translate-x-0.5 fill-current sm:size-7 lg:size-8" />
            </span>
            <span className="absolute left-3 top-3 sm:left-4 sm:top-4">
              <LiveBadge live={current.live} />
            </span>
            {stream && current.live && (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold sm:right-4 sm:top-4">
                <Users className="size-3.5" /> {formatNumber(stream.viewerCount)}
              </span>
            )}
            {!compact && stream && (
              <span className="absolute inset-x-3 bottom-3 text-left sm:inset-x-4 sm:bottom-4">
                <span className="block text-xs font-medium text-accent">{stream.gameName}</span>
                <span className="mt-1 line-clamp-2 block text-sm font-semibold leading-snug sm:text-xl">{stream.title}</span>
              </span>
            )}
          </button>
        )}
      </div>
      {available.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border p-3">
          <span className="mr-1 text-xs text-muted">Платформ:</span>
          {available.map((p) => (
            <button
              key={p}
              onClick={() => {
                setPlatform(p);
                setPlaying(false);
              }}
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                platform === p ? "bg-primary text-white" : "bg-white/5 text-muted hover:text-fg",
              )}
            >
              <SocialIcon platform={p} className="size-4" />
              {p === "youtube" ? "YouTube" : "Twitch"}
              {current.platforms[p] && <span className="hidden opacity-75 sm:inline">· {formatNumber(current.platforms[p]!.viewerCount)}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
