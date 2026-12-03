import { WordReveal } from "@/components/motion/word-reveal";
import { SocialIcon, socialLabels } from "@/components/shared/social-icon";
import type { SocialLink } from "@/types";

const tone: Record<string, string> = {
  youtube: "hover:border-[#ff4d4d]/60",
  kick: "hover:border-[#53FC18]/60",
  twitch: "hover:border-[#a970ff]/60",
  discord: "hover:border-[#7289ff]/60",
  facebook: "hover:border-[#4d8dff]/60",
  instagram: "hover:border-[#ff5fa2]/60",
  tiktok: "hover:border-accent/60",
};

export function SocialsCta({ socials }: { socials: SocialLink[] }) {
  return (
    <section className="container-x py-14 sm:py-20">
      <div className="relative overflow-hidden rounded-[24px] border border-border bg-gradient-to-br from-primary/25 via-surface to-accent/10 p-6 sm:p-10">
        <div className="bg-grid absolute inset-0 opacity-50" />
        <div className="relative grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.4fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Follow</p>
            <WordReveal as="h2" className="mt-2 font-display text-3xl font-bold sm:text-4xl" text="Хаана ч бай, хамт байя" />
            <WordReveal className="mt-3 text-muted" text="Шинэ видео, LIVE мэдэгдэл, giveaway-г хамгийн түрүүнд аваарай." />
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {socials.map((s) => (
              <li key={s.platform}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center gap-3 rounded-[var(--radius-control)] border border-border bg-bg/60 p-3.5 transition-colors ${tone[s.platform] ?? ""}`}
                >
                  <SocialIcon platform={s.platform} className="size-6 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{socialLabels[s.platform]}</span>
                    <span className="block truncate text-xs text-muted">{s.handle}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
