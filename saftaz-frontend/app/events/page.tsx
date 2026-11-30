import type { Metadata } from "next";
import { EventCard } from "@/components/events/event-card";
import { GiveawayCard } from "@/components/events/giveaway-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader, SectionHeading } from "@/components/shared/section-heading";
import { getEvents, getGiveaways } from "@/services/public";

export const metadata: Metadata = {
  title: "Giveaway & Эвент",
  description: "SAFTAZ giveaway-д оролцож, азтан тодруулалт болон удахгүй болох эвентүүдийг хараарай.",
  alternates: { canonical: "/events" },
};

export default async function EventsPage() {
  const [giveaways, events] = await Promise.all([getGiveaways(), getEvents()]);
  const open = giveaways.filter((g) => g.status === "OPEN");
  const past = giveaways.filter((g) => g.status === "DRAWN" || g.status === "CLOSED");
  return (
    <>
      <PageHeader eyebrow="Giveaway & Events" title="Giveaway & Эвент" description="Оноогоо ашиглан giveaway-д оролцож, community эвентүүдэд нэгдээрэй." />
      <section className="container-x py-10 sm:py-14">
        <SectionHeading title="Нээлттэй giveaway" />
        {open.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {open.map((g) => (
              <GiveawayCard key={g.id} giveaway={g} />
            ))}
          </div>
        ) : (
          <EmptyState title="Одоогоор нээлттэй giveaway алга" description="LIVE үзэж байгаарай — шинэ giveaway удахгүй!" />
        )}
      </section>
      <section className="container-x pb-14">
        <SectionHeading title="Удахгүй болох эвентүүд" />
        <div className="grid gap-4 lg:grid-cols-2">
          {events.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      </section>
      {past.length > 0 && (
        <section className="container-x pb-20">
          <SectionHeading title="Өмнөх giveaway & азтанууд" />
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {past.map((g) => (
              <GiveawayCard key={g.id} giveaway={g} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
