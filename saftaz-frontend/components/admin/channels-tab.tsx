"use client";

import { Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { SocialIcon } from "@/components/shared/social-icon";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { mlbbHeroes } from "@/lib/mlbb-heroes";
import { mockGameStats, mockStreamer } from "@/lib/mock-data";
import { errorMessage } from "@/services/api";
import { fetchGames, fetchStreamer, fetchStreamerGameStats, putChannels, putGameStats, syncHeroes } from "@/services/client";
import type { Game, GameStat, GameStatInput, Streamer, StreamerChannels, TopHero } from "@/types";
import { ErrorNote, Panel } from "./common";

/** Accepts a channel id (UC…), an @handle or a YouTube URL. */
export function parseYoutube(input: string): Partial<StreamerChannels> {
  const v = input.trim();
  if (!v) return { youtubeChannelId: null, youtubeHandle: null };
  const byId = v.match(/(?:youtube\.com\/channel\/)?(UC[\w-]{20,})/);
  if (byId) return { youtubeChannelId: byId[1] };
  const handle = v.match(/(?:youtube\.com\/)?(@[\w.-]{3,})/);
  if (handle) return { youtubeHandle: handle[1] };
  return { youtubeHandle: v.startsWith("@") ? v : `@${v}` };
}

/** Accepts a Kick slug or a kick.com URL. */
export function parseKick(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  const m = v.match(/kick\.com\/([\w-]+)/i);
  return (m ? m[1] : v.replace(/^@/, "")).toLowerCase();
}

function ChannelsPanel({ streamer, demo, onSaved }: { streamer: Streamer; demo: boolean; onSaved: (s: Streamer) => void }) {
  const { show } = useToast();
  const [youtube, setYoutube] = useState(streamer.channels.youtubeChannelId ?? streamer.channels.youtubeHandle ?? "");
  const [kick, setKick] = useState(streamer.channels.kickSlug ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const body: Partial<StreamerChannels> = { ...parseYoutube(youtube), kickSlug: parseKick(kick) };
      if (demo) {
        show({ variant: "info", title: "Demo горим", description: "Өөрчлөлт хадгалагдахгүй." });
      } else {
        const s = await putChannels(streamer.id, body);
        onSaved(s);
        setYoutube(s.channels.youtubeChannelId ?? s.channels.youtubeHandle ?? "");
        setKick(s.channels.kickSlug ?? "");
        show({ variant: "success", title: "Сувгууд хадгалагдлаа", description: "LIVE төлөв 1 минутын дотор шинэчлэгдэнэ." });
      }
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title="Сувгууд">
      <ErrorNote error={error} />
      <form onSubmit={save} className="space-y-4 p-5" noValidate>
        <p className="text-sm text-muted">LIVE төлөв, статистик, видео импорт эдгээр сувгаас автоматаар уншина.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ch-youtube">
              <span className="inline-flex items-center gap-1.5"><SocialIcon platform="youtube" className="size-4" /> YouTube channel ID эсвэл @handle</span>
            </Label>
            <Input id="ch-youtube" value={youtube} onChange={(e) => setYoutube(e.target.value)} placeholder="UCq893wRYZjtutVgpcAN0EKg" spellCheck={false} className="text-base sm:text-sm" />
            {streamer.channels.youtubeHandle && !streamer.channels.youtubeChannelId && (
              <p className="mt-1.5 text-xs text-warning">Handle-ийг channel ID болгох YouTube API key тохируулаагүй байж магадгүй.</p>
            )}
          </div>
          <div>
            <Label htmlFor="ch-kick">
              <span className="inline-flex items-center gap-1.5"><SocialIcon platform="kick" className="size-4" /> Kick суваг</span>
            </Label>
            <Input id="ch-kick" value={kick} onChange={(e) => setKick(e.target.value)} placeholder="saftaz" spellCheck={false} className="text-base sm:text-sm" />
          </div>
        </div>
        <p className="text-xs text-muted">Хоосон орхивол тухайн сувгийг салгана. Холбоос (URL) хуулж тавьж болно.</p>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />} Хадгалах
        </Button>
      </form>
    </Panel>
  );
}

interface Row {
  game: Game;
  rank: string;
  winRate: string;
  mainRole: string;
  matches: string;
  topHeroes: { name: string; matches: string; winRate: string }[];
}

const toRow = (game: Game, s?: GameStat): Row => ({
  game,
  rank: s?.rank ?? "",
  winRate: s?.winRate != null ? String(s.winRate) : "",
  mainRole: s?.mainRole ?? "",
  matches: s?.matches != null ? String(s.matches) : "",
  topHeroes: (s?.topHeroes ?? []).map((h) => ({ name: h.name, matches: h.matches != null ? String(h.matches) : "", winRate: h.winRate != null ? String(h.winRate) : "" })),
});

const num = (v: string) => (v.trim() === "" ? null : Number(v));

function toInput(r: Row): GameStatInput {
  const topHeroes: TopHero[] = r.topHeroes
    .filter((h) => h.name.trim())
    .map((h) => ({ name: h.name.trim(), matches: num(h.matches), winRate: num(h.winRate) }));
  return { gameSlug: r.game.slug, rank: r.rank.trim() || null, winRate: num(r.winRate), mainRole: r.mainRole.trim() || null, matches: num(r.matches), topHeroes };
}

function GameStatsPanel({ streamer, demo }: { streamer: Streamer; demo: boolean }) {
  const { show } = useToast();
  const { data, error: loadError } = useAsync(async () => {
    if (demo) return mockGameStats.map((s) => toRow(s.game, s));
    const [games, stats] = await Promise.all([fetchGames(), fetchStreamerGameStats()]);
    return games.map((g) => toRow(g, stats.find((s) => s.game.slug === g.slug)));
  }, [demo]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    // Seed the editable copy once the server rows arrive.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (data && !rows) setRows(data);
  }, [data, rows]);

  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs?.map((r, j) => (j === i ? { ...r, ...patch } : r)) ?? rs);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!rows) return;
    for (const r of rows) {
      const wr = num(r.winRate);
      if (wr !== null && (Number.isNaN(wr) || wr < 0 || wr > 100)) {
        setError(new Error(`${r.game.name}: win rate 0–100 хооронд байна.`));
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      if (demo) show({ variant: "info", title: "Demo горим", description: "Өөрчлөлт хадгалагдахгүй." });
      else {
        await putGameStats(streamer.id, rows.map(toInput));
        show({ variant: "success", title: "Статистик хадгалагдлаа", description: "Сайт дээр хэдэн минутын дотор шинэчлэгдэнэ." });
      }
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title="Тоглоомын статистик">
      <ErrorNote error={loadError ?? error} />
      {!rows ? (
        <p className="p-5 text-sm text-muted">{loadError ? "" : "Ачаалж байна…"}</p>
      ) : (
        <form onSubmit={save} className="space-y-6 p-5" noValidate>
          <datalist id="mlbb-heroes">
            {mlbbHeroes.map((h) => (
              <option key={h.slug} value={h.name} />
            ))}
          </datalist>
          {rows.map((r, i) => (
            <fieldset key={r.game.slug} className="rounded-[var(--radius-control)] border border-border p-4">
              <legend className="px-1 text-sm font-semibold">{r.game.name}</legend>
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <Label htmlFor={`gs-${i}-rank`}>Rank</Label>
                  <Input id={`gs-${i}-rank`} value={r.rank} onChange={(e) => update(i, { rank: e.target.value })} placeholder="Mythic Glory" className="text-base sm:text-sm" />
                </div>
                <div>
                  <Label htmlFor={`gs-${i}-wr`}>Win rate %</Label>
                  <Input id={`gs-${i}-wr`} inputMode="decimal" value={r.winRate} onChange={(e) => update(i, { winRate: e.target.value })} placeholder="62.5" className="text-base sm:text-sm" />
                </div>
                <div>
                  <Label htmlFor={`gs-${i}-role`}>Үндсэн role</Label>
                  <Input id={`gs-${i}-role`} value={r.mainRole} onChange={(e) => update(i, { mainRole: e.target.value })} placeholder="Jungle" className="text-base sm:text-sm" />
                </div>
                <div>
                  <Label htmlFor={`gs-${i}-m`}>Match</Label>
                  <Input id={`gs-${i}-m`} inputMode="numeric" value={r.matches} onChange={(e) => update(i, { matches: e.target.value })} className="text-base sm:text-sm" />
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted">Main hero-ууд ({r.topHeroes.length}/10)</p>
                <ul className="mt-2 space-y-2">
                  {r.topHeroes.map((h, k) => (
                    <li key={k} className="grid grid-cols-[1fr_5rem_5rem_auto] gap-2">
                      <Input
                        aria-label="Hero"
                        list={r.game.slug === "mlbb" ? "mlbb-heroes" : undefined}
                        value={h.name}
                        onChange={(e) => update(i, { topHeroes: r.topHeroes.map((x, n) => (n === k ? { ...x, name: e.target.value } : x)) })}
                        placeholder="Ling"
                        className="text-base sm:text-sm"
                      />
                      <Input
                        aria-label="Match"
                        inputMode="numeric"
                        value={h.matches}
                        onChange={(e) => update(i, { topHeroes: r.topHeroes.map((x, n) => (n === k ? { ...x, matches: e.target.value } : x)) })}
                        placeholder="Match"
                        className="text-base sm:text-sm"
                      />
                      <Input
                        aria-label="Win rate %"
                        inputMode="decimal"
                        value={h.winRate}
                        onChange={(e) => update(i, { topHeroes: r.topHeroes.map((x, n) => (n === k ? { ...x, winRate: e.target.value } : x)) })}
                        placeholder="WR %"
                        className="text-base sm:text-sm"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-11 hover:text-live"
                        aria-label="Hero хасах"
                        onClick={() => update(i, { topHeroes: r.topHeroes.filter((_, n) => n !== k) })}
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
                {r.topHeroes.length < 10 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="mt-2"
                    onClick={() => update(i, { topHeroes: [...r.topHeroes, { name: "", matches: "", winRate: "" }] })}
                  >
                    <Plus /> Hero нэмэх
                  </Button>
                )}
              </div>
            </fieldset>
          ))}
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />} Хадгалах
          </Button>
        </form>
      )}
    </Panel>
  );
}

/** ADMIN: refresh the full MLBB hero roster (Moonton data) used by the counter tool. */
function HeroDataPanel({ demo }: { demo: boolean }) {
  const { show } = useToast();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  if (user?.role !== "ADMIN") return null;

  const run = async () => {
    if (demo) {
      show({ variant: "info", title: "Demo горим", description: `${mlbbHeroes.length} hero (бэлэн өгөгдөл).` });
      return;
    }
    setBusy(true);
    try {
      const res = await syncHeroes();
      const msg = `${res.heroes} hero шинэчлэгдлээ`;
      setResult(msg);
      show({ variant: "success", title: "Hero өгөгдөл шинэчлэгдлээ", description: msg });
    } catch (err) {
      show({ variant: "info", title: "Шинэчилж чадсангүй", description: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title="MLBB hero өгөгдөл"
      actions={
        <Button type="button" variant="outline" onClick={run} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Hero өгөгдөл шинэчлэх
        </Button>
      }
    >
      <p className="px-5 py-4 text-sm text-muted">
        Counter tool-ын бүх hero болон counter харьцааг Moonton-ий өгөгдлөөс (Rone Arena API) долоо хоног бүр автоматаар шинэчилдэг. Шинэ hero гарсан бол энд дарж шууд шинэчилнэ.
        {result && <span className="mt-1 block text-accent">{result}</span>}
      </p>
    </Panel>
  );
}

/** Admin → "Сувгууд & статистик": linked YouTube / Kick channels and game stats. */
export function ChannelsTab() {
  const { demo } = useAuth();
  const { data, error, setData } = useAsync(() => (demo ? Promise.resolve(mockStreamer) : fetchStreamer()), [demo]);
  if (error) return <Panel title="Сувгууд"><ErrorNote error={error} /></Panel>;
  if (!data) return <p className="p-5 text-sm text-muted">Ачаалж байна…</p>;
  return (
    <div className="space-y-6">
      <ChannelsPanel key={data.id + JSON.stringify(data.channels)} streamer={data} demo={demo} onSaved={(s) => setData(s)} />
      <GameStatsPanel streamer={data} demo={demo} />
      <HeroDataPanel demo={demo} />
    </div>
  );
}
