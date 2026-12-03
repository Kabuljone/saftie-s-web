"use client";

import { AlertTriangle, ArrowRight, UserCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";

/**
 * Thin banners under the header:
 * - signed in but sign-up not finished → link to /welcome;
 * - production build and the API was unreachable when the page was rendered.
 */
export function SiteNotices({ apiDown }: { apiDown: boolean }) {
  const { needsOnboarding } = useAuth();
  const pathname = usePathname();
  const onWelcome = pathname?.startsWith("/welcome");

  return (
    <>
      {apiDown && (
        <div className="border-b border-warning/30 bg-warning/10 px-4 py-2 text-center text-sm text-warning" role="status">
          <AlertTriangle className="mr-1.5 inline size-4 align-[-3px]" />
          Сайт түр ачаалж чадсангүй. Хэсэг хугацааны дараа дахин оролдоно уу.
        </div>
      )}
      {needsOnboarding && !onWelcome && (
        <Link
          href={`/welcome?next=${encodeURIComponent(pathname || "/")}`}
          className="flex min-h-11 items-center justify-center gap-2 border-b border-accent/30 bg-accent/10 px-4 py-2 text-center text-sm font-medium text-accent hover:bg-accent/15"
        >
          <UserCheck className="size-4 shrink-0" /> Бүртгэлээ дуусгаад +100 оноо аваарай <ArrowRight className="size-4 shrink-0" />
        </Link>
      )}
    </>
  );
}
