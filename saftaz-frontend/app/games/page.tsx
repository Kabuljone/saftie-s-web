import type { Metadata } from "next";
import { CounterTool } from "@/components/gaming/counter-tool";
import { GameStatsGrid } from "@/components/gaming/game-stats-grid";
import { PageHeader, SectionHeading } from "@/components/shared/section-heading";
import { getGameStats, getHeroes } from "@/services/public";

export const metadata: Metadata = {
  title: "Gaming & MLBB Counter Tool",
  description: "Saftaz-ийн тоглоомын статистик болон Mobile Legends counter hero сонгох хэрэгсэл.",
  alternates: { canonical: "/games" },
};

export default async function GamesPage() {
  const [stats, roster] = await Promise.all([getGameStats(), getHeroes()]);
  return (
    <>
      <PageHeader eyebrow="Gaming" title="Тоглоом & статистик" description="Rank, win rate болон MLBB draft-д туслах counter tool." />
      <section className="container-x py-10 sm:py-14">
        <GameStatsGrid stats={stats} />
      </section>
      <section id="counter" className="container-x scroll-mt-24 pb-20">
        <SectionHeading
          eyebrow="MLBB Counter Tool"
          title="Дайсны draft-д тохирох hero-г ол"
          description={`Бүх ${roster.heroes.length} hero. Дайсны 1–5 hero сонгоход тэднийг хамгийн сайн counter хийх hero-г Moonton-ий албан ёсны өгөгдлөөр санал болгоно.`}
        />
        <CounterTool roster={roster} />
        <p className="mt-4 text-xs text-muted">
          * Counter нь Moonton-ий hero харьцааны өгөгдөлд суурилсан зөвлөмж. Тоглогчийн ур чадвар, item build, patch-аас хамаарч өөрчлөгдөнө.
        </p>
      </section>
    </>
  );
}
