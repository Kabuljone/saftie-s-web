import { cn, gradientFor, initials } from "@/lib/utils";
import type { Hero } from "@/types";

export function HeroPortrait({ hero, className }: { hero: Pick<Hero, "slug" | "name">; className?: string }) {
  return (
    <span
      className={cn("flex size-12 shrink-0 items-center justify-center rounded-[var(--radius-control)] font-display text-sm font-bold text-white", className)}
      style={{ background: gradientFor(hero.slug) }}
      aria-hidden="true"
    >
      {initials(hero.name)}
    </span>
  );
}
