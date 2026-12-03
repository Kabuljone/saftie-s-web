import type { Metadata } from "next";
import { Coins, Eye, Gift, Swords } from "lucide-react";
import { CheckinCard } from "@/components/community/checkin-card";
import { LeaderboardTable } from "@/components/community/leaderboard-table";
import { MyPoints } from "@/components/community/my-points";
import { PageHeader } from "@/components/shared/section-heading";
import { getLeaderboard } from "@/services/public";

export const metadata: Metadata = {
  title: "Community Leaderboard",
  description: "SAFTAZ community-ийн үзэгчдийн чансаа, оноо цуглуулах арга, giveaway.",
  alternates: { canonical: "/community" },
};

const ways = [
  { icon: Eye, title: "LIVE үзэх", text: "Нэвтэрсэн үедээ стрийм үзэх минут бүрд +1 оноо, өдөрт 240 хүртэл." },
  { icon: Swords, title: "Эвент, тэмцээн", text: "Custom match, community тэмцээнд оролцох." },
  { icon: Coins, title: "Өдрийн check-in", text: "Өдөр бүр 50 оноо, дараалан орох өдөр бүрд +10 (100 хүртэл)." },
  { icon: Gift, title: "Giveaway", text: "Цуглуулсан оноогоо giveaway-д зарцуул." },
];

export default async function CommunityPage() {
  const initial = await getLeaderboard(1, 10);
  return (
    <>
      <PageHeader eyebrow="Community" title="Leaderboard" description="Хамгийн идэвхтэй үзэгчид. LIVE үзэж, эвентэд оролцож, чансаагаа ахиулаарай." />
      <section className="container-x grid grid-cols-1 gap-6 py-10 sm:py-14 lg:grid-cols-[1fr_22rem]">
        <LeaderboardTable initial={initial} />
        <div className="space-y-6">
          <CheckinCard />
          <MyPoints />
          <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <p className="font-semibold">Оноо хэрхэн цуглуулах вэ?</p>
            <ul className="mt-4 space-y-4">
              {ways.map((w) => (
                <li key={w.title} className="flex gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-accent/10 text-accent">
                    <w.icon className="size-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{w.title}</span>
                    <span className="block text-xs text-muted">{w.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
