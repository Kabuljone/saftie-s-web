"use client";

import { useEffect, useState } from "react";

/** "HH:MM:SS" until `iso`, ticking every second; "" before mount or when there is no target. */
export function useCountdown(iso: string | null | undefined) {
  // The clock is read only after mount, so prerendered HTML never contains a stale time.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!iso) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [iso]);
  if (!iso || now === null) return "";
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}
