"use client";

import { useEffect } from "react";
import { errorDetails, hardReload, reloadIfStaleBuild } from "@/lib/reload-on-stale-build";

/** Last-resort error page (replaces the root layout). Reports to Sentry only when configured. */
export default function GlobalError({ error }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // A page left open across a deploy: reload once to pick up the new build.
    if (reloadIfStaleBuild(error)) return;
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
    void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
  }, [error]);

  return (
    <html lang="mn">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0B0B12", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>Алдаа гарлаа</h1>
          <p style={{ color: "#A1A1AA", margin: "0 0 20px" }}>Хуудсыг ачаалах үед гэнэтийн алдаа гарлаа. Дахин оролдоно уу.</p>
          <button
            onClick={hardReload}
            style={{ minHeight: 44, padding: "0 20px", borderRadius: 12, border: 0, background: "#7654D9", color: "#fff", fontWeight: 600, cursor: "pointer" }}
          >
            Дахин оролдох
          </button>
          {errorDetails(error) && (
            <p style={{ color: "#71717A", fontSize: 12, marginTop: 20, wordBreak: "break-word", fontFamily: "ui-monospace, monospace" }}>{errorDetails(error)}</p>
          )}
        </main>
      </body>
    </html>
  );
}
