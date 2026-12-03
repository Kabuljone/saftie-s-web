import type { Metadata } from "next";
import { Gamepad2, Heart, Mail, Trophy } from "lucide-react";
import { GameStatsGrid } from "@/components/gaming/game-stats-grid";
import { WordReveal } from "@/components/motion/word-reveal";
import { LogoMark } from "@/components/shared/logo";
import { SectionHeading } from "@/components/shared/section-heading";
import { SocialIcon, socialLabels } from "@/components/shared/social-icon";
import { mockStreamerStats } from "@/lib/mock-data";
import { siteConfig } from "@/lib/config";
import { compactNumber } from "@/lib/utils";
import { getGameStats, getStreamer } from "@/services/public";

export const metadata: Metadata = {
  title: "Тухай",
  description: "Saftaz — Монголын Mobile Legends стримерийн танилцуулга, сошиал хаягууд, тоглоомын статистик.",
  alternates: { canonical: "/about" },
};

const highlights = [
  { icon: Trophy, title: "Mythic Glory", text: "Олон season дараалан Mythic Glory rank-д хүрсэн jungle main." },
  { icon: Gamepad2, title: "2,000+ цаг LIVE", text: "Долоо хоногт 5–6 удаа ranked болон community стрийм." },
  { icon: Heart, title: "Community first", text: "Custom match, тэмцээн, giveaway-гээр үзэгчидтэйгээ ойр байдаг." },
];

export default async function AboutPage() {
  const [streamer, stats] = await Promise.all([getStreamer(), getGameStats()]);
  return (
    <>
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-bg to-accent/10" />
        <div className="bg-grid absolute inset-0 opacity-60" />
        <div className="container-x relative flex flex-col gap-8 py-14 sm:py-20 md:flex-row md:items-center">
          <div className="relative mx-auto flex size-40 shrink-0 items-center justify-center rounded-[28px] border border-primary/40 bg-surface shadow-[0_0_80px_-20px_rgb(118_84_217)] sm:size-48 md:mx-0">
            <LogoMark className="size-24 sm:size-28" />
          </div>
          <div className="text-center md:text-left">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Streamer Profile</p>
            <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl">{streamer.displayName}</h1>
            <WordReveal className="mx-auto mt-4 max-w-2xl text-muted md:mx-0" text={streamer.bio} />
            <dl className="mt-6 flex flex-wrap justify-center gap-6 md:justify-start">
              {[
                ["Followers", mockStreamerStats.followers],
                ["Subscribers", mockStreamerStats.subscribers],
                ["Community", mockStreamerStats.communityMembers],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="font-display text-2xl font-bold">{compactNumber(v as number)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="container-x py-14">
        <div className="grid gap-5 md:grid-cols-3">
          {highlights.map((h) => (
            <div key={h.title} className="rounded-[var(--radius-card)] border border-border bg-surface p-6">
              <h.icon className="size-6 text-accent" />
              <p className="mt-3 font-semibold">{h.title}</p>
              <p className="mt-1 text-sm text-muted">{h.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-x pb-14">
        <SectionHeading eyebrow="Gaming" title="Тоглоомын статистик" />
        <GameStatsGrid stats={stats} />
      </section>

      <section className="container-x pb-20">
        <SectionHeading eyebrow="Socials" title="Сошиал хаягууд" />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {streamer.socials.map((s) => (
            <li key={s.platform}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-4 transition-colors hover:border-primary/60">
                <span className="flex size-11 items-center justify-center rounded-[var(--radius-control)] bg-white/5">
                  <SocialIcon platform={s.platform} className="size-6" />
                </span>
                <span>
                  <span className="block font-semibold">{socialLabels[s.platform]}</span>
                  <span className="block text-sm text-muted">{s.handle}</span>
                </span>
              </a>
            </li>
          ))}
          <li>
            <a href={`mailto:business@${siteConfig.domain}`} className="flex items-center gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-4 transition-colors hover:border-primary/60">
              <span className="flex size-11 items-center justify-center rounded-[var(--radius-control)] bg-white/5">
                <Mail className="size-6" />
              </span>
              <span>
                <span className="block font-semibold">Хамтын ажиллагаа</span>
                <span className="block text-sm text-muted">business@{siteConfig.domain}</span>
              </span>
            </a>
          </li>
        </ul>
      </section>
    </>
  );
}
