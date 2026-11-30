import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/section-heading";
import { VideoBrowser } from "@/components/video/video-browser";
import { getLatestVideos } from "@/services/public";

export const metadata: Metadata = {
  title: "Видео & Highlight",
  description: "Saftaz-ийн highlight, клип, MLBB заавар болон бүтэн стриймийн бичлэгүүд.",
  alternates: { canonical: "/videos" },
};

const LIMIT = 8;

export default async function VideosPage() {
  // Fetch one extra page worth to compute pagination for the default view.
  const all = await getLatestVideos(100);
  const initial = {
    items: all.slice(0, LIMIT),
    meta: { page: 1, limit: LIMIT, total: all.length, totalPages: Math.max(1, Math.ceil(all.length / LIMIT)) },
  };
  return (
    <>
      <PageHeader eyebrow="Media" title="Видео & Highlight" description="Шилдэг мөчүүд, заавар, клип болон бүтэн VOD — бүгд нэг дор." />
      <section className="container-x py-10 sm:py-14">
        <VideoBrowser initial={initial} />
      </section>
    </>
  );
}
