import { EventCard } from "@/components/events/event-card";
import { CommunitySection } from "@/components/homepage/community-section";
import { Hero } from "@/components/homepage/hero";
import { MlbbHighlight } from "@/components/homepage/mlbb-highlight";
import { SocialsCta } from "@/components/homepage/socials-cta";
import { SectionHeading } from "@/components/shared/section-heading";
import { VideoGrid } from "@/components/video/video-grid";
import { siteConfig } from "@/lib/config";
import {
  getCurrentStream,
  getEvents,
  getGameStats,
  getGiveaways,
  getLatestVideos,
  getLeaderboard,
  getStreamer,
  getStreamerStats,
} from "@/services/public";
import { mlbbTagline } from "@/lib/stats";
import { EmptyState } from "@/components/shared/empty-state";

export default async function HomePage() {
  const [streamer, current, videos, stats, leaderboard, giveaways, events, streamerStats] = await Promise.all([
    getStreamer(),
    getCurrentStream(),
    getLatestVideos(8),
    getGameStats(),
    getLeaderboard(1, 5),
    getGiveaways(),
    getEvents(),
    getStreamerStats(),
  ]);
  const openGiveaway = giveaways.find((g) => g.status === "OPEN");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: streamer.displayName,
    url: siteConfig.url,
    description: streamer.bio || siteConfig.description,
    sameAs: streamer.socials.map((s) => s.url),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Hero streamer={streamer} current={current} stats={streamerStats} tagline={mlbbTagline(stats)} />

      <section className="container-x py-14 sm:py-20">
        <SectionHeading eyebrow="Media" title="Сүүлийн видео & Highlight" description="Стриймийн шилдэг мөчүүд, заавар, бүтэн VOD." href="/videos" />
        {videos.length === 0 && <EmptyState title="Видео одоогоор алга" description="YouTube сувгийн шинэ видеонууд энд автоматаар гарна." />}
        <VideoGrid
          videos={videos}
          className="scrollbar-none -mx-4 flex scroll-px-4 snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [&>*]:w-[78%] [&>*]:shrink-0 [&>*]:snap-start sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-5 sm:gap-y-8 sm:overflow-visible sm:px-0 sm:[&>*]:w-auto lg:grid-cols-4"
        />
      </section>

      <CommunitySection top={leaderboard.items} giveaway={openGiveaway} />

      <MlbbHighlight stats={stats} />

      <section className="container-x pb-6">
        <SectionHeading eyebrow="Events" title="Удахгүй болох эвентүүд" href="/events" />
        {events.length === 0 && <EmptyState title="Удахгүй болох эвент одоогоор алга" />}
        <div className="grid gap-4 md:grid-cols-3 md:[&>*]:flex-col">
          {events.slice(0, 3).map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      </section>

      <SocialsCta socials={streamer.socials} />
    </>
  );
}
