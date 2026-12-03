"use client";

import { Check, Crown, RotateCcw, Search, ShieldAlert, Sparkles, Swords, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { countersOf, describeHero, heroLanes, heroRoles, laneLabels, laneNamesEn, suggestCounters } from "@/lib/mlbb-heroes";
import { cn } from "@/lib/utils";
import type { Hero, HeroLane, HeroRole, HeroRoster } from "@/types";
import { HeroPortrait } from "./hero-chip";

const MAX_ENEMIES = 5;
const SCORE_HELP = "Score: +2 for each enemy this hero counters, −1.5 for each enemy that counters it.";

const names = (list: Hero[]) => list.map((h) => h.name).join(", ");

/** Date in Ulaanbaatar time (UTC+8, no DST) so the server render and the browser always agree. */
function formatDate(iso: string) {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const d = new Date(t + 8 * 3_600_000);
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function CounterTool({ roster }: { roster: HeroRoster }) {
  const heroes = roster.heroes;
  const [enemies, setEnemies] = useState<string[]>([]);
  const [role, setRole] = useState<HeroRole | "ALL">("ALL");
  const [lane, setLane] = useState<HeroLane | "ALL">("ALL");
  const [myLane, setMyLane] = useState<HeroLane | "ALL">("ALL");
  const [q, setQ] = useState("");

  const bySlug = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);
  const query = q.trim().toLowerCase();
  const filtered = heroes.filter(
    (h) => (role === "ALL" || h.roles.includes(role)) && (lane === "ALL" || h.lanes.includes(lane)) && (!query || h.name.toLowerCase().includes(query)),
  );
  const enemyHeroes = enemies.map((s) => bySlug.get(s)).filter((h): h is Hero => Boolean(h));
  const suggestions = useMemo(() => suggestCounters(heroes, enemies, myLane).slice(0, 8), [heroes, enemies, myLane]);
  const best = suggestions[0];
  const rest = suggestions.slice(1);

  const toggle = (slug: string) =>
    setEnemies((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length >= MAX_ENEMIES ? prev : [...prev, slug]));

  const chip = (active: boolean) =>
    cn(
      "h-10 shrink-0 rounded-[var(--radius-control)] px-3 text-xs font-semibold transition-colors",
      active ? "bg-primary text-white" : "bg-white/5 text-muted hover:text-fg",
    );

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
      {/* 1. Enemy picker (Mongolian UI) */}
      <section className="min-w-0 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-6" aria-labelledby="picker-title">
        <div className="flex items-center justify-between gap-3">
          <h3 id="picker-title" className="font-semibold">1. Дайсны hero-уудыг сонго</h3>
          <span className="text-xs text-muted tabular-nums">{enemies.length}/{MAX_ENEMIES}</span>
        </div>

        <div className="mt-4 flex min-h-14 flex-wrap gap-2 rounded-[var(--radius-control)] border border-dashed border-border bg-bg/50 p-2">
          {enemies.length === 0 && <p className="self-center px-2 text-sm text-muted">Доорх {heroes.length} hero-оос дайсны 1–5 hero сонгоно уу.</p>}
          {enemyHeroes.map((h) => (
            <button
              key={h.slug}
              onClick={() => toggle(h.slug)}
              className="flex items-center gap-2 rounded-full bg-live/15 py-1 pl-1 pr-2.5 text-sm font-medium text-white ring-1 ring-live/40 hover:bg-live/25"
              aria-label={`${h.name}-г хасах`}
            >
              <HeroPortrait hero={h} px={28} className="size-7 rounded-full text-[10px]" />
              {h.name}
              <X className="size-3.5 text-muted" />
            </button>
          ))}
          {enemies.length > 0 && (
            <button onClick={() => setEnemies([])} className="ml-auto inline-flex min-h-10 items-center gap-1 self-center px-2 text-xs text-muted hover:text-fg">
              <RotateCcw className="size-3.5" /> Цэвэрлэх
            </button>
          )}
        </div>

        <div className="mt-4 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Hero хайх..." className="h-10 pl-9" aria-label="Hero хайх" />
          </div>
          <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1" role="group" aria-label="Role-оор шүүх">
            {(["ALL", ...heroRoles] as const).map((r) => (
              <button key={r} onClick={() => setRole(r)} aria-pressed={role === r} className={chip(role === r)}>
                {r === "ALL" ? "Бүх role" : r}
              </button>
            ))}
          </div>
          <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1" role="group" aria-label="Lane-аар шүүх">
            {(["ALL", ...heroLanes] as const).map((l) => (
              <button key={l} onClick={() => setLane(l)} aria-pressed={lane === l} className={chip(lane === l)}>
                {l === "ALL" ? "Бүх lane" : laneLabels[l]}
              </button>
            ))}
          </div>
        </div>

        <ul data-lenis-prevent className="mt-4 grid max-h-[28rem] grid-cols-4 lg:max-h-[38rem] gap-2 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-6 lg:grid-cols-5 xl:grid-cols-6" aria-label="Hero жагсаалт">
          {filtered.map((h) => {
            const selected = enemies.includes(h.slug);
            const disabled = !selected && enemies.length >= MAX_ENEMIES;
            return (
              <li key={h.slug}>
                <button
                  onClick={() => toggle(h.slug)}
                  disabled={disabled}
                  aria-pressed={selected}
                  title={`${h.name} · ${h.roles.join(" / ")}`}
                  className={cn(
                    "relative flex w-full flex-col items-center gap-1.5 rounded-[var(--radius-control)] p-2 text-center transition-colors",
                    selected ? "bg-live/15 ring-2 ring-live" : "hover:bg-white/5",
                    disabled && "opacity-40",
                  )}
                >
                  <HeroPortrait hero={h} px={48} />
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-live" aria-hidden="true">
                      <Check className="size-3" />
                    </span>
                  )}
                  <span className="w-full truncate text-[11px] font-medium leading-tight">{h.name}</span>
                  <span className="w-full truncate text-[10px] text-muted">{h.roles.join(" / ")}</span>
                </button>
              </li>
            );
          })}
          {filtered.length === 0 && <li className="col-span-full py-8 text-center text-sm text-muted">Hero олдсонгүй.</li>}
        </ul>
      </section>

      {/* 2. Suggestions (English UI by request) */}
      <section lang="en" className="min-w-0 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-6" aria-labelledby="suggest-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="suggest-title" className="flex items-center gap-2 font-semibold">
            <Sparkles className="size-4 text-accent" /> 2. Suggested counters
          </h3>
          <label className="flex items-center gap-2 text-xs text-muted">
            My lane
            <select
              value={myLane}
              onChange={(e) => setMyLane(e.target.value as HeroLane | "ALL")}
              className="h-10 rounded-[var(--radius-control)] border border-border bg-bg px-2 text-xs text-fg"
            >
              <option value="ALL">Any lane</option>
              {heroLanes.map((l) => (
                <option key={l} value={l}>{laneNamesEn[l]}</option>
              ))}
            </select>
          </label>
        </div>

        <div aria-live="polite">
          {enemies.length === 0 ? (
            <div className="mt-6 rounded-[var(--radius-control)] bg-bg/50 p-6 text-center text-sm text-muted">
              Pick enemy heroes to see counter suggestions.
            </div>
          ) : !best ? (
            <div className="mt-6 rounded-[var(--radius-control)] bg-bg/50 p-6 text-center text-sm text-muted">
              No clear counter found — try adding more enemies{myLane !== "ALL" ? " or choose another lane" : ""}.
            </div>
          ) : (
            <>
              {/* Best pick */}
              <article className="mt-5 rounded-[var(--radius-control)] border border-accent/50 bg-accent/5 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-accent">
                  <Crown className="size-3.5" /> Best pick
                </p>
                <div className="mt-3 flex items-start gap-3">
                  <HeroPortrait hero={best.hero} px={64} className="size-16" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-display text-lg font-bold">{best.hero.name}</span>
                      {best.hero.roles.map((r) => (
                        <Badge key={r} variant="muted" className="font-medium">{r}</Badge>
                      ))}
                      {best.hero.lanes.map((l) => (
                        <Badge key={l} variant="muted" className="font-medium">{laneNamesEn[l]}</Badge>
                      ))}
                    </div>
                    <p className="mt-1.5 text-sm text-accent"><span className="font-semibold">Strong against:</span> {names(best.beats)}</p>
                    {best.weakTo.length > 0 && (
                      <p className="mt-0.5 flex items-center gap-1 text-sm text-warning">
                        <ShieldAlert className="size-3.5 shrink-0" /> <span className="font-semibold">Risky against:</span> {names(best.weakTo)}
                      </p>
                    )}
                  </div>
                  <span title={SCORE_HELP} className="shrink-0 rounded-lg bg-white/5 px-2 py-1 text-sm font-bold tabular-nums">
                    {best.score > 0 ? "+" : ""}{best.score.toFixed(1)}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted">{describeHero(best.hero, bySlug)}</p>
                {best.hero.synergy.length > 0 && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                    <Users className="size-3.5 shrink-0" />
                    <span className="font-semibold text-fg">Pairs well with:</span>{" "}
                    {best.hero.synergy.slice(0, 4).map((s) => bySlug.get(s)?.name).filter(Boolean).join(", ")}
                  </p>
                )}
              </article>

              {/* Ranked list */}
              {rest.length > 0 && (
                <ol className="mt-3 space-y-2" start={2}>
                  {rest.map((s, i) => (
                    <li key={s.hero.slug} className="flex items-center gap-3 rounded-[var(--radius-control)] border border-border bg-bg/40 p-3">
                      <span className="w-5 text-center font-display text-sm font-bold text-muted">{i + 2}</span>
                      <HeroPortrait hero={s.hero} px={44} className="size-11" />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 font-semibold">
                          {s.hero.name}
                          <Badge variant="muted" className="font-medium">{s.hero.roles.join(" / ")}</Badge>
                        </p>
                        <p className="mt-0.5 truncate text-xs text-accent">Strong against: {names(s.beats)}</p>
                        {s.weakTo.length > 0 && <p className="mt-0.5 truncate text-xs text-warning">Risky against: {names(s.weakTo)}</p>}
                      </div>
                      <span title={SCORE_HELP} className="shrink-0 rounded-lg bg-white/5 px-2 py-1 text-xs font-bold tabular-nums">
                        {s.score > 0 ? "+" : ""}{s.score.toFixed(1)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}

          {enemyHeroes.length > 0 && (
            <>
              {/* Per-enemy breakdown */}
              <div className="mt-5 border-t border-border pt-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                  <Swords className="size-3.5" /> Who counters each enemy
                </p>
                <ul className="mt-3 space-y-3">
                  {enemyHeroes.map((enemy) => {
                    const picks = countersOf(heroes, enemy, myLane);
                    return (
                      <li key={enemy.slug} className="rounded-[var(--radius-control)] bg-bg/40 p-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                          <HeroPortrait hero={enemy} px={28} className="size-7 rounded-full text-[10px]" />
                          vs {enemy.name}
                        </p>
                        {picks.length ? (
                          <ul className="mt-2 flex flex-wrap gap-1.5">
                            {picks.map((h) => (
                              <li key={h.slug} className="flex items-center gap-1.5 rounded-full bg-white/5 py-0.5 pl-0.5 pr-2.5 text-xs">
                                <HeroPortrait hero={h} px={24} className="size-6 rounded-full text-[9px]" />
                                {h.name}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-xs text-muted">No listed counter{myLane !== "ALL" ? " in this lane" : ""}.</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Enemy notes */}
              <div className="mt-5 border-t border-border pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">About the enemy picks</p>
                <ul className="mt-2 space-y-2">
                  {enemyHeroes.map((h) => (
                    <li key={h.slug} className="text-xs leading-relaxed text-muted">
                      <span className="font-semibold text-fg">{h.name}:</span> {describeHero(h, bySlug)}
                    </li>
                  ))}
                </ul>
                <Button variant="ghost" size="sm" className="mt-3 -ml-2" onClick={() => setEnemies([])}>
                  <RotateCcw /> Start over
                </Button>
              </div>
            </>
          )}
        </div>
      </section>

      <p className="text-xs text-muted lg:col-span-2 lg:self-auto">
        Hero өгөгдөл: {roster.source}
        {formatDate(roster.updatedAt) && <> · Сүүлд шинэчилсэн: {formatDate(roster.updatedAt)}</>} · Game data © Moonton
      </p>
    </div>
  );
}
