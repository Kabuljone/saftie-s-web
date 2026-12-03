"use client";

import Image from "next/image";
import { useState } from "react";
import { cn, gradientFor, initials } from "@/lib/utils";
import type { Hero } from "@/types";

type PortraitHero = Pick<Hero, "slug" | "name"> & { iconUrl?: string | null };

/**
 * Hero avatar: the official icon from Moonton's CDN (optimised by next/image, lazy-loaded),
 * falling back to the initials/gradient avatar when there is no icon or it fails to load.
 * `px` is the rendered size, used for the optimiser's `sizes`.
 */
export function HeroPortrait({ hero, className, px = 48, priority = false }: { hero: PortraitHero; className?: string; px?: number; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  const base = cn(
    "relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-control)] font-display text-sm font-bold text-white",
    className,
  );

  if (hero.iconUrl && !failed) {
    return (
      <span className={base} style={{ background: gradientFor(hero.slug) }}>
        <Image
          src={hero.iconUrl}
          alt={hero.name}
          fill
          sizes={`${px}px`}
          loading={priority ? "eager" : "lazy"}
          className="object-cover"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span className={base} style={{ background: gradientFor(hero.slug) }} aria-hidden="true">
      {initials(hero.name)}
    </span>
  );
}
