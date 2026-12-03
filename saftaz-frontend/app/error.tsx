"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { errorDetails, hardReload, reloadIfStaleBuild } from "@/lib/reload-on-stale-build";

/** Page-level error screen: keeps the site header/footer; recovers automatically after a new deploy. */
export default function Error({ error }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    if (reloadIfStaleBuild(error)) return;
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
    void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
  }, [error]);

  return (
    <section className="mx-auto grid min-h-[60vh] max-w-md place-items-center px-6 py-16 text-center">
      <div>
        <h1 className="font-display text-2xl font-bold">Алдаа гарлаа</h1>
        <p className="mt-3 text-muted">Хуудсыг ачаалах үед гэнэтийн алдаа гарлаа. Дахин оролдоно уу.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={hardReload}>
            Дахин оролдох
          </Button>
          <ButtonLink href="/" variant="secondary">
            Нүүр хуудас
          </ButtonLink>
        </div>
        {errorDetails(error) && <p className="mt-6 break-words font-mono text-xs text-muted/70">{errorDetails(error)}</p>}
      </div>
    </section>
  );
}
