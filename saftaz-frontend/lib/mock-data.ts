import type {
  AdminDashboard,
  AppNotification,
  AuditLog,
  CurrentStream,
  GameStat,
  Giveaway,
  LeaderboardEntry,
  PointsSummary,
  SaftazEvent,
  Stream,
  Streamer,
  StreamerStats,
  User,
  Video,
} from "@/types";

/**
 * Demo data used whenever the backend API is unreachable, so the site renders
 * fully standalone. Dates are generated relative to `now` so the demo never
 * looks stale.
 */

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** ISO timestamp `days` from `now`, snapped to an Ulaanbaatar (UTC+8) wall-clock hour. */
function at(now: number, days: number, ubHour = 20, minute = 0) {
  const d = new Date(now + days * DAY + 8 * HOUR);
  d.setUTCHours(ubHour, minute, 0, 0);
  return new Date(d.getTime() - 8 * HOUR).toISOString();
}

export const STREAMER_ID = "0b6a3f2e-5d2b-4b8a-9d1f-5a7c3e9b1001";

export const mockStreamer: Streamer = {
  id: STREAMER_ID,
  slug: "saftaz",
  displayName: "Saftaz",
  bio:
    "Монголын Mobile Legends: Bang Bang стример. Mythic Glory rank-ын jungle main, өдөр бүр ranked стрийм хийж, " +
    "community-тэйгээ хамт тоглож, шинэ тоглогчдод зориулсан заавар бэлтгэдэг. Зорилго — Монголын MLBB community-г " +
    "илүү том, илүү найрсаг болгох.",
  avatarUrl: null,
  bannerUrl: null,
  socials: [
    { platform: "youtube", url: "https://www.youtube.com/channel/UCq893wRYZjtutVgpcAN0EKg", handle: "Saftaz" },
    { platform: "kick", url: "https://kick.com/saftaz", handle: "saftaz" },
    { platform: "facebook", url: "https://www.facebook.com/saftaz", handle: "Saftaz Gaming" },
    { platform: "instagram", url: "https://www.instagram.com/saftaz", handle: "@saftaz" },
    { platform: "tiktok", url: "https://www.tiktok.com/@saftaz", handle: "@saftaz" },
    { platform: "discord", url: "https://discord.gg/saftaz", handle: "SAFTAZ Community" },
  ],
  channels: { youtubeChannelId: "UCq893wRYZjtutVgpcAN0EKg", youtubeHandle: null, kickSlug: "saftaz" },
};

/** Demo-only numbers (never shown in production; see services/public.ts). */
export const mockStreamerStats: StreamerStats = {
  youtubeSubscribers: 31_500,
  youtubeViews: 2_480_000,
  youtubeVideos: 412,
  kickFollowers: null,
  hoursStreamed: 2_140,
  communityMembers: 6_830,
  updatedAt: null,
};

export function mockCurrentStream(now: number): CurrentStream {
  const stream: Stream = {
    id: "s-live-1",
    streamerId: STREAMER_ID,
    platform: "youtube",
    externalId: null,
    title: "Mythic Glory руу! Ranked jungle grind 🔥 | !giveaway",
    status: "LIVE",
    viewerCount: 1_284,
    thumbnailUrl: null,
    gameName: "Mobile Legends: Bang Bang",
    startedAt: new Date(now - 2 * HOUR - 14 * 60_000).toISOString(),
    endedAt: null,
    scheduledAt: null,
  };
  return { live: true, stream, platforms: { youtube: stream, kick: { ...stream, id: "s-live-2", platform: "kick", viewerCount: 312 }, twitch: null } };
}

export function mockSchedule(now: number): Stream[] {
  const titles = [
    ["Ranked grind — Mythic Glory push", 0, 20],
    ["Viewer custom match + giveaway", 1, 21],
    ["Jungle hero guide: Ling & Fanny", 2, 19],
    ["Squad night with community", 4, 21],
    ["Weekend marathon (8 цаг)", 5, 14],
  ] as const;
  return titles.map(([title, d, h], i) => ({
    id: `sch-${i}`,
    streamerId: STREAMER_ID,
    platform: i % 2 === 0 ? "youtube" : "kick",
    externalId: null,
    title,
    status: "SCHEDULED",
    viewerCount: 0,
    thumbnailUrl: null,
    gameName: "Mobile Legends: Bang Bang",
    startedAt: null,
    endedAt: null,
    scheduledAt: at(now, d + 1, h),
  }));
}

export function mockHistory(now: number): Stream[] {
  const titles = [
    "Solo rank to Mythic — 12 win streak",
    "M-Series watch party",
    "Community tournament finals",
    "New hero first look",
    "Late night ranked",
    "Tips & tricks Q&A",
  ];
  return titles.map((title, i) => ({
    id: `hist-${i}`,
    streamerId: STREAMER_ID,
    platform: i % 3 === 2 ? "kick" : "youtube",
    externalId: null,
    title,
    status: "OFFLINE",
    viewerCount: 900 + ((i * 397) % 1600),
    thumbnailUrl: null,
    gameName: "Mobile Legends: Bang Bang",
    startedAt: at(now, -(i + 1), 20),
    endedAt: at(now, -(i + 1), 23, 30),
    scheduledAt: null,
  }));
}

const videoSeeds: [string, Video["category"], number, number][] = [
  ["Ling 1v5 pentakill — Mythic Glory", "HIGHLIGHT", 184, 82_400],
  ["Fanny cable хийх 5 алхам (анхан шат)", "GUIDE", 742, 41_200],
  ["Lord steal хийгээд тоглолт эргүүлсэн нь", "HIGHLIGHT", 96, 63_900],
  ["Ranked marathon — 8 цагийн бүтэн стрийм", "VOD", 28_840, 12_300],
  ["Jungle rotation: эхний 3 минутад юу хийх вэ", "GUIDE", 615, 37_800],
  ["Энэ savage-ийг харсан уу?!", "CLIP", 42, 128_000],
  ["Community custom match — finals", "VOD", 9_720, 8_450],
  ["Top 10 play of the month", "HIGHLIGHT", 512, 54_100],
  ["Emblem & build тохиргоо 2026", "GUIDE", 820, 29_600],
  ["Retri battle — хэн нь хожих вэ", "CLIP", 37, 71_300],
  ["Yi Sun-shin rank гаргах заавар", "GUIDE", 698, 18_900],
  ["Squad night: 5 stack ranked", "VOD", 14_200, 6_780],
  ["Fail compilation 😂", "CLIP", 211, 95_200],
  ["Comeback 12K gold-ийн зөрүүнээс", "HIGHLIGHT", 302, 47_000],
];

export function mockVideos(now: number): Video[] {
  return videoSeeds.map(([title, category, durationSec, viewCount], i) => ({
    id: `v-${i + 1}`,
    streamerId: STREAMER_ID,
    title,
    description:
      category === "GUIDE"
        ? "Алхам алхмаар тайлбарласан заавар. Асуулт байвал comment-д үлдээгээрэй."
        : "Стриймийн хамгийн гоё мөчүүд. Subscribe хийж дэмжээрэй!",
    // Placeholder links — replace with real channel uploads via the admin panel.
    videoUrl: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    thumbnailUrl: null,
    platform: "youtube",
    category,
    durationSec,
    viewCount,
    publishedAt: at(now, -(i * 3 + 1), 18),
  }));
}

export const mockGameStats: GameStat[] = [
  {
    id: "gs-1",
    game: { id: "g-mlbb", name: "Mobile Legends: Bang Bang", slug: "mlbb", coverUrl: null },
    rank: "Mythic Glory",
    winRate: 67.4,
    mainRole: "Jungle / Assassin",
    matches: 3_412,
    topHeroes: [
      { name: "Ling", matches: 812, winRate: 71.2 },
      { name: "Fanny", matches: 644, winRate: 66.8 },
      { name: "Lancelot", matches: 402, winRate: 63.5 },
      { name: "Hayabusa", matches: 377, winRate: 64.1 },
    ],
  },
  {
    id: "gs-2",
    game: { id: "g-hok", name: "Honor of Kings", slug: "honor-of-kings", coverUrl: null },
    rank: "Grandmaster",
    winRate: 58.1,
    mainRole: "Jungle",
    matches: 286,
    topHeroes: [],
  },
  {
    id: "gs-3",
    game: { id: "g-pubgm", name: "PUBG Mobile", slug: "pubg-mobile", coverUrl: null },
    rank: "Ace",
    winRate: 21.3,
    mainRole: "Fragger",
    matches: 540,
    topHeroes: [],
  },
];

const usernames = [
  "TemuujinMLBB", "NomioGG", "Khulan_Mage", "BatBold99", "Anu.Marksman", "Tsogoo_Tank", "Enkhjin",
  "Dulguun_X", "Sarnai", "OyunErdene", "GanzoSavage", "Munkhuu", "Bilguun.Jg", "Zola", "Tushig7",
  "Erdenebat", "Misheel", "Amaraa_Support", "Byambaa", "Nandin", "Uuganbayar", "Solongo", "Orgil", "Tuvshin",
  "Maralaa", "Javkhlan", "Gerelee", "Ochiroo", "Battulga", "Khongor", "Naraa", "Dashka", "Unurbayar",
  "Altangerel", "Saruul", "Mendee", "Chinzorig", "Bolor", "Tengis", "Zaya", "Ariunaa", "Erkhes",
];

export const mockLeaderboard: LeaderboardEntry[] = usernames.map((username, i) => ({
  rank: i + 1,
  user: { id: `u-${i + 1}`, username, avatarUrl: null },
  balance: Math.round(48_500 * Math.pow(0.92, i)) + ((i * 37) % 50),
}));

export function mockGiveaways(now: number): Giveaway[] {
  return [
    {
      id: "ga-1",
      streamerId: STREAMER_ID,
      title: "2,000 Diamond Giveaway",
      description: "LIVE үзэж оноо цуглуулаад оролцоорой. 3 азтан тус бүр 2,000 diamond авна.",
      prize: "3 × 2,000 Diamond",
      imageUrl: null,
      status: "OPEN",
      costPoints: 500,
      startsAt: at(now, -2, 20),
      endsAt: at(now, 3, 21),
      winnerCount: 3,
      entryCount: 1_246,
      winners: [],
    },
    {
      id: "ga-2",
      streamerId: STREAMER_ID,
      title: "Starlight Member — 1 сар",
      description: "Discord дээр идэвхтэй байгаа гишүүдэд зориулсан тусгай giveaway.",
      prize: "5 × Starlight Member",
      imageUrl: null,
      status: "OPEN",
      costPoints: 1_000,
      startsAt: at(now, -1, 12),
      endsAt: at(now, 6, 21),
      winnerCount: 5,
      entryCount: 418,
      winners: [],
    },
    {
      id: "ga-3",
      streamerId: STREAMER_ID,
      title: "Gaming headset giveaway",
      description: "10K subscriber-ийн баярын giveaway.",
      prize: "Gaming headset",
      imageUrl: null,
      status: "DRAWN",
      costPoints: 0,
      startsAt: at(now, -20, 12),
      endsAt: at(now, -12, 21),
      winnerCount: 1,
      entryCount: 3_902,
      winners: [{ id: "u-7", username: "Enkhjin", avatarUrl: null }],
    },
    {
      id: "ga-4",
      streamerId: STREAMER_ID,
      title: "Collector skin giveaway",
      description: "Сарын шилдэг community гишүүдэд.",
      prize: "2 × Collector skin",
      imageUrl: null,
      status: "DRAWN",
      costPoints: 300,
      startsAt: at(now, -40, 12),
      endsAt: at(now, -30, 21),
      winnerCount: 2,
      entryCount: 2_117,
      winners: [
        { id: "u-3", username: "Khulan_Mage", avatarUrl: null },
        { id: "u-15", username: "Tushig7", avatarUrl: null },
      ],
    },
  ];
}

export function mockEvents(now: number): SaftazEvent[] {
  return [
    {
      id: "ev-1",
      streamerId: STREAMER_ID,
      title: "SAFTAZ Community Cup #4",
      description: "5v5 community тэмцээн. 16 баг, double elimination. Шагналын сан 1,500,000₮.",
      startAt: at(now, 9, 14),
      endAt: at(now, 9, 22),
      location: "Online · Discord",
      imageUrl: null,
    },
    {
      id: "ev-2",
      streamerId: STREAMER_ID,
      title: "Viewer custom match night",
      description: "Үзэгчидтэй custom match тоглоно. Discord дээр бүртгүүлээрэй.",
      startAt: at(now, 2, 21),
      endAt: at(now, 2, 23, 30),
      location: "LIVE · YouTube",
      imageUrl: null,
    },
    {
      id: "ev-3",
      streamerId: STREAMER_ID,
      title: "Fan meetup — Улаанбаатар",
      description: "Community гишүүдтэйгээ биечлэн уулзах арга хэмжээ. Мерч, гарын үсэг, тоглолт.",
      startAt: at(now, 24, 15),
      endAt: at(now, 24, 19),
      location: "Улаанбаатар, gaming lounge",
      imageUrl: null,
    },
  ];
}

export function mockUser(now: number): User {
  return {
    id: "u-demo",
    email: "demo@saftaz.mn",
    username: "DemoViewer",
    avatarUrl: null,
    role: "ADMIN",
    onboarded: true,
    hasPassword: false,
    createdAt: at(now, -90, 12),
  };
}

export function mockPoints(now: number): PointsSummary {
  return {
    balance: 3_450,
    transactions: [
      { id: "pt-1", amount: 120, reason: "LIVE үзсэн (2 цаг)", createdAt: at(now, 0, 22) },
      { id: "pt-2", amount: -500, reason: "Giveaway-д оролцсон: 2,000 Diamond", createdAt: at(now, -1, 21) },
      { id: "pt-3", amount: 300, reason: "Community Cup-д оролцсон", createdAt: at(now, -3, 18) },
      { id: "pt-4", amount: 50, reason: "Өдрийн check-in", createdAt: at(now, -4, 9) },
      { id: "pt-5", amount: 1000, reason: "Шинээр бүртгүүлсний урамшуулал", createdAt: at(now, -90, 12) },
    ],
  };
}

export function mockNotifications(now: number): AppNotification[] {
  return [
    { id: "n-1", title: "Saftaz LIVE эхэллээ!", body: "Mythic Glory руу! Ranked jungle grind", isRead: false, createdAt: at(now, 0, 20) },
    { id: "n-2", title: "Шинэ giveaway нээгдлээ", body: "2,000 Diamond Giveaway — 500 оноогоор оролцоорой", isRead: false, createdAt: at(now, -2, 20) },
    { id: "n-3", title: "Таны оноо нэмэгдлээ", body: "+300 оноо: Community Cup", isRead: true, createdAt: at(now, -3, 18) },
  ];
}

export function mockAdminDashboard(now: number): AdminDashboard {
  return {
    users: 6_912,
    viewers: 6_830,
    videos: videoSeeds.length,
    openGiveaways: 2,
    totalPoints: 1_284_550,
    live: true,
    recentSignups: usernames.slice(0, 6).map((username, i) => ({
      id: `u-${i + 1}`,
      email: `${username.toLowerCase().replace(/[^a-z0-9]/g, "")}@gmail.com`,
      username,
      avatarUrl: null,
      role: i === 0 ? "STREAMER" : "VIEWER",
      onboarded: true,
      hasPassword: false,
      createdAt: at(now, -i, 10 + i),
    })),
  };
}

export function mockAdminUsers(now: number): User[] {
  return usernames.slice(0, 20).map((username, i) => ({
    id: `u-${i + 1}`,
    email: `${username.toLowerCase().replace(/[^a-z0-9]/g, "")}@gmail.com`,
    username,
    avatarUrl: null,
    role: i === 0 ? "ADMIN" : i === 1 ? "STREAMER" : "VIEWER",
    onboarded: true,
    hasPassword: false,
    createdAt: at(now, -i * 4, 12),
  }));
}

export function mockAuditLogs(now: number): AuditLog[] {
  const actor = { id: "u-1", username: "TemuujinMLBB", avatarUrl: null };
  return [
    { id: "al-1", actor, action: "giveaway.draw", entity: "Collector skin giveaway", createdAt: at(now, -30, 21, 5) },
    { id: "al-2", actor, action: "video.create", entity: "Comeback 12K gold-ийн зөрүүнээс", createdAt: at(now, -2, 17) },
    { id: "al-3", actor, action: "user.role.update", entity: "NomioGG → STREAMER", createdAt: at(now, -5, 11) },
    { id: "al-4", actor, action: "event.create", entity: "SAFTAZ Community Cup #4", createdAt: at(now, -6, 15) },
    { id: "al-5", actor, action: "streams.sync", entity: "YouTube + Kick", createdAt: at(now, 0, 20) },
  ];
}
