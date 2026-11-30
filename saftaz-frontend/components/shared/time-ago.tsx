"use client";

import { useSyncExternalStore } from "react";
import { formatShortDate, timeAgo } from "@/lib/utils";

const subscribe = () => () => {};

/** Relative time, rendered as an absolute date on the server to avoid hydration mismatch. */
export function TimeAgo({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    subscribe,
    () => timeAgo(iso),
    () => formatShortDate(iso),
  );
  return <time dateTime={iso}>{text}</time>;
}
