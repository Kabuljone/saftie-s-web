"use client";

import { Check, RotateCcw, Search, ShieldAlert, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { heroRoles, suggestCounters } from "@/lib/mlbb-heroes";
import { cn } from "@/lib/utils";
import type { Hero, HeroRole } from "@/types";
import { HeroPortrait } from "./hero-chip";

const MAX_ENEMIES = 5;

export function CounterTool({ heroes }: { heroes: Hero[] }) {
  const [enemies, setEnemies] = useState<string[]>([]);
  const [role, setRole] = useState<HeroRole | "ALL">("ALL");
  const [suggestRole, setSuggestRole] = useState<HeroRole | "ALL">("ALL");
  const [q, setQ] = useState("");

  const bySlug = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);
  const filtered = heroes.filter(
    (h) => (role === "ALL" || h.role === role) && (!q || h.name.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const suggestions = useMemo(() => suggestCounters(heroes, enemies), [heroes, enemies]);
  const visibleSuggestions = suggestions.filter((s) => suggestRole === "ALL" || s.hero.role === suggestRole).slice(0, 8);

  const toggle = (slug: string) =>
    setEnemies((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length >= MAX_ENEMIES ? prev : [...prev, slug]));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_1fr]">
      {/* Picker */}
      <section className="min-w-0 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-6" aria-labelledby="picker-title">
        <div className="flex items-center justify-between gap-3">
          <h3 id="picker-title" className="font-semibold">1. Дайсны hero-уудыг сонго</h3>
          <span className="text-xs text-muted tabular-nums">{enemies.length}/{MAX_ENEMIES}</span>
        </div>

        {/* selected enemies */}
        <div className="mt-4 flex min-h-14 flex-wrap gap-2 rounded-[var(--radius-control)] border border-dashed border-border bg-bg/50 p-2">
          {enemies.length === 0 && <p className="self-center px-2 text-sm text-muted">Доорх жагсаалтаас 5 хүртэлх hero сонгоно уу.</p>}
          {enemies.map((slug) => {
            const h = bySlug.get(slug);
            if (!h) return null;
            return (
              <button
                key={slug}
                onClick={() => toggle(slug)}
                className="flex items-center gap-2 rounded-full bg-live/15 py-1 pl-1 pr-2.5 text-sm font-medium text-white ring-1 ring-live/40 hover:bg-live/25"
                aria-label={`${h.name}-г хасах`}
              >
                <HeroPortrait hero={h} className="size-7 rounded-full text-[10px]" />
                {h.name}
                <X className="size-3.5 text-muted" />
              </button>
            );
          })}
          {enemies.length > 0 && (
            <button onClick={() => setEnemies([])} className="ml-auto inline-flex items-center gap-1 self-center px-2 text-xs text-muted hover:text-fg">
              <RotateCcw className="size-3.5" /> Цэвэрлэх
            </button>
          )}
        </div>

        {/* filters */}
        <div className="mt-4 flex flex-col gap-3 xl:flex-row">
          <div className="relative xl:w-56 xl:shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Hero хайх..." className="h-10 pl-9" aria-label="Hero хайх" />
          </div>
          <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 xl:flex-wrap xl:overflow-visible">
            {(["ALL", ...heroRoles] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={cn(
                  "h-10 shrink-0 rounded-[var(--radius-control)] px-3 text-xs font-semibold transition-colors",
                  role === r ? "bg-primary text-white" : "bg-white/5 text-muted hover:text-fg",
                )}
              >
                {r === "ALL" ? "Бүгд" : r}
              </button>
            ))}
          </div>
        </div>

        {/* hero grid */}
        <ul data-lenis-prevent className="mt-4 grid max-h-[26rem] grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6 lg:grid-cols-5 xl:grid-cols-6">
          {filtered.map((h) => {
            const selected = enemies.includes(h.slug);
            const disabled = !selected && enemies.length >= MAX_ENEMIES;
            return (
              <li key={h.slug}>
                <button
                  onClick={() => toggle(h.slug)}
                  disabled={disabled}
                  aria-pressed={selected}
                  className={cn(
                    "relative flex w-full flex-col items-center gap-1.5 rounded-[var(--radius-control)] p-2 text-center transition-colors",
                    selected ? "bg-live/15 ring-2 ring-live" : "hover:bg-white/5",
                    disabled && "opacity-40",
                  )}
                >
                  <HeroPortrait hero={h} />
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-live">
                      <Check className="size-3" />
                    </span>
                  )}
                  <span className="w-full truncate text-[11px] font-medium leading-tight">{h.name}</span>
                  <span className="text-[10px] text-muted">{h.role}</span>
                </button>
              </li>
            );
          })}
          {filtered.length === 0 && <li className="col-span-full py-8 text-center text-sm text-muted">Hero олдсонгүй.</li>}
        </ul>
      </section>

      {/* Suggestions */}
      <section className="min-w-0 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-6" aria-labelledby="suggest-title" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="suggest-title" className="flex items-center gap-2 font-semibold">
            <Sparkles className="size-4 text-accent" /> 2. Санал болгох counter
          </h3>
          <select
            value={suggestRole}
            onChange={(e) => setSuggestRole(e.target.value as HeroRole | "ALL")}
            className="h-9 rounded-[var(--radius-control)] border border-border bg-bg px-2 text-xs text-fg"
            aria-label="Санал болгох hero-ийн role"
          >
            <option value="ALL">Бүх role</option>
            {heroRoles.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>

        {enemies.length === 0 ? (
          <div className="mt-6 rounded-[var(--radius-control)] bg-bg/50 p-6 text-center text-sm text-muted">
            Дайсны hero-уудыг сонгоход хамгийн тохирох counter hero-ууд энд гарч ирнэ.
          </div>
        ) : visibleSuggestions.length === 0 ? (
          <div className="mt-6 rounded-[var(--radius-control)] bg-bg/50 p-6 text-center text-sm text-muted">
            Энэ role-д тохирох counter олдсонгүй. Өөр role сонгоно уу.
          </div>
        ) : (
          <ol className="mt-5 space-y-3">
            {visibleSuggestions.map((s, i) => (
              <li key={s.hero.slug} className={cn("rounded-[var(--radius-control)] border p-3", i === 0 ? "border-accent/50 bg-accent/5" : "border-border bg-bg/40")}>
                <div className="flex items-center gap-3">
                  <span className="w-5 text-center font-display text-sm font-bold text-muted">{i + 1}</span>
                  <HeroPortrait hero={s.hero} className="size-11" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-semibold">
                      {s.hero.name}
                      <Badge variant="muted" className="font-medium">{s.hero.role}</Badge>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-accent">
                      Хүчтэй: {s.beats.map((b) => b.name).join(", ")}
                    </p>
                    {s.weakTo.length > 0 && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-warning">
                        <ShieldAlert className="size-3" /> Сул: {s.weakTo.map((b) => b.name).join(", ")}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-lg bg-white/5 px-2 py-1 text-xs font-bold tabular-nums text-fg">+{s.score.toFixed(1)}</span>
                </div>
                {i === 0 && <p className="mt-2 pl-8 text-xs leading-relaxed text-muted">💡 {s.hero.tips}</p>}
              </li>
            ))}
          </ol>
        )}

        {enemies.length > 0 && (
          <div className="mt-5 border-t border-border pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Дайсны hero-уудын тухай</p>
            <ul className="mt-2 space-y-2">
              {enemies.map((slug) => {
                const h = bySlug.get(slug);
                if (!h) return null;
                return (
                  <li key={slug} className="text-xs text-muted">
                    <span className="font-semibold text-fg">{h.name}:</span> {h.tips}
                  </li>
                );
              })}
            </ul>
            <Button variant="ghost" size="sm" className="mt-3 -ml-2" onClick={() => setEnemies([])}>
              <RotateCcw /> Шинээр эхлэх
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
