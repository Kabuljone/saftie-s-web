import { cn } from "@/lib/utils";
import type { SocialPlatform } from "@/types";

/** Simple monochrome glyphs (generic shapes, not official brand artwork). */
const paths: Record<SocialPlatform, React.ReactNode> = {
  youtube: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="m10 9 5 3-5 3Z" fill="var(--color-bg)" />
    </>
  ),
  // Generic blocky "K" in Kick green (a simple glyph, not Kick's logo file).
  kick: <path d="M4 3h5v5h2V6h2V3h7v6h-2v2h-2v2h2v2h2v6h-7v-3h-2v-2H9v5H4Z" fill="#53FC18" />,
  twitch: <path d="M4 3h17v11l-5 5h-4l-3 3H7v-3H3V6Zm5 4v5h2V7Zm5 0v5h2V7Z" fillRule="evenodd" />,
  facebook: <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H8v4h2v8h4v-8h3l1-4h-4V8.5a.5.5 0 0 1 .5-.5Z" />,
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.3" cy="6.7" r="1.2" />
    </>
  ),
  tiktok: <path d="M14 3h3a4 4 0 0 0 4 4v3a7 7 0 0 1-4-1.3V15a6 6 0 1 1-6-6v3.2a2.8 2.8 0 1 0 3 2.8Z" />,
  discord: (
    <path d="M19 6a16 16 0 0 0-4-1.3l-.5 1a15 15 0 0 0-5 0l-.5-1A16 16 0 0 0 5 6C2.5 9.8 2 13.5 2.2 17.1A16 16 0 0 0 7 19.5l1-1.6a10 10 0 0 1-1.6-.8l.4-.3a11.5 11.5 0 0 0 10.4 0l.4.3a10 10 0 0 1-1.6.8l1 1.6a16 16 0 0 0 4.8-2.4c.3-4.2-.6-7.9-2.8-11.1ZM9 14.8c-.9 0-1.7-.9-1.7-2s.7-2 1.7-2 1.7.9 1.7 2-.8 2-1.7 2Zm6 0c-.9 0-1.7-.9-1.7-2s.7-2 1.7-2 1.7.9 1.7 2-.7 2-1.7 2Z" />
  ),
};

export const socialLabels: Record<SocialPlatform, string> = {
  youtube: "YouTube",
  kick: "Kick",
  twitch: "Twitch",
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  discord: "Discord",
};

export function SocialIcon({ platform, className }: { platform: SocialPlatform; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cn("size-5", className)} aria-hidden="true">
      {paths[platform]}
    </svg>
  );
}
