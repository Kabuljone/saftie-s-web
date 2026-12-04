"use client";

import { ExternalLink, Play, Users } from "lucide-react";
import { useState } from "react";
import { LiveBadge } from "@/components/shared/live-badge";
import { SocialIcon, socialLabels } from "@/components/shared/social-icon";
import { Thumbnail } from "@/components/shared/thumbnail";
import { useHostname } from "@/components/video/video-player-modal";
import { useKeepAlive } from "@/hooks/use-keep-alive";
import { useCurrentStream } from "@/hooks/use-realtime";
import { siteConfig } from "@/lib/config";
import { cn, formatNumber } from "@/lib/utils";
import type { CurrentStream, StreamPlatform, StreamerChannels } from "@/types";

function channelIds(channels?: StreamerChannels | null) {
  return {
    youtube: channels?.youtubeChannelId || siteConfig.youtubeChannelId,
    kick: channels?.kickSlug || siteConfig.kickChannel,
    twitch: siteConfig.twitchChannel,
  };
}

/** Embed URL for a platform that is LIVE (null = nothing to embed). */
function embedSrc(platform: StreamPlatform, current: CurrentStream, ids: ReturnType<typeof channelIds>, host: string) {
  if (platform === "kick") return ids.kick ? `https://player.kick.com/${encodeURIComponent(ids.kick)}?autoplay=true` : null;
  if (platform === "twitch") {
    return ids.twitch ? `https://player.twitch.tv/?channel=${encodeURIComponent(ids.twitch)}&parent=${host}&autoplay=true` : null;
  }
  const yt = current.platforms.youtube;
  if (yt?.externalId) return `https://www.youtube-nocookie.com/embed/${yt.externalId}?autoplay=1`;
  if (ids.youtube) return `https://www.youtube.com/embed/live_stream?channel=${ids.youtube}&autoplay=1`;
  return null;
}

/** Channel page (opened in a new tab when the platform is offline). */
function channelUrl(platform: StreamPlatform, ids: ReturnType<typeof channelIds>) {
  if (platform === "kick") return `https://kick.com/${ids.kick}`;
  if (platform === "twitch") return `https://twitch.tv/${ids.twitch}`;
  return ids.youtube ? `https://www.youtube.com/channel/${ids.youtube}` : "https://www.youtube.com";
}

/**
 * Click-to-load LIVE player (facade): no third-party iframe is loaded until the
 * viewer presses play — keeps Lighthouse performance high on the homepage.
 * YouTube and Kick are always offered; Twitch only when the API reports it.
 */
export function LivePlayer({
  current: initial,
  channels,
  className,
  compact = false,
}: {
  current: CurrentStream;
  channels?: StreamerChannels | null;
  className?: string;
  compact?: boolean;
}) {
  const current = useCurrentStream(initial);
  const ids = channelIds(channels);
  const platforms: StreamPlatform[] = ["youtube", "kick", ...(current.platforms.twitch && ids.twitch ? (["twitch"] as const) : [])];
  const isLive = (p: StreamPlatform) => current.platforms[p]?.status === "LIVE";
  const firstLive = platforms.find(isLive);
  const [chosen, setChosen] = useState<StreamPlatform | null>(null);
  const platform: StreamPlatform = chosen ?? (current.live ? (current.stream?.platform ?? firstLive) : firstLive) ?? "youtube";
  const [playing, setPlaying] = useState(false);
  const host = useHostname();
  const stream = current.platforms[platform] ?? (current.live ? current.stream : null);
  const live = isLive(platform) || (current.live && current.stream?.platform === platform);
  const src = live ? embedSrc(platform, current, ids, host) : null;
  // Watching the stream counts as activity for the 5-minute inactivity logout.
  useKeepAlive(playing && !!src);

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
            onClick={() => (src ? setPlaying(true) : window.open(channelUrl(platform, ids), "_blank", "noopener,noreferrer"))}
            className="group absolute inset-0 block size-full"
            aria-label={src ? "LIVE тоглуулах" : `${socialLabels[platform]} суваг нээх`}
          >
            <Thumbnail src={stream?.thumbnailUrl} alt={stream?.title ?? "SAFTAZ LIVE"} seed="live-hero" mark={false} className="absolute inset-0 aspect-auto size-full" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/30" />
            <span className="live-play absolute left-1/2 top-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary/90 text-white shadow-[0_0_60px_-5px_rgb(118_84_217)] transition-transform group-hover:scale-110 sm:size-16 lg:size-20">
              {src ? <Play className="size-5 translate-x-0.5 fill-current sm:size-7 lg:size-8" /> : <ExternalLink className="size-5 sm:size-7" />}
            </span>
            <span className="absolute left-3 top-3 sm:left-4 sm:top-4">
              <LiveBadge live={live} />
            </span>
            {stream && live && (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold sm:right-4 sm:top-4">
                <Users className="size-3.5" /> {formatNumber(stream.viewerCount)}
              </span>
            )}
            {!compact && (
              <span className="live-caption absolute inset-x-3 bottom-3 text-left sm:inset-x-4 sm:bottom-4">
                {live && stream ? (
                  <>
                    {stream.gameName && <span className="block text-xs font-medium text-accent">{stream.gameName}</span>}
                    <span className="mt-1 line-clamp-2 block text-sm font-semibold leading-snug sm:text-xl">{stream.title}</span>
                  </>
                ) : (
                  <>
                    <span className="block text-xs font-medium text-accent">{socialLabels[platform]}</span>
                    <span className="mt-1 block text-sm font-semibold leading-snug sm:text-xl">Одоогоор LIVE биш · сувгаа нээх</span>
                  </>
                )}
              </span>
            )}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border p-3">
        <span className="mr-1 text-xs text-muted">Платформ:</span>
        {platforms.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={platform === p}
            onClick={() => {
              setChosen(p);
              setPlaying(false);
            }}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
              platform === p ? "bg-primary text-white" : "bg-white/5 text-muted hover:text-fg",
            )}
          >
            <SocialIcon platform={p} className="size-4" />
            {socialLabels[p]}
            {isLive(p) ? (
              <span className="hidden opacity-75 sm:inline">· {formatNumber(current.platforms[p]!.viewerCount)}</span>
            ) : (
              <span className="hidden opacity-60 sm:inline">· offline</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
