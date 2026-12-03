"use client";

import { useEffect, useRef } from "react";
import { onIdle } from "@/lib/motion";

/**
 * Shows `value` (e.g. "48.2K", "67.4%", "3,412") and counts up to it the first time it
 * scrolls into view. Server HTML and the final text are always exactly `value`.
 * The animation writes the text node directly (no React re-render per frame) and only
 * starts once the browser is idle after load.
 */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const m = value.match(/^([^\d]*)(\d[\d.,]*)(.*)$/);
    if (!el || !m || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const raw = m[2];
    const end = parseFloat(raw.replace(/,/g, ""));
    if (!isFinite(end) || end === 0) return;
    const dec = (raw.split(".")[1] ?? "").length;
    const grouped = raw.includes(",");
    const fmt = (v: number) =>
      grouped
        ? v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec })
        : v.toFixed(dec);
    let raf = 0;
    // write the existing text node so React keeps owning it
    const setText = (t: string) => {
      if (el.firstChild && el.firstChild.nodeType === Node.TEXT_NODE) el.firstChild.nodeValue = t;
    };
    const io = new IntersectionObserver(
      ([en]) => {
        if (!en?.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (t: number) => {
          const p = Math.min(1, (t - t0) / 1100);
          const e = 1 - Math.pow(1 - p, 3);
          if (p < 1) {
            setText(m[1] + fmt(end * e) + m[3]);
            raf = requestAnimationFrame(step);
          } else {
            setText(value);
          }
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.3 },
    );
    const cancelIdle = onIdle(() => io.observe(el), 2000);
    return () => {
      cancelIdle();
      io.disconnect();
      cancelAnimationFrame(raf);
      setText(value);
    };
  }, [value]);

  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
}
