export const siteConfig = {
  name: "SAFTAZ",
  domain: "saftaz.mn",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://saftaz.mn",
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1").replace(/\/$/, ""),
  streamerSlug: process.env.NEXT_PUBLIC_STREAMER_SLUG ?? "saftaz",
  /** Fallbacks when the API doesn't (yet) return Streamer.channels. */
  youtubeChannelId: process.env.NEXT_PUBLIC_YOUTUBE_CHANNEL_ID || "UCq893wRYZjtutVgpcAN0EKg",
  kickChannel: process.env.NEXT_PUBLIC_KICK_CHANNEL || "saftaz",
  /** Optional; Saftaz streams on YouTube and Kick. */
  twitchChannel: process.env.NEXT_PUBLIC_TWITCH_CHANNEL ?? "",
  /** Allow the client-only demo login when the API is unreachable. */
  enableDemo: process.env.NEXT_PUBLIC_ENABLE_DEMO !== "false",
  /** Local-only "Локал туршилт" login buttons (backend POST /auth/dev-login). */
  devLogin: process.env.NEXT_PUBLIC_DEV_LOGIN === "true",
  description:
    "SAFTAZ — Mobile Legends стример. LIVE дамжуулалт, highlight видео, MLBB counter tool, community leaderboard болон giveaway нэг дор.",
};

export const mainNav = [
  { href: "/", label: "Нүүр" },
  { href: "/live", label: "LIVE" },
  { href: "/videos", label: "Видео" },
  { href: "/games", label: "Gaming" },
  { href: "/community", label: "Community" },
  { href: "/events", label: "Giveaway & Эвент" },
  { href: "/about", label: "Тухай" },
] as const;

/**
 * API base URL for server-side fetches (SSR, cached reads). Inside Docker the
 * frontend reaches the backend by its service name, so API_INTERNAL_URL is read
 * at runtime; the browser always uses NEXT_PUBLIC_API_URL.
 */
export function serverApiUrl() {
  const internal = typeof window === "undefined" ? process.env.API_INTERNAL_URL : undefined;
  return (internal || siteConfig.apiUrl).replace(/\/$/, "");
}

/** Origin of the public API (for Socket.IO), e.g. http://localhost:4000 */
export function apiOrigin() {
  try {
    return new URL(siteConfig.apiUrl).origin;
  } catch {
    return "";
  }
}
