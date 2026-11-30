export const siteConfig = {
  name: "SAFTAZ",
  domain: "saftaz.mn",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://saftaz.mn",
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1").replace(/\/$/, ""),
  streamerSlug: process.env.NEXT_PUBLIC_STREAMER_SLUG ?? "saftaz",
  youtubeChannelId: process.env.NEXT_PUBLIC_YOUTUBE_CHANNEL_ID ?? "",
  twitchChannel: process.env.NEXT_PUBLIC_TWITCH_CHANNEL ?? "saftaz",
  /** Allow the client-only demo login when the API is unreachable. */
  enableDemo: process.env.NEXT_PUBLIC_ENABLE_DEMO !== "false",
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
