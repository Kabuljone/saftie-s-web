"use client";

import { useState } from "react";
import { cn, gradientFor } from "@/lib/utils";
import { LogoMark } from "./logo";

/**
 * Remote thumbnail with an on-brand gradient placeholder for missing/broken images.
 */
export function Thumbnail({
  src,
  alt,
  seed,
  className,
  label,
  mark = true,
}: {
  src: string | null | undefined;
  alt: string;
  seed: string;
  className?: string;
  label?: string;
  mark?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const show = src && !failed;
  return (
    <div className={cn("relative aspect-video overflow-hidden bg-surface-2", className)}>
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0" style={{ background: gradientFor(seed) }}>
          <div className="bg-grid absolute inset-0 opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          {mark && <LogoMark className="absolute right-3 top-3 size-7 opacity-80" />}
          {label && (
            <p className="absolute bottom-3 left-3 right-16 line-clamp-2 font-display text-sm font-bold uppercase leading-tight text-white/95 sm:text-base">
              {label}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
