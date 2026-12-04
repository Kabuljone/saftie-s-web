"use client";

import { useEffect } from "react";
import { markActivity } from "@/lib/activity";

/**
 * Counts as user activity while `active` is true and the tab is visible
 * (e.g. watching the LIVE player — clicks inside the player iframe never reach this page).
 */
export function useKeepAlive(active: boolean, everyMs = 20_000) {
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      if (document.visibilityState === "visible") markActivity();
    };
    tick();
    const id = window.setInterval(tick, everyMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [active, everyMs]);
}
