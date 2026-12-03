import Link from "next/link";

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

/** Plain, readable layout for /privacy and /terms: title, updated date, section links, sections. */
export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: React.ReactNode; sections: LegalSection[] }) {
  return (
    <article className="container-x max-w-3xl py-12 sm:py-16">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">SAFTAZ</p>
      <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">Сүүлд шинэчилсэн: {updated}</p>
      <div className="mt-6 text-base leading-relaxed text-fg/90">{intro}</div>

      <nav aria-label="Агуулга" className="mt-8 rounded-[var(--radius-card)] border border-border bg-surface p-5">
        <p className="text-sm font-semibold">Агуулга</p>
        <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
          {sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="text-muted underline-offset-2 hover:text-fg hover:underline">
                {i + 1}. {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="legal mt-10 space-y-10">
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <h2 className="font-display text-xl font-bold">
              {i + 1}. {s.title}
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-fg/85 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">{s.body}</div>
          </section>
        ))}
      </div>

      <p className="mt-12 border-t border-border pt-6 text-sm text-muted">
        Асуулт байвал: <a href="mailto:business@saftaz.mn" className="text-fg underline underline-offset-2">business@saftaz.mn</a> ·{" "}
        <Link href={title.includes("Нууцлал") ? "/terms" : "/privacy"} className="text-fg underline underline-offset-2">
          {title.includes("Нууцлал") ? "Үйлчилгээний нөхцөл" : "Нууцлалын бодлого"}
        </Link>
      </p>
    </article>
  );
}
