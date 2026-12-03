"use client";

import { Dices, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { mockLeaderboard } from "@/lib/mock-data";
import { formatNumber, formatShortDate } from "@/lib/utils";
import { createGiveaway, drawGiveaway, fetchGiveaways, updateGiveaway, type GiveawayInput } from "@/services/client";
import type { Giveaway, GiveawayStatus } from "@/types";
import { ImageUpload } from "./image-upload";
import { ErrorNote, Panel, Td, Th, fromLocalInput, toLocalInput } from "./common";

const empty: GiveawayInput = { title: "", prize: "", winnerCount: 1, costPoints: 0, description: "", imageUrl: "", status: "DRAFT", startsAt: null, endsAt: null };
const statuses: GiveawayStatus[] = ["DRAFT", "OPEN", "CLOSED", "DRAWN"];

export function GiveawaysTab() {
  const { demo } = useAuth();
  const { data, error, setData, reload } = useAsync(() => fetchGiveaways(demo), [demo]);
  const [editing, setEditing] = useState<Giveaway | "new" | null>(null);
  const [form, setForm] = useState<GiveawayInput>(empty);
  const [actionError, setActionError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);

  function open(g: Giveaway | "new") {
    setEditing(g);
    setForm(
      g === "new"
        ? empty
        : { title: g.title, prize: g.prize, winnerCount: g.winnerCount, costPoints: g.costPoints, description: g.description ?? "", imageUrl: g.imageUrl ?? "", status: g.status, startsAt: g.startsAt, endsAt: g.endsAt },
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy("save");
    setActionError(null);
    try {
      if (demo) {
        setData((list) => {
          if (!list) return list;
          if (editing === "new") {
            const g: Giveaway = { id: `local-${list.length + 1}`, streamerId: "", imageUrl: null, entryCount: 0, winners: [], description: null, status: "DRAFT", startsAt: null, endsAt: null, ...form };
            return [g, ...list];
          }
          return list.map((x) => (editing && x.id === editing.id ? { ...x, ...form } : x));
        });
      } else if (editing === "new") {
        await createGiveaway({ ...form, imageUrl: form.imageUrl || null });
        await reload();
      } else if (editing) {
        await updateGiveaway(editing.id, { ...form, imageUrl: form.imageUrl || null });
        await reload();
      }
      setEditing(null);
    } catch (err) {
      setActionError(err);
    } finally {
      setBusy(null);
    }
  }

  async function draw(g: Giveaway) {
    if (!window.confirm(`"${g.title}" giveaway-ийн азтанг одоо тодруулах уу? Энэ үйлдлийг буцаах боломжгүй.`)) return;
    setBusy(g.id);
    setActionError(null);
    try {
      if (demo) {
        const pool = [...mockLeaderboard].sort(() => Math.random() - 0.5).slice(0, g.winnerCount).map((e) => e.user);
        setData((list) => list?.map((x) => (x.id === g.id ? { ...x, status: "DRAWN", winners: pool } : x)) ?? null);
      } else {
        const updated = (await drawGiveaway(g.id)).data;
        setData((list) => list?.map((x) => (x.id === g.id ? updated : x)) ?? null);
      }
    } catch (err) {
      setActionError(err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Panel title="Giveaway удирдах" actions={<Button size="sm" onClick={() => open("new")}><Plus /> Giveaway үүсгэх</Button>}>
        <ErrorNote error={error ?? (!editing ? actionError : null)} />
        <div data-lenis-prevent className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="border-b border-border">
              <tr>
                <Th>Giveaway</Th>
                <Th>Төлөв</Th>
                <Th>Оролцогч</Th>
                <Th>Дуусах</Th>
                <Th>Азтан</Th>
                <Th className="text-right">Үйлдэл</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.map((g) => (
                <tr key={g.id}>
                  <Td className="max-w-[14rem]">
                    <p className="truncate font-medium">{g.title}</p>
                    <p className="truncate text-xs text-muted">{g.prize}</p>
                  </Td>
                  <Td><Badge variant={g.status === "OPEN" ? "accent" : g.status === "DRAWN" ? "default" : "muted"}>{g.status}</Badge></Td>
                  <Td className="tabular-nums">{formatNumber(g.entryCount)}</Td>
                  <Td className="text-muted">{g.endsAt ? formatShortDate(g.endsAt) : "—"}</Td>
                  <Td className="max-w-[10rem] truncate text-muted">{g.winners.length ? g.winners.map((w) => w.username).join(", ") : "—"}</Td>
                  <Td className="text-right">
                    <div className="inline-flex gap-1">
                      {(g.status === "OPEN" || g.status === "CLOSED") && (
                        <Button size="sm" variant="accent" className="h-8" onClick={() => void draw(g)} disabled={busy === g.id}>
                          <Dices /> Draw
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" className="size-8" onClick={() => open(g)} aria-label="Засах" disabled={g.status === "DRAWN"}>
                        <Pencil />
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Giveaway үүсгэх" : "Giveaway засах"} className="max-w-lg">
        <form onSubmit={save} className="space-y-4 p-5">
          <ErrorNote error={actionError} />
          <div>
            <Label htmlFor="g-title">Гарчиг</Label>
            <Input id="g-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="g-prize">Шагнал</Label>
            <Input id="g-prize" required value={form.prize} onChange={(e) => setForm({ ...form, prize: e.target.value })} placeholder="3 × 2,000 Diamond" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="g-winners">Азтаны тоо</Label>
              <Input id="g-winners" type="number" min={1} max={100} required value={form.winnerCount} onChange={(e) => setForm({ ...form, winnerCount: Number(e.target.value) })} />
            </div>
            <div>
              <Label htmlFor="g-cost">Оноо</Label>
              <Input id="g-cost" type="number" min={0} required value={form.costPoints} onChange={(e) => setForm({ ...form, costPoints: Number(e.target.value) })} />
            </div>
            <div>
              <Label htmlFor="g-status">Төлөв</Label>
              <Select id="g-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as GiveawayStatus })}>
                {statuses.filter((s) => s !== "DRAWN").map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="g-start">Эхлэх</Label>
              <Input id="g-start" type="datetime-local" value={toLocalInput(form.startsAt)} onChange={(e) => setForm({ ...form, startsAt: fromLocalInput(e.target.value) })} />
            </div>
            <div>
              <Label htmlFor="g-end">Дуусах</Label>
              <Input id="g-end" type="datetime-local" value={toLocalInput(form.endsAt)} onChange={(e) => setForm({ ...form, endsAt: fromLocalInput(e.target.value) })} />
            </div>
          </div>
          <div>
            <ImageUpload label="Зураг" folder="giveaways" value={form.imageUrl ?? ""} onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))} />
          </div>
          <div>
            <Label htmlFor="g-desc">Тайлбар</Label>
            <Textarea id="g-desc" value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Болих</Button>
            <Button type="submit" disabled={busy === "save"}>{busy === "save" ? "Хадгалж байна…" : "Хадгалах"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
