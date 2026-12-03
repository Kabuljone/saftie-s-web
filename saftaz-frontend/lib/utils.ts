import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const numberFmt = new Intl.NumberFormat("en-US");

export function formatNumber(n: number) {
  return numberFmt.format(n);
}

export function compactNumber(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

const MONTHS = ["1-р сар", "2-р сар", "3-р сар", "4-р сар", "5-р сар", "6-р сар", "7-р сар", "8-р сар", "9-р сар", "10-р сар", "11-р сар", "12-р сар"];
const WEEKDAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];

/** Deterministic Mongolian date formatting in Asia/Ulaanbaatar (UTC+8, no DST). */
function toUB(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() + 8 * 60 * 60 * 1000);
}

export function formatDate(iso: string) {
  const d = toUB(iso);
  return `${d.getUTCFullYear()} оны ${MONTHS[d.getUTCMonth()]}ын ${d.getUTCDate()}`;
}

export function formatShortDate(iso: string) {
  const d = toUB(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function formatDateTime(iso: string) {
  const d = toUB(iso);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()} · ${hh}:${mm}`;
}

export function formatTime(iso: string) {
  const d = toUB(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export function formatDuration(sec: number | null) {
  if (!sec) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (v: number) => String(v).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function timeAgo(iso: string, now = Date.now()) {
  const diff = Math.max(0, now - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "саяхан";
  if (diff < 3600) return `${Math.floor(diff / 60)} минутын өмнө`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} цагийн өмнө`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)} өдрийн өмнө`;
  if (diff < 86400 * 365) return `${Math.floor(diff / (86400 * 30))} сарын өмнө`;
  return `${Math.floor(diff / (86400 * 365))} жилийн өмнө`;
}

/** Extract a YouTube video id from common URL shapes. */
export function youtubeId(url: string): string | null {
  const m =
    url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|live\/|shorts\/)|youtu\.be\/)([\w-]{11})/) ?? null;
  return m ? m[1] : null;
}

export function embedUrlFor(videoUrl: string, parentHost: string): string | null {
  const yt = youtubeId(videoUrl);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0`;
  const twitchVod = videoUrl.match(/twitch\.tv\/videos\/(\d+)/);
  if (twitchVod) return `https://player.twitch.tv/?video=${twitchVod[1]}&parent=${parentHost}&autoplay=true`;
  const twitchClip = videoUrl.match(/clips\.twitch\.tv\/([\w-]+)|twitch\.tv\/\w+\/clip\/([\w-]+)/);
  if (twitchClip) return `https://clips.twitch.tv/embed?clip=${twitchClip[1] ?? twitchClip[2]}&parent=${parentHost}`;
  return null;
}

/** Stable gradient from a string, used for thumbnail/avatar placeholders. */
export function gradientFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const palettes = [
    ["#7654D9", "#38D9A9"],
    ["#5B3CC4", "#E0457B"],
    ["#2B2D6E", "#7654D9"],
    ["#38D9A9", "#1B6FD8"],
    ["#B04BE0", "#F5B544"],
    ["#1F1F2D", "#7654D9"],
  ];
  const [a, b] = palettes[h % palettes.length];
  const angle = 100 + (h % 120);
  return `linear-gradient(${angle}deg, ${a} 0%, ${b} 100%)`;
}

export function initials(name: string) {
  return name
    .split(/[\s_.-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export const categoryLabels = {
  HIGHLIGHT: "Highlight",
  VOD: "Бүтэн стрийм",
  CLIP: "Клип",
  GUIDE: "Заавар",
} as const;

const pointReasons: Record<string, string> = {
  daily_checkin: "Өдрийн check-in",
  watch_live: "LIVE үзсэн",
  "Welcome bonus": "Шинээр бүртгүүлсний урамшуулал",
  "Stream watch time": "LIVE үзсэн",
  "Community event": "Community эвентэд оролцсон",
  admin_award: "Admin-аас олгосон оноо",
};

/** Human (Mongolian) label for a point_transactions reason code; unknown reasons are shown as-is. */
export function pointReasonLabel(reason: string) {
  if (pointReasons[reason]) return pointReasons[reason];
  const entry = /^Giveaway entry: (.+)$/.exec(reason);
  if (entry) return `Giveaway-д оролцсон: ${entry[1]}`;
  return reason;
}

/** Calendar day in Asia/Ulaanbaatar (UTC+8, no DST) as YYYY-MM-DD. */
export function ubDay(t = Date.now()) {
  return new Date(t + 8 * 3_600_000).toISOString().slice(0, 10);
}

/** Next Ulaanbaatar midnight as an ISO string. */
export function nextUbMidnight(t = Date.now()) {
  const d = new Date(`${ubDay(t)}T00:00:00+08:00`).getTime();
  return new Date(d + 86_400_000).toISOString();
}

/** Check-in reward for a given streak length: 50, +10 per consecutive day, max 100. */
export function checkinReward(streak: number) {
  return Math.min(100, 50 + 10 * Math.max(0, streak - 1));
}
